import * as Y from "yjs";
import { emitDomainEvent } from "@/lib/events";
import { AppError } from "@/lib/http";
import {
  canEditDocument,
  canReadDocument,
  canWriteCrdtDocument,
  resolveDocumentCapabilities,
} from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import {
  readPdfAnnotationsFromYDoc,
  type PdfAnnotation,
} from "@/lib/pdf-collaboration";
import { realtimeBroker } from "@/lib/realtime-broker";
import { sanitizeDocumentHtml } from "@/lib/sanitize";
import { getDocumentPermissionsOrThrow } from "./document.service";

const COMPACTION_THRESHOLD = 25;

export function base64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const buf = Buffer.from(base64, "base64");
  if (buf.length === 0) {
    throw new AppError("Empty CRDT update payload", 400);
  }
  const bytes = new Uint8Array(new ArrayBuffer(buf.byteLength));
  bytes.set(buf);
  return bytes;
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64");
}

function assertValidYjsUpdate(bytes: Uint8Array): void {
  try {
    Y.decodeUpdate(bytes);
  } catch {
    throw new AppError("Invalid CRDT update payload", 400);
  }
}

export async function getRealtimeBootstrap(documentId: string, userId: string) {
  const document = await prisma.document.findUnique({
    where: { id: documentId },
    select: {
      id: true,
      title: true,
      content: true,
      version: true,
      ownerId: true,
      yjsState: true,
      yjsCompactedSeq: true,
      shares: {
        select: {
          userId: true,
          role: true,
          allowExport: true,
          expiresAt: true,
        },
      },
      shareLink: { select: { access: true } },
    },
  });

  if (!document) {
    throw new AppError("Document not found", 404);
  }

  const capabilities = resolveDocumentCapabilities(document, userId);
  if (!capabilities.canRead) {
    throw new AppError(
      "You do not have permission to access this document",
      403,
    );
  }

  const uncompacted = await prisma.documentCrdtUpdate.findMany({
    where: {
      documentId,
      seq: { gt: document.yjsCompactedSeq },
    },
    orderBy: { seq: "asc" },
    select: { seq: true, update: true },
  });

  const parts: Uint8Array[] = [];
  if (document.yjsState) {
    parts.push(document.yjsState);
  }
  for (const row of uncompacted) {
    parts.push(row.update);
  }

  const needsSeed = parts.length === 0;
  const mergedState =
    parts.length === 0
      ? new Uint8Array(0)
      : parts.length === 1
        ? parts[0]
        : Y.mergeUpdates(parts);

  const latestSeq =
    uncompacted.length > 0
      ? uncompacted[uncompacted.length - 1].seq
      : document.yjsCompactedSeq;

  return {
    stateBase64: mergedState.length > 0 ? uint8ArrayToBase64(mergedState) : "",
    latestSeq,
    needsSeed,
    htmlFallback: needsSeed ? document.content : undefined,
    title: document.title,
    version: document.version,
    accessLevel: capabilities.accessLevel,
    capabilities,
    linkAccess: document.shareLink?.access ?? "RESTRICTED",
    activeAwareness: realtimeBroker.getActiveAwareness(documentId),
  };
}

export async function seedDocumentCrdtIfEmpty(
  documentId: string,
  userId: string,
  clientId: number,
  updateBase64: string,
  htmlSnapshot?: string,
) {
  const existing = await getDocumentPermissionsOrThrow(documentId);
  if (!canWriteCrdtDocument(existing, userId)) {
    throw new AppError("View-only collaborators cannot initialize editing", 403);
  }

  const bytes = base64ToUint8Array(updateBase64);
  assertValidYjsUpdate(bytes);

  const updated = await prisma.document.updateMany({
    where: { id: documentId, yjsState: null },
    data: {
      yjsState: bytes,
      ...(htmlSnapshot !== undefined
        ? { content: sanitizeDocumentHtml(htmlSnapshot) }
        : {}),
    },
  });

  if (updated.count === 1) {
    realtimeBroker.broadcast(documentId, {
      type: "seed-committed",
      seq: 0,
      stateBase64: updateBase64,
      originClientId: clientId,
    });
    return { won: true as const, stateBase64: updateBase64, seq: 0 };
  }

  const bootstrap = await getRealtimeBootstrap(documentId, userId);
  return {
    won: false as const,
    stateBase64: bootstrap.stateBase64,
    seq: bootstrap.latestSeq,
  };
}

export async function compactDocumentCrdtUpdates(
  documentId: string,
): Promise<boolean> {
  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    select: { yjsState: true, yjsCompactedSeq: true },
  });
  if (!doc) {
    return false;
  }

  const updates = await prisma.documentCrdtUpdate.findMany({
    where: {
      documentId,
      seq: { gt: doc.yjsCompactedSeq },
    },
    orderBy: { seq: "asc" },
    select: { seq: true, update: true },
  });

  if (updates.length < COMPACTION_THRESHOLD) {
    return false;
  }

  const parts: Uint8Array[] = [];
  if (doc.yjsState) {
    parts.push(doc.yjsState);
  }
  for (const row of updates) {
    parts.push(row.update);
  }

  const merged = Y.mergeUpdates(parts);
  const mergedBytes = new Uint8Array(new ArrayBuffer(merged.byteLength));
  mergedBytes.set(merged);

  const maxSeq = updates[updates.length - 1].seq;

  const compacted = await prisma.$transaction(async (tx) => {
    const res = await tx.document.updateMany({
      where: {
        id: documentId,
        yjsCompactedSeq: doc.yjsCompactedSeq,
      },
      data: {
        yjsState: mergedBytes,
        yjsCompactedSeq: maxSeq,
      },
    });

    if (res.count === 0) {
      return false;
    }

    await tx.documentCrdtUpdate.deleteMany({
      where: {
        documentId,
        seq: { lte: maxSeq },
      },
    });
    return true;
  });

  return compacted;
}

export async function appendDocumentCrdtUpdate(
  documentId: string,
  userId: string,
  clientId: number,
  updateBase64: string,
  htmlSnapshot?: string,
) {
  const existing = await getDocumentPermissionsOrThrow(documentId);
  if (!canWriteCrdtDocument(existing, userId)) {
    throw new AppError(
      "Collaborators without edit or suggest access cannot modify content",
      403,
    );
  }

  const bytes = base64ToUint8Array(updateBase64);
  assertValidYjsUpdate(bytes);

  const [created, docMeta] = await prisma.$transaction([
    prisma.documentCrdtUpdate.create({
      data: {
        documentId,
        actorId: userId,
        update: bytes,
      },
      select: { seq: true },
    }),
    prisma.document.update({
      where: { id: documentId },
      data: {
        updatedAt: new Date(),
        ...(htmlSnapshot !== undefined
          ? { content: sanitizeDocumentHtml(htmlSnapshot) }
          : {}),
      },
      select: { yjsCompactedSeq: true },
    }),
  ]);

  realtimeBroker.broadcast(documentId, {
    type: "yjs-update",
    seq: created.seq,
    updateBase64,
    actorId: userId,
    originClientId: clientId,
  });

  if (created.seq - docMeta.yjsCompactedSeq >= COMPACTION_THRESHOLD) {
    void compactDocumentCrdtUpdates(documentId).catch(() => undefined);
  }

  return { seq: created.seq };
}

export async function updateDocumentTitleRealtime(
  documentId: string,
  userId: string,
  clientId: number,
  title: string,
) {
  const existing = await getDocumentPermissionsOrThrow(documentId);
  if (!canEditDocument(existing, userId)) {
    throw new AppError("View-only collaborators cannot rename this document", 403);
  }

  const trimmed = title.trim() || "Untitled Document";
  const updated = await prisma.document.update({
    where: { id: documentId },
    data: {
      title: trimmed,
      version: { increment: 1 },
    },
    select: { title: true, version: true },
  });

  realtimeBroker.broadcast(documentId, {
    type: "title-update",
    title: updated.title,
    version: updated.version,
    actorId: userId,
    originClientId: clientId,
  });

  emitDomainEvent({
    event: "document.updated",
    actorId: userId,
    documentId,
    metadata: { version: updated.version },
  });

  return updated;
}

export async function fetchIncrementalUpdatesSince(
  documentId: string,
  userId: string,
  afterSeq: number,
) {
  const existing = await getDocumentPermissionsOrThrow(documentId);
  if (!canReadDocument(existing, userId)) {
    throw new AppError("Access revoked", 403);
  }

  const rows = await prisma.documentCrdtUpdate.findMany({
    where: {
      documentId,
      seq: { gt: afterSeq },
    },
    orderBy: { seq: "asc" },
    take: 100,
    select: { seq: true, actorId: true, update: true },
  });

  return rows.map((row) => ({
    seq: row.seq,
    actorId: row.actorId,
    updateBase64: uint8ArrayToBase64(row.update),
  }));
}

export async function loadPdfAnnotationsFromServer(
  documentId: string,
): Promise<PdfAnnotation[]> {
  const docRecord = await prisma.document.findUnique({
    where: { id: documentId },
    select: {
      yjsState: true,
      yjsCompactedSeq: true,
    },
  });

  if (!docRecord) {
    return [];
  }

  const uncompacted = await prisma.documentCrdtUpdate.findMany({
    where: {
      documentId,
      seq: { gt: docRecord.yjsCompactedSeq },
    },
    orderBy: { seq: "asc" },
    select: { update: true },
  });

  const ydoc = new Y.Doc();
  if (docRecord.yjsState) {
    Y.applyUpdate(ydoc, docRecord.yjsState);
  }
  for (const row of uncompacted) {
    Y.applyUpdate(ydoc, row.update);
  }

  const annotations = readPdfAnnotationsFromYDoc(ydoc);
  ydoc.destroy();
  return annotations;
}
