import * as Y from "yjs";
import { emitDomainEvent } from "@/lib/events";
import { countTextStats, htmlToPlainText } from "@/lib/format";
import { AppError } from "@/lib/http";
import { canEditDocument, canReadDocument } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { realtimeBroker } from "@/lib/realtime-broker";
import { sanitizeDocumentHtml } from "@/lib/sanitize";
import type { DocumentVersionRecord } from "@/types/dogollab";
import { getDocumentPermissionsOrThrow } from "./document.service";
import { userSelect } from "./user.service";

const versionSelect = {
  id: true,
  documentId: true,
  versionNumber: true,
  label: true,
  title: true,
  content: true,
  wordCount: true,
  createdById: true,
  createdAt: true,
  createdBy: { select: userSelect },
} as const;

function serializeVersion(raw: {
  id: string;
  documentId: string;
  versionNumber: number;
  label: string | null;
  title: string;
  content: string;
  wordCount: number;
  createdById: string;
  createdAt: Date;
  createdBy: { id: string; name: string; email: string };
}): DocumentVersionRecord {
  return {
    ...raw,
    createdAt: raw.createdAt.toISOString(),
  };
}

function toPrismaBytes(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const copy = new Uint8Array(new ArrayBuffer(bytes.byteLength));
  copy.set(bytes);
  return copy;
}

export async function listDocumentVersions(
  documentId: string,
  userId: string,
): Promise<DocumentVersionRecord[]> {
  const existing = await getDocumentPermissionsOrThrow(documentId);
  if (!canReadDocument(existing, userId)) {
    throw new AppError(
      "You do not have permission to view version history",
      403,
    );
  }

  const rows = await prisma.documentVersion.findMany({
    where: { documentId },
    orderBy: [{ versionNumber: "desc" }],
    take: 50,
    select: versionSelect,
  });

  return rows.map(serializeVersion);
}

export async function createDocumentVersion(
  documentId: string,
  userId: string,
  input?: { label?: string; title?: string; content?: string },
): Promise<DocumentVersionRecord> {
  const existingPerms = await getDocumentPermissionsOrThrow(documentId);
  if (!canEditDocument(existingPerms, userId)) {
    throw new AppError(
      "Only editors or the owner can save version snapshots",
      403,
    );
  }

  const document = await prisma.document.findUnique({
    where: { id: documentId },
    select: {
      id: true,
      title: true,
      content: true,
      yjsState: true,
      yjsCompactedSeq: true,
    },
  });
  if (!document) {
    throw new AppError("Document not found", 404);
  }

  const uncompacted = await prisma.documentCrdtUpdate.findMany({
    where: { documentId, seq: { gt: document.yjsCompactedSeq } },
    orderBy: { seq: "asc" },
    select: { update: true },
  });

  const parts: Uint8Array[] = [];
  if (document.yjsState) parts.push(document.yjsState);
  for (const row of uncompacted) parts.push(row.update);
  const mergedYjsState =
    parts.length === 0
      ? null
      : parts.length === 1
        ? toPrismaBytes(parts[0])
        : toPrismaBytes(Y.mergeUpdates(parts));

  const snapshotTitle = input?.title?.trim() || document.title;
  const snapshotContent = sanitizeDocumentHtml(
    input?.content !== undefined ? input.content : document.content,
  );
  const wordCount = countTextStats(htmlToPlainText(snapshotContent)).words;
  const label = input?.label?.trim() || null;

  const created = await prisma.$transaction(async (tx) => {
    const agg = await tx.documentVersion.aggregate({
      where: { documentId },
      _max: { versionNumber: true },
    });
    const nextNumber = (agg._max.versionNumber ?? 0) + 1;

    return tx.documentVersion.create({
      data: {
        documentId,
        versionNumber: nextNumber,
        label,
        title: snapshotTitle,
        content: snapshotContent,
        yjsState: mergedYjsState,
        wordCount,
        createdById: userId,
      },
      select: versionSelect,
    });
  });

  realtimeBroker.broadcast(documentId, {
    type: "versions-changed",
  });

  emitDomainEvent({
    event: "document.updated",
    actorId: userId,
    documentId,
    metadata: { savedVersionNumber: created.versionNumber },
  });

  return serializeVersion(created);
}

export async function restoreDocumentVersion(
  documentId: string,
  versionId: string,
  actorUserId: string,
) {
  const existingPerms = await getDocumentPermissionsOrThrow(documentId);
  if (!canEditDocument(existingPerms, actorUserId)) {
    throw new AppError(
      "Only editors or the owner can restore previous versions",
      403,
    );
  }

  const targetVersion = await prisma.documentVersion.findUnique({
    where: { id: versionId },
    select: {
      id: true,
      documentId: true,
      versionNumber: true,
      title: true,
      content: true,
      yjsState: true,
    },
  });

  if (!targetVersion || targetVersion.documentId !== documentId) {
    throw new AppError("Document version not found", 404);
  }

  const currentDoc = await prisma.document.findUnique({
    where: { id: documentId },
    select: {
      id: true,
      title: true,
      content: true,
      yjsState: true,
      yjsCompactedSeq: true,
    },
  });
  if (!currentDoc) {
    throw new AppError("Document not found", 404);
  }

  const currentUncompacted = await prisma.documentCrdtUpdate.findMany({
    where: { documentId, seq: { gt: currentDoc.yjsCompactedSeq } },
    orderBy: { seq: "asc" },
    select: { update: true },
  });
  const currentParts: Uint8Array[] = [];
  if (currentDoc.yjsState) currentParts.push(currentDoc.yjsState);
  for (const row of currentUncompacted) currentParts.push(row.update);
  const currentMergedState =
    currentParts.length === 0
      ? null
      : currentParts.length === 1
        ? toPrismaBytes(currentParts[0])
        : toPrismaBytes(Y.mergeUpdates(currentParts));

  const restoredBytes = targetVersion.yjsState
    ? toPrismaBytes(targetVersion.yjsState)
    : null;

  await prisma.$transaction(async (tx) => {
    const agg = await tx.documentVersion.aggregate({
      where: { documentId },
      _max: { versionNumber: true },
    });
    const nextNumber = (agg._max.versionNumber ?? 0) + 1;

    // Save non-destructive pre-restore checkpoint
    await tx.documentVersion.create({
      data: {
        documentId,
        versionNumber: nextNumber,
        label: `Before restoring v${targetVersion.versionNumber}`,
        title: currentDoc.title,
        content: sanitizeDocumentHtml(currentDoc.content),
        yjsState: currentMergedState,
        wordCount: countTextStats(htmlToPlainText(currentDoc.content)).words,
        createdById: actorUserId,
      },
    });

    await tx.documentCrdtUpdate.deleteMany({
      where: { documentId },
    });

    await tx.document.update({
      where: { id: documentId },
      data: {
        title: targetVersion.title,
        content: targetVersion.content,
        yjsState: restoredBytes,
        yjsCompactedSeq: 0,
        version: { increment: 1 },
      },
    });
  });

  realtimeBroker.broadcast(documentId, {
    type: "document-restored",
    versionNumber: targetVersion.versionNumber,
    title: targetVersion.title,
    actorId: actorUserId,
  });
  realtimeBroker.broadcast(documentId, {
    type: "versions-changed",
  });

  emitDomainEvent({
    event: "document.updated",
    actorId: actorUserId,
    documentId,
    metadata: { restoredFromVersion: targetVersion.versionNumber },
  });

  return {
    restoredVersionNumber: targetVersion.versionNumber,
    title: targetVersion.title,
    content: targetVersion.content,
  };
}
