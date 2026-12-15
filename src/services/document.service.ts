import { emitDomainEvent } from "@/lib/events";
import { recordAnalyticsEvent } from "@/lib/analytics";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { getDocumentExcerpt } from "@/lib/format";
import { createBlankPdfBytes } from "@/lib/pdf-export";
import { getDocumentTemplateById } from "@/lib/templates";
import { AppError } from "@/lib/http";
import {
  canDeleteDocument,
  canEditDocument,
  canManageShares,
  resolveDocumentCapabilities,
  type ShareRole,
} from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { sanitizeDocumentHtml } from "@/lib/sanitize";
import { userSelect } from "./user.service";

export const shareSelect = {
  id: true,
  documentId: true,
  userId: true,
  role: true,
  allowExport: true,
  expiresAt: true,
  createdAt: true,
  user: { select: userSelect },
} as const;

export const inviteSelect = {
  id: true,
  documentId: true,
  email: true,
  role: true,
  allowExport: true,
  expiresAt: true,
  token: true,
  createdAt: true,
} as const;

export const shareLinkSelect = {
  access: true,
  token: true,
} as const;

export const documentSummarySelect = {
  id: true,
  title: true,
  docType: true,
  pdfPageCount: true,
  version: true,
  ownerId: true,
  createdAt: true,
  updatedAt: true,
  owner: { select: userSelect },
  shares: {
    orderBy: { createdAt: "asc" as const },
    select: shareSelect,
  },
  shareLink: {
    select: shareLinkSelect,
  },
} as const;

export const documentDetailSelect = {
  ...documentSummarySelect,
  content: true,
  invites: {
    orderBy: { createdAt: "asc" as const },
    select: inviteSelect,
  },
} as const;

const permissionSelect = {
  id: true,
  title: true,
  ownerId: true,
  shares: {
    select: {
      id: true,
      userId: true,
      role: true,
      allowExport: true,
      expiresAt: true,
    },
  },
  shareLink: {
    select: { access: true },
  },
} as const;

export async function getDocumentPermissionsOrThrow(documentId: string) {
  const document = await prisma.document.findUnique({
    where: { id: documentId },
    select: permissionSelect,
  });
  if (!document) {
    throw new AppError("Document not found", 404);
  }
  return document;
}

export async function listDocumentsForUser(
  userId: string,
  options?: { cursor?: string; limit?: number },
) {
  const limit = options?.limit ?? 20;
  const cursor = options?.cursor;

  const now = new Date();
  const pinnedEnabled =
    isFeatureEnabled("pinnedDocs") &&
    typeof prisma.documentPin?.findMany === "function";

  const [ownedRows, sharedDocs, pinRows] = await Promise.all([
    prisma.document.findMany({
      where: { ownerId: userId },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: {
        ...documentSummarySelect,
        content: true,
      },
    }),
    prisma.document.findMany({
      where: {
        shares: {
          some: {
            userId,
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          },
        },
      },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      take: limit,
      select: {
        id: true,
        title: true,
        docType: true,
        pdfPageCount: true,
        content: true,
        version: true,
        ownerId: true,
        createdAt: true,
        updatedAt: true,
        owner: { select: userSelect },
        shares: {
          where: {
            userId,
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          },
          select: shareSelect,
        },
        shareLink: {
          select: shareLinkSelect,
        },
      },
    }),
    pinnedEnabled
      ? prisma.documentPin.findMany({
          where: { userId },
          select: { documentId: true },
        })
      : Promise.resolve([]),
  ]);

  const pinnedIds = new Set(pinRows.map((pin) => pin.documentId));

  let nextCursor: string | null = null;
  const slicedOwned =
    ownedRows.length > limit ? ownedRows.slice(0, limit) : ownedRows;
  if (ownedRows.length > limit) {
    nextCursor = slicedOwned[slicedOwned.length - 1]?.id ?? null;
  }

  const owned = slicedOwned.map(({ content, ...rest }) => ({
    ...rest,
    excerpt: getDocumentExcerpt(content),
    pinned: pinnedIds.has(rest.id),
  }));

  const shared = sharedDocs.map(({ content, ...doc }) => ({
    ...doc,
    role: doc.shares[0]?.role ?? ("VIEWER" as ShareRole),
    excerpt: getDocumentExcerpt(content),
    pinned: pinnedIds.has(doc.id),
  }));

  return { owned, shared, nextCursor };
}

export async function getDocumentPdfDataForUser(documentId: string) {
  const document = await prisma.document.findUnique({
    where: { id: documentId },
    select: {
      id: true,
      title: true,
      docType: true,
      pdfData: true,
      pdfPageCount: true,
      ownerId: true,
      shares: {
        select: {
          userId: true,
          role: true,
          allowExport: true,
          expiresAt: true,
        },
      },
      shareLink: {
        select: { access: true },
      },
    },
  });

  if (!document) {
    throw new AppError("Document not found", 404);
  }

  return document;
}

export async function createDocumentForUser(
  ownerId: string,
  input: {
    title?: string;
    content?: string;
    templateId?: string;
    docType?: "DOCUMENT" | "PDF";
  },
) {
  const template =
    input.templateId && isFeatureEnabled("templates")
      ? getDocumentTemplateById(input.templateId)
      : null;

  const docType = input.docType === "PDF" ? "PDF" : "DOCUMENT";
  const blankPdfBytes =
    docType === "PDF" ? await createBlankPdfBytes() : undefined;

  const safeContent =
    input.content !== undefined
      ? sanitizeDocumentHtml(input.content)
      : template
        ? sanitizeDocumentHtml(template.content)
        : "<p></p>";

  const resolvedTitle =
    input.title ??
    (template
      ? template.defaultTitle
      : docType === "PDF"
        ? "Untitled PDF"
        : "Untitled Document");

  const document = await prisma.document.create({
    data: {
      title: resolvedTitle,
      docType,
      content: safeContent,
      ...(blankPdfBytes
        ? {
            pdfData: new Uint8Array(blankPdfBytes),
            pdfPageCount: 1,
          }
        : {}),
      ownerId,
      shareLink: {
        create: {
          access: "RESTRICTED",
        },
      },
    },
    select: documentDetailSelect,
  });

  emitDomainEvent({
    event: "document.created",
    actorId: ownerId,
    documentId: document.id,
  });

  if (template) {
    void recordAnalyticsEvent({
      event: "template_used",
      feature: "templates",
      userId: ownerId,
      documentId: document.id,
      metadata: { templateId: template.id },
    });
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
  const capabilities = resolveDocumentCapabilities(document, userId);
  if (!capabilities.canRead) {
    throw new AppError(
      "You do not have permission to view this document",
      403,
    );
  }

  return {
    document: canManageShares(document, userId)
      ? document
      : {
          ...document,
          invites: undefined,
        },
    accessLevel: capabilities.accessLevel,
    capabilities,
  };
}

export async function updateDocumentForUser(
  documentId: string,
  userId: string,
  input: { title?: string; content?: string; expectedVersion?: number },
) {
  const existing = await getDocumentPermissionsOrThrow(documentId);
  if (!canEditDocument(existing, userId)) {
    throw new AppError("View-only collaborators cannot edit this document", 403);
  }

  const sanitizedContent =
    input.content !== undefined
      ? sanitizeDocumentHtml(input.content)
      : undefined;

  const updatePayload = {
    ...(input.title !== undefined ? { title: input.title } : {}),
    ...(sanitizedContent !== undefined ? { content: sanitizedContent } : {}),
    version: { increment: 1 },
  };

  let document;
  if (input.expectedVersion !== undefined) {
    const updated = await prisma.document.updateMany({
      where: {
        id: documentId,
        version: input.expectedVersion,
      },
      data: updatePayload,
    });

    if (updated.count === 0) {
      throw new AppError(
        "Document was modified elsewhere. Reload to get the latest version.",
        409,
        "VERSION_CONFLICT",
      );
    }

    document = await prisma.document.findUnique({
      where: { id: documentId },
      select: documentDetailSelect,
    });
    if (!document) {
      throw new AppError("Document not found", 404);
    }
  } else {
    document = await prisma.document.update({
      where: { id: documentId },
      data: updatePayload,
      select: documentDetailSelect,
    });
  }

  emitDomainEvent({
    event: "document.updated",
    actorId: userId,
    documentId: document.id,
    metadata: { version: document.version },
  });

  const capabilities = resolveDocumentCapabilities(document, userId);

  return {
    document: canManageShares(document, userId)
      ? document
      : {
          ...document,
          invites: undefined,
        },
    accessLevel: capabilities.accessLevel,
    capabilities,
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

  emitDomainEvent({
    event: "document.deleted",
    actorId: userId,
    documentId,
  });

  return { deleted: true as const, id: documentId };
}
