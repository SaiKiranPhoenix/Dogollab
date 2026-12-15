import { randomUUID } from "node:crypto";
import { emitDomainEvent } from "@/lib/events";
import { AppError } from "@/lib/http";
import {
  canManageShares,
  canReadDocument,
  type LinkAccess,
  type ShareRole,
} from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { realtimeBroker } from "@/lib/realtime-broker";
import {
  getDocumentPermissionsOrThrow,
  inviteSelect,
  shareLinkSelect,
  shareSelect,
} from "./document.service";
import { sendDocumentInviteEmail } from "./email.service";
import { findUserByEmail, findUserById } from "./user.service";

async function ensureDocumentShareLink(documentId: string) {
  return prisma.documentLink.upsert({
    where: { documentId },
    update: {},
    create: { documentId, access: "RESTRICTED" },
    select: shareLinkSelect,
  });
}

function resolveAppBaseUrl(overrideUrl?: string): string {
  const candidate =
    overrideUrl?.trim() ||
    process.env.AUTH_URL?.trim() ||
    process.env.NEXTAUTH_URL?.trim() ||
    "http://localhost:3000";
  return candidate.replace(/\/+$/, "");
}

function parseExpirationDate(expiresAt?: string | null): Date | null {
  if (!expiresAt) {
    return null;
  }
  const parsed = new Date(expiresAt);
  if (Number.isNaN(parsed.getTime())) {
    throw new AppError("Invalid expiration date", 400);
  }
  if (parsed.getTime() <= Date.now()) {
    throw new AppError("Expiration date must be in the future", 400);
  }
  return parsed;
}

export async function shareDocumentForOwner(
  documentId: string,
  actorUserId: string,
  input: {
    userId?: string;
    email?: string;
    role: ShareRole;
    allowExport?: boolean;
    expiresAt?: string | null;
    appBaseUrl?: string;
  },
) {
  const existing = await getDocumentPermissionsOrThrow(documentId);
  if (!canManageShares(existing, actorUserId)) {
    throw new AppError(
      "Only the document owner or admins can share this document",
      403,
    );
  }

  let targetUser = input.userId ? await findUserById(input.userId) : null;
  const normalizedEmail = input.email?.trim().toLowerCase();

  if (!targetUser && normalizedEmail) {
    targetUser = await findUserByEmail(normalizedEmail);
  }

  const owner = await findUserById(existing.ownerId);
  await ensureDocumentShareLink(documentId);

  const allowExport = input.allowExport ?? true;
  const expiresAt = parseExpirationDate(input.expiresAt);
  const baseUrl = resolveAppBaseUrl(input.appBaseUrl);
  const documentTitle = existing.title || "Untitled Document";

  if (targetUser) {
    if (targetUser.id === existing.ownerId) {
      throw new AppError("Cannot share a document with its owner", 400);
    }

    const share = await prisma.$transaction(async (tx) => {
      const upserted = await tx.documentShare.upsert({
        where: {
          documentId_userId: {
            documentId,
            userId: targetUser.id,
          },
        },
        update: {
          role: input.role,
          allowExport,
          expiresAt,
        },
        create: {
          documentId,
          userId: targetUser.id,
          role: input.role,
          allowExport,
          expiresAt,
        },
        select: shareSelect,
      });

      await tx.documentInvite.deleteMany({
        where: { documentId, email: targetUser.email.toLowerCase() },
      });

      return upserted;
    });

    realtimeBroker.broadcast(documentId, { type: "permissions-changed" });

    const shareUrl = `${baseUrl}/docs/${documentId}`;
    const emailDelivery = await sendDocumentInviteEmail({
      toEmail: targetUser.email,
      inviterName: owner?.name || "A teammate",
      inviterEmail: owner?.email || "",
      documentTitle,
      role: input.role,
      actionUrl: shareUrl,
    });

    emitDomainEvent({
      event: "document.shared",
      actorId: actorUserId,
      documentId,
      metadata: {
        targetUserId: targetUser.id,
        role: input.role,
        allowExport,
        emailStatus: emailDelivery.status,
      },
    });

    return { kind: "share" as const, share, shareUrl, emailDelivery };
  }

  if (!normalizedEmail) {
    throw new AppError("Collaborator user not found", 404);
  }

  if (owner && owner.email.toLowerCase() === normalizedEmail) {
    throw new AppError("Cannot share a document with its owner", 400);
  }

  const invite = await prisma.documentInvite.upsert({
    where: {
      documentId_email: {
        documentId,
        email: normalizedEmail,
      },
    },
    update: {
      role: input.role,
      allowExport,
      expiresAt,
      invitedById: actorUserId,
    },
    create: {
      documentId,
      email: normalizedEmail,
      role: input.role,
      allowExport,
      expiresAt,
      invitedById: actorUserId,
    },
    select: inviteSelect,
  });

  const shareUrl = `${baseUrl}/share/${invite.token}`;
  const emailDelivery = await sendDocumentInviteEmail({
    toEmail: invite.email,
    inviterName: owner?.name || "A teammate",
    inviterEmail: owner?.email || "",
    documentTitle,
    role: input.role,
    actionUrl: shareUrl,
  });

  emitDomainEvent({
    event: "document.shared",
    actorId: actorUserId,
    documentId,
    metadata: {
      invitedEmail: normalizedEmail,
      role: input.role,
      allowExport,
      emailStatus: emailDelivery.status,
    },
  });

  return { kind: "invite" as const, invite, shareUrl, emailDelivery };
}

export async function resendInviteEmailForOwner(
  documentId: string,
  inviteId: string,
  actorUserId: string,
  appBaseUrl?: string,
) {
  const existing = await getDocumentPermissionsOrThrow(documentId);
  if (!canManageShares(existing, actorUserId)) {
    throw new AppError(
      "Only the document owner or admins can resend invitations",
      403,
    );
  }

  const invite = await prisma.documentInvite.findUnique({
    where: { id: inviteId },
    select: inviteSelect,
  });

  if (!invite || invite.documentId !== documentId) {
    throw new AppError("Invitation not found", 404);
  }

  const owner = await findUserById(existing.ownerId);
  const baseUrl = resolveAppBaseUrl(appBaseUrl);
  const shareUrl = `${baseUrl}/share/${invite.token}`;

  const emailDelivery = await sendDocumentInviteEmail({
    toEmail: invite.email,
    inviterName: owner?.name || "A teammate",
    inviterEmail: owner?.email || "",
    documentTitle: existing.title || "Untitled Document",
    role: invite.role,
    actionUrl: shareUrl,
  });

  return { invite, shareUrl, emailDelivery };
}

export async function updateShareRoleForOwner(
  documentId: string,
  shareId: string,
  actorUserId: string,
  input:
    | ShareRole
    | { role?: ShareRole; allowExport?: boolean; expiresAt?: string | null },
) {
  const existing = await getDocumentPermissionsOrThrow(documentId);
  if (!canManageShares(existing, actorUserId)) {
    throw new AppError(
      "Only the document owner or admins can update permissions",
      403,
    );
  }

  const targetShare = existing.shares.find((entry) => entry.id === shareId);
  if (!targetShare) {
    throw new AppError("Share not found", 404);
  }

  const normalized = typeof input === "string" ? { role: input } : input;
  const nextExpiresAt =
    normalized.expiresAt !== undefined
      ? parseExpirationDate(normalized.expiresAt)
      : undefined;

  const share = await prisma.documentShare.update({
    where: { id: shareId },
    data: {
      ...(normalized.role !== undefined ? { role: normalized.role } : {}),
      ...(normalized.allowExport !== undefined
        ? { allowExport: normalized.allowExport }
        : {}),
      ...(nextExpiresAt !== undefined ? { expiresAt: nextExpiresAt } : {}),
    },
    select: shareSelect,
  });

  realtimeBroker.broadcast(documentId, { type: "permissions-changed" });

  emitDomainEvent({
    event: "document.shared",
    actorId: actorUserId,
    documentId,
    metadata: {
      targetUserId: share.userId,
      role: share.role,
      allowExport: share.allowExport,
    },
  });

  return { share };
}

export async function revokeShareForOwner(
  documentId: string,
  shareId: string,
  actorUserId: string,
) {
  const existing = await getDocumentPermissionsOrThrow(documentId);
  if (!canManageShares(existing, actorUserId)) {
    throw new AppError(
      "Only the document owner or admins can revoke access",
      403,
    );
  }

  const targetShare = existing.shares.find((entry) => entry.id === shareId);
  if (!targetShare) {
    throw new AppError("Share not found", 404);
  }

  await prisma.documentShare.delete({ where: { id: shareId } });

  realtimeBroker.broadcast(documentId, {
    type: "permissions-changed",
    revokedUserId: targetShare.userId,
  });

  emitDomainEvent({
    event: "document.shared",
    actorId: actorUserId,
    documentId,
    metadata: { revokedShareId: shareId },
  });

  return { revoked: true as const, id: shareId };
}

export async function revokeInviteForOwner(
  documentId: string,
  inviteId: string,
  actorUserId: string,
) {
  const existing = await getDocumentPermissionsOrThrow(documentId);
  if (!canManageShares(existing, actorUserId)) {
    throw new AppError(
      "Only the document owner or admins can revoke invitations",
      403,
    );
  }

  const deleted = await prisma.documentInvite.deleteMany({
    where: { id: inviteId, documentId },
  });
  if (deleted.count === 0) {
    throw new AppError("Invitation not found", 404);
  }

  emitDomainEvent({
    event: "document.shared",
    actorId: actorUserId,
    documentId,
    metadata: { revokedInviteId: inviteId },
  });

  return { revoked: true as const, id: inviteId };
}

export async function updateDocumentLinkForOwner(
  documentId: string,
  actorUserId: string,
  input: { access?: LinkAccess; rotateToken?: boolean },
) {
  const existing = await getDocumentPermissionsOrThrow(documentId);
  if (!canManageShares(existing, actorUserId)) {
    throw new AppError(
      "Only the document owner or admins can update link access",
      403,
    );
  }

  const nextToken = input.rotateToken ? randomUUID() : undefined;
  const shareLink = await prisma.documentLink.upsert({
    where: { documentId },
    update: {
      ...(input.access !== undefined ? { access: input.access } : {}),
      ...(nextToken ? { token: nextToken } : {}),
    },
    create: {
      documentId,
      access: input.access ?? "RESTRICTED",
      ...(nextToken ? { token: nextToken } : {}),
    },
    select: shareLinkSelect,
  });

  realtimeBroker.broadcast(documentId, {
    type: "permissions-changed",
    linkAccess: shareLink.access,
  });

  emitDomainEvent({
    event: "document.shared",
    actorId: actorUserId,
    documentId,
    metadata: {
      linkAccess: shareLink.access,
      rotatedToken: Boolean(input.rotateToken),
    },
  });

  return { shareLink };
}

export async function resolveShareTokenForUser(
  token: string,
  actorUser: { id: string; email: string },
) {
  const invite = await prisma.documentInvite.findUnique({
    where: { token },
    select: {
      id: true,
      documentId: true,
      email: true,
      role: true,
      allowExport: true,
      expiresAt: true,
      document: { select: { ownerId: true } },
    },
  });

  if (invite) {
    if (invite.expiresAt && invite.expiresAt <= new Date()) {
      throw new AppError(
        "This invitation has expired. Ask the document owner for a new invite.",
        403,
      );
    }

    if (invite.email.toLowerCase() !== actorUser.email.toLowerCase()) {
      throw new AppError(
        `This invitation was sent to ${invite.email}. Sign in with that Google account to accept.`,
        403,
      );
    }

    await prisma.$transaction(async (tx) => {
      if (invite.document.ownerId !== actorUser.id) {
        await tx.documentShare.upsert({
          where: {
            documentId_userId: {
              documentId: invite.documentId,
              userId: actorUser.id,
            },
          },
          update: {
            role: invite.role,
            allowExport: invite.allowExport,
            expiresAt: invite.expiresAt,
          },
          create: {
            documentId: invite.documentId,
            userId: actorUser.id,
            role: invite.role,
            allowExport: invite.allowExport,
            expiresAt: invite.expiresAt,
          },
        });
      }
      await tx.documentInvite.delete({ where: { id: invite.id } });
    });

    return { documentId: invite.documentId, claimed: true as const };
  }

  const link = await prisma.documentLink.findUnique({
    where: { token },
    select: {
      access: true,
      documentId: true,
      document: {
        select: {
          ownerId: true,
          shares: {
            select: {
              userId: true,
              role: true,
              allowExport: true,
              expiresAt: true,
            },
          },
        },
      },
    },
  });

  if (!link) {
    throw new AppError("Share link is invalid or has expired.", 404);
  }

  const canRead = canReadDocument(
    {
      ownerId: link.document.ownerId,
      shares: link.document.shares,
      linkAccess: link.access,
    },
    actorUser.id,
  );

  if (!canRead) {
    throw new AppError(
      "This document link is restricted. Ask the owner to invite your email.",
      403,
    );
  }

  return { documentId: link.documentId, claimed: false as const };
}
