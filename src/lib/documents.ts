import { AppError } from "./http";
import {
  canDeleteDocument,
  canEditDocument,
  canManageShares,
  canReadDocument,
  getUserDocumentAccess,
  type ShareRole,
} from "./permissions";
import { prisma } from "./prisma";

const userSelect = {
  id: true,
  name: true,
  email: true,
} as const;

const shareSelect = {
  id: true,
  documentId: true,
  userId: true,
  role: true,
  createdAt: true,
  user: { select: userSelect },
} as const;

const documentSummarySelect = {
  id: true,
  title: true,
  ownerId: true,
  createdAt: true,
  updatedAt: true,
  owner: { select: userSelect },
  shares: {
    orderBy: { createdAt: "asc" as const },
    select: shareSelect,
  },
} as const;

const documentDetailSelect = {
  ...documentSummarySelect,
  content: true,
} as const;

const permissionSelect = {
  id: true,
  ownerId: true,
  shares: {
    select: { id: true, userId: true, role: true },
  },
} as const;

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
    where: { email },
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

  return prisma.user.upsert({
    where: { email: normalizedEmail },
    update: input.name?.trim() ? { name: displayName } : {},
    create: {
      email: normalizedEmail,
      name: displayName,
    },
    select: userSelect,
  });
}

export async function listDocumentsForUser(userId: string) {
  const [owned, sharedDocs] = await Promise.all([
    prisma.document.findMany({
      where: { ownerId: userId },
      orderBy: { updatedAt: "desc" },
      select: documentSummarySelect,
    }),
    prisma.document.findMany({
      where: { shares: { some: { userId } } },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        title: true,
        ownerId: true,
        createdAt: true,
        updatedAt: true,
        owner: { select: userSelect },
        shares: {
          where: { userId },
          select: shareSelect,
        },
      },
    }),
  ]);

  const shared = sharedDocs.map((doc) => ({
    ...doc,
    role: doc.shares[0]?.role ?? ("VIEWER" as ShareRole),
  }));

  return { owned, shared };
}

export async function createDocumentForUser(
  ownerId: string,
  input: { title?: string; content?: string },
) {
  return prisma.document.create({
    data: {
      title: input.title ?? "Untitled Document",
      content: input.content ?? "<p></p>",
      ownerId,
    },
    select: documentDetailSelect,
  });
}

async function getDocumentPermissionsOrThrow(documentId: string) {
  const document = await prisma.document.findUnique({
    where: { id: documentId },
    select: permissionSelect,
  });
  if (!document) {
    throw new AppError("Document not found", 404);
  }
  return document;
}

export async function getDocumentForUser(documentId: string, userId: string) {
  const document = await prisma.document.findUnique({
    where: { id: documentId },
    select: documentDetailSelect,
  });
  if (!document) {
    throw new AppError("Document not found", 404);
  }
  if (!canReadDocument(document, userId)) {
    throw new AppError("You do not have permission to view this document", 403);
  }

  return {
    document,
    accessLevel: getUserDocumentAccess(document, userId),
  };
}

export async function updateDocumentForUser(
  documentId: string,
  userId: string,
  input: { title?: string; content?: string },
) {
  const existing = await getDocumentPermissionsOrThrow(documentId);
  if (!canEditDocument(existing, userId)) {
    throw new AppError("View-only collaborators cannot edit this document", 403);
  }

  const document = await prisma.document.update({
    where: { id: documentId },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.content !== undefined ? { content: input.content } : {}),
    },
    select: documentDetailSelect,
  });

  return {
    document,
    accessLevel: getUserDocumentAccess(document, userId),
  };
}

export async function deleteDocumentForUser(
  documentId: string,
  userId: string,
) {
  const existing = await getDocumentPermissionsOrThrow(documentId);
  if (!canDeleteDocument(existing, userId)) {
    throw new AppError("Only the document owner can delete this document", 403);
  }

  await prisma.document.delete({ where: { id: documentId } });
  return { deleted: true as const, id: documentId };
}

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
  return { revoked: true as const, id: shareId };
}
