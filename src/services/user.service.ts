import { countTextStats, htmlToPlainText } from "@/lib/format";
import { AppError } from "@/lib/http";
import type { DocumentAccessLevel, ShareRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export const userSelect = {
  id: true,
  name: true,
  email: true,
} as const;

export interface ProfileRecentDocument {
  id: string;
  title: string;
  accessLevel: Exclude<DocumentAccessLevel, "NONE">;
  updatedAt: string;
  ownerName: string;
  wordCount: number;
}

export interface ProfileCollaborator {
  id: string;
  name: string;
  email: string;
  sharedDocCount: number;
}

export interface ProfileOutgoingInvite {
  id: string;
  documentId: string;
  documentTitle: string;
  email: string;
  role: ShareRole;
  token: string;
  createdAt: string;
}

export interface UserProfileOverview {
  user: {
    id: string;
    name: string;
    email: string;
    createdAt: string;
  };
  stats: {
    ownedCount: number;
    sharedCount: number;
    collaboratorsCount: number;
    pendingInvitesCount: number;
    totalWords: number;
  };
  recentDocuments: ProfileRecentDocument[];
  collaborators: ProfileCollaborator[];
  outgoingInvites: ProfileOutgoingInvite[];
}

export async function checkDatabaseHealth(): Promise<{ userCount: number }> {
  await prisma.$queryRaw`SELECT 1`;
  const userCount = await prisma.user.count();
  return { userCount };
}

export async function listAllUsers() {
  return prisma.user.findMany({
    orderBy: { email: "asc" },
    select: userSelect,
  });
}

export async function findUserById(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: userSelect,
  });
}

export async function findUserByEmail(email: string) {
  return prisma.user.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: userSelect,
  });
}

export async function upsertOAuthUser(input: {
  email: string;
  name?: string | null;
}) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const displayName =
    input.name?.trim() || normalizedEmail.split("@")[0] || "Google User";

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.upsert({
      where: { email: normalizedEmail },
      update: {},
      create: {
        email: normalizedEmail,
        name: displayName,
      },
      select: userSelect,
    });

    const pendingInvites = await tx.documentInvite.findMany({
      where: { email: normalizedEmail },
      select: {
        id: true,
        documentId: true,
        role: true,
        allowExport: true,
        expiresAt: true,
        document: { select: { ownerId: true } },
      },
    });

    const now = new Date();
    for (const invite of pendingInvites) {
      if (invite.expiresAt && invite.expiresAt <= now) {
        continue;
      }
      if (invite.document.ownerId !== user.id) {
        await tx.documentShare.upsert({
          where: {
            documentId_userId: {
              documentId: invite.documentId,
              userId: user.id,
            },
          },
          update: {
            role: invite.role,
            allowExport: invite.allowExport,
            expiresAt: invite.expiresAt,
          },
          create: {
            documentId: invite.documentId,
            userId: user.id,
            role: invite.role,
            allowExport: invite.allowExport,
            expiresAt: invite.expiresAt,
          },
        });
      }
    }

    if (pendingInvites.length > 0) {
      await tx.documentInvite.deleteMany({
        where: { id: { in: pendingInvites.map((invite) => invite.id) } },
      });
    }

    return user;
  });
}

export async function updateUserProfile(
  userId: string,
  input: { name: string },
) {
  const trimmedName = input.name.trim();
  if (!trimmedName) {
    throw new AppError("Display name cannot be empty", 400);
  }

  return prisma.user.update({
    where: { id: userId },
    data: { name: trimmedName },
    select: userSelect,
  });
}

export async function getUserProfileOverview(
  userId: string,
): Promise<UserProfileOverview> {
  const [userRecord, ownedDocs, sharedEntries, outgoingInvites] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, email: true, createdAt: true },
      }),
      prisma.document.findMany({
        where: { ownerId: userId },
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          title: true,
          content: true,
          updatedAt: true,
          shares: {
            select: {
              user: { select: userSelect },
            },
          },
        },
      }),
      prisma.documentShare.findMany({
        where: { userId },
        orderBy: { document: { updatedAt: "desc" } },
        select: {
          role: true,
          document: {
            select: {
              id: true,
              title: true,
              content: true,
              updatedAt: true,
              owner: { select: userSelect },
            },
          },
        },
      }),
      prisma.documentInvite.findMany({
        where: { invitedById: userId },
        orderBy: { createdAt: "desc" },
        take: 15,
        select: {
          id: true,
          documentId: true,
          email: true,
          role: true,
          token: true,
          createdAt: true,
          document: { select: { title: true } },
        },
      }),
    ]);

  if (!userRecord) {
    throw new AppError("User account not found", 404);
  }

  const collaboratorMap = new Map<string, ProfileCollaborator>();
  let totalWords = 0;

  const ownedRecent: ProfileRecentDocument[] = [];
  for (const doc of ownedDocs) {
    const words = countTextStats(htmlToPlainText(doc.content)).words;
    totalWords += words;

    for (const share of doc.shares) {
      const existing = collaboratorMap.get(share.user.id);
      if (existing) {
        existing.sharedDocCount += 1;
      } else {
        collaboratorMap.set(share.user.id, {
          ...share.user,
          sharedDocCount: 1,
        });
      }
    }

    ownedRecent.push({
      id: doc.id,
      title: doc.title,
      accessLevel: "OWNER",
      updatedAt: doc.updatedAt.toISOString(),
      ownerName: userRecord.name,
      wordCount: words,
    });
  }

  const sharedRecent: ProfileRecentDocument[] = [];
  for (const entry of sharedEntries) {
    const words = countTextStats(htmlToPlainText(entry.document.content)).words;
    const owner = entry.document.owner;
    const existing = collaboratorMap.get(owner.id);
    if (existing) {
      existing.sharedDocCount += 1;
    } else {
      collaboratorMap.set(owner.id, {
        ...owner,
        sharedDocCount: 1,
      });
    }

    sharedRecent.push({
      id: entry.document.id,
      title: entry.document.title,
      accessLevel: entry.role,
      updatedAt: entry.document.updatedAt.toISOString(),
      ownerName: owner.name,
      wordCount: words,
    });
  }

  const recentDocuments = [...ownedRecent, ...sharedRecent]
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .slice(0, 6);

  const collaborators = Array.from(collaboratorMap.values()).sort(
    (a, b) => b.sharedDocCount - a.sharedDocCount,
  );

  return {
    user: {
      id: userRecord.id,
      name: userRecord.name,
      email: userRecord.email,
      createdAt: userRecord.createdAt.toISOString(),
    },
    stats: {
      ownedCount: ownedDocs.length,
      sharedCount: sharedEntries.length,
      collaboratorsCount: collaborators.length,
      pendingInvitesCount: outgoingInvites.length,
      totalWords,
    },
    recentDocuments,
    collaborators,
    outgoingInvites: outgoingInvites.map((invite) => ({
      id: invite.id,
      documentId: invite.documentId,
      documentTitle: invite.document.title,
      email: invite.email,
      role: invite.role,
      token: invite.token,
      createdAt: invite.createdAt.toISOString(),
    })),
  };
}

export async function exportUserOwnedDocuments(userId: string) {
  const user = await findUserById(userId);
  if (!user) {
    throw new AppError("User account not found", 404);
  }

  const documents = await prisma.document.findMany({
    where: { ownerId: userId },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      content: true,
      version: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return {
    exportedAt: new Date().toISOString(),
    owner: user,
    documentCount: documents.length,
    documents: documents.map((doc) => ({
      ...doc,
      createdAt: doc.createdAt.toISOString(),
      updatedAt: doc.updatedAt.toISOString(),
    })),
  };
}
