import { emitDomainEvent } from "@/lib/events";
import { AppError } from "@/lib/http";
import { canManageShares, type ShareRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import {
  getDocumentPermissionsOrThrow,
  shareSelect,
} from "./document.service";
import { findUserById } from "./user.service";

export async function shareDocumentForOwner(
  documentId: string,
  actorUserId: string,
  input: { userId: string; role: ShareRole },
) {
  const existing = await getDocumentPermissionsOrThrow(documentId);
  if (!canManageShares(existing, actorUserId)) {
    throw new AppError("Only the document owner can share this document", 403);
  }
  if (input.userId === existing.ownerId) {
    throw new AppError("Cannot share a document with its owner", 400);
  }

  const targetUser = await findUserById(input.userId);
  if (!targetUser) {
    throw new AppError("Collaborator user not found", 404);
  }

  const share = await prisma.documentShare.upsert({
    where: {
      documentId_userId: {
        documentId,
        userId: targetUser.id,
      },
    },
    update: { role: input.role },
    create: {
      documentId,
      userId: targetUser.id,
      role: input.role,
    },
    select: shareSelect,
  });

  emitDomainEvent({
    event: "document.shared",
    actorId: actorUserId,
    documentId,
    metadata: { targetUserId: targetUser.id, role: input.role },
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
    throw new AppError("Only the document owner can revoke access", 403);
  }

  const shareExists = existing.shares.some((entry) => entry.id === shareId);
  if (!shareExists) {
    throw new AppError("Share not found", 404);
  }

  await prisma.documentShare.delete({ where: { id: shareId } });

  emitDomainEvent({
    event: "document.shared",
    actorId: actorUserId,
    documentId,
    metadata: { revokedShareId: shareId },
  });

  return { revoked: true as const, id: shareId };
}
