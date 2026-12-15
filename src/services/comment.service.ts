import { emitDomainEvent } from "@/lib/events";
import { AppError } from "@/lib/http";
import {
  canCommentDocument,
  canEditDocument,
  canManageShares,
  canReadDocument,
  canSuggestDocument,
} from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { realtimeBroker } from "@/lib/realtime-broker";
import type {
  CommentKind,
  CommentStatus,
  DocumentCommentRecord,
  DocumentCommentReplyRecord,
  SuggestionResolution,
} from "@/types/dogollab";
import { getDocumentPermissionsOrThrow } from "./document.service";
import { userSelect } from "./user.service";

const replySelect = {
  id: true,
  commentId: true,
  authorId: true,
  body: true,
  createdAt: true,
  author: { select: userSelect },
} as const;

const commentSelect = {
  id: true,
  documentId: true,
  authorId: true,
  kind: true,
  status: true,
  quote: true,
  body: true,
  suggestionId: true,
  insertedText: true,
  deletedText: true,
  resolution: true,
  resolvedById: true,
  resolvedAt: true,
  createdAt: true,
  updatedAt: true,
  author: { select: userSelect },
  resolvedBy: { select: userSelect },
  replies: {
    orderBy: { createdAt: "asc" as const },
    select: replySelect,
  },
} as const;

function serializeReply(raw: {
  id: string;
  commentId: string;
  authorId: string;
  body: string;
  createdAt: Date;
  author: { id: string; name: string; email: string };
}): DocumentCommentReplyRecord {
  return {
    ...raw,
    createdAt: raw.createdAt.toISOString(),
  };
}

function serializeComment(raw: {
  id: string;
  documentId: string;
  authorId: string;
  kind: CommentKind;
  status: CommentStatus;
  quote: string;
  body: string;
  suggestionId: string | null;
  insertedText: string | null;
  deletedText: string | null;
  resolution: string | null;
  resolvedById: string | null;
  resolvedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  author: { id: string; name: string; email: string };
  resolvedBy: { id: string; name: string; email: string } | null;
  replies: Array<{
    id: string;
    commentId: string;
    authorId: string;
    body: string;
    createdAt: Date;
    author: { id: string; name: string; email: string };
  }>;
}): DocumentCommentRecord {
  return {
    ...raw,
    resolvedAt: raw.resolvedAt ? raw.resolvedAt.toISOString() : null,
    createdAt: raw.createdAt.toISOString(),
    updatedAt: raw.updatedAt.toISOString(),
    replies: raw.replies.map(serializeReply),
  };
}

export async function listDocumentComments(
  documentId: string,
  userId: string,
): Promise<DocumentCommentRecord[]> {
  const existing = await getDocumentPermissionsOrThrow(documentId);
  if (!canReadDocument(existing, userId)) {
    throw new AppError(
      "You do not have permission to view comments on this document",
      403,
    );
  }

  const rows = await prisma.documentComment.findMany({
    where: { documentId },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    select: commentSelect,
  });

  return rows.map(serializeComment);
}

export async function createDocumentComment(
  documentId: string,
  userId: string,
  input: {
    kind: CommentKind;
    quote: string;
    body: string;
    suggestionId?: string;
    insertedText?: string;
    deletedText?: string;
  },
): Promise<DocumentCommentRecord> {
  const existing = await getDocumentPermissionsOrThrow(documentId);
  if (input.kind === "SUGGESTION") {
    if (!canSuggestDocument(existing, userId)) {
      throw new AppError(
        "Your role cannot propose inline suggestions on this document",
        403,
      );
    }
  } else if (!canCommentDocument(existing, userId)) {
    throw new AppError(
      "View-only collaborators cannot post comments on this document",
      403,
    );
  }

  if (input.kind === "SUGGESTION" && input.suggestionId) {
    const existingSuggestion = await prisma.documentComment.findFirst({
      where: {
        documentId,
        suggestionId: input.suggestionId,
        status: "OPEN",
      },
      select: { id: true },
    });

    if (existingSuggestion) {
      const updated = await prisma.documentComment.update({
        where: { id: existingSuggestion.id },
        data: {
          body: input.body,
          quote: input.quote,
          ...(input.insertedText !== undefined
            ? { insertedText: input.insertedText }
            : {}),
          ...(input.deletedText !== undefined
            ? { deletedText: input.deletedText }
            : {}),
        },
        select: commentSelect,
      });

      realtimeBroker.broadcast(documentId, {
        type: "comments-changed",
        commentId: updated.id,
      });

      return serializeComment(updated);
    }
  }

  const created = await prisma.documentComment.create({
    data: {
      documentId,
      authorId: userId,
      kind: input.kind,
      quote: input.quote,
      body: input.body,
      suggestionId: input.suggestionId ?? null,
      insertedText: input.insertedText ?? null,
      deletedText: input.deletedText ?? null,
    },
    select: commentSelect,
  });

  realtimeBroker.broadcast(documentId, {
    type: "comments-changed",
    commentId: created.id,
  });

  emitDomainEvent({
    event: "document.updated",
    actorId: userId,
    documentId,
    metadata: { commentCreated: created.id, kind: input.kind },
  });

  return serializeComment(created);
}

export async function addCommentReply(
  documentId: string,
  commentId: string,
  userId: string,
  body: string,
): Promise<DocumentCommentReplyRecord> {
  const existing = await getDocumentPermissionsOrThrow(documentId);
  if (!canCommentDocument(existing, userId)) {
    throw new AppError(
      "View-only collaborators cannot reply to comments",
      403,
    );
  }

  const comment = await prisma.documentComment.findUnique({
    where: { id: commentId },
    select: { id: true, documentId: true },
  });
  if (!comment || comment.documentId !== documentId) {
    throw new AppError("Comment thread not found", 404);
  }

  const [reply] = await prisma.$transaction([
    prisma.documentCommentReply.create({
      data: {
        commentId,
        authorId: userId,
        body,
      },
      select: replySelect,
    }),
    prisma.documentComment.update({
      where: { id: commentId },
      data: { updatedAt: new Date() },
      select: { id: true },
    }),
  ]);

  realtimeBroker.broadcast(documentId, {
    type: "comments-changed",
    commentId,
  });

  return serializeReply(reply);
}

export async function updateDocumentComment(
  documentId: string,
  commentId: string,
  userId: string,
  input: {
    status?: CommentStatus;
    resolution?: SuggestionResolution;
    body?: string;
  },
): Promise<DocumentCommentRecord> {
  const existingPerms = await getDocumentPermissionsOrThrow(documentId);
  if (!canReadDocument(existingPerms, userId)) {
    throw new AppError("Access denied", 403);
  }

  const comment = await prisma.documentComment.findUnique({
    where: { id: commentId },
    select: { id: true, documentId: true, authorId: true, kind: true },
  });
  if (!comment || comment.documentId !== documentId) {
    throw new AppError("Comment thread not found", 404);
  }

  const isEditor = canEditDocument(existingPerms, userId);
  const isAuthor = comment.authorId === userId;

  if (input.resolution !== undefined && !isEditor) {
    throw new AppError(
      "Only editors or the owner can accept or reject suggestions",
      403,
    );
  }

  if (input.body !== undefined && !isAuthor) {
    throw new AppError("Only the comment author can edit this text", 403);
  }

  if (input.status !== undefined && !isEditor && !isAuthor) {
    throw new AppError(
      "Only editors or the comment author can resolve this thread",
      403,
    );
  }

  const nextStatus: CommentStatus | undefined =
    input.resolution !== undefined ? "RESOLVED" : input.status;

  const updated = await prisma.documentComment.update({
    where: { id: commentId },
    data: {
      ...(input.body !== undefined ? { body: input.body } : {}),
      ...(input.resolution !== undefined
        ? { resolution: input.resolution }
        : {}),
      ...(nextStatus !== undefined
        ? {
            status: nextStatus,
            resolvedById: nextStatus === "RESOLVED" ? userId : null,
            resolvedAt: nextStatus === "RESOLVED" ? new Date() : null,
            ...(nextStatus === "OPEN" ? { resolution: null } : {}),
          }
        : {}),
    },
    select: commentSelect,
  });

  realtimeBroker.broadcast(documentId, {
    type: "comments-changed",
    commentId: updated.id,
  });

  return serializeComment(updated);
}

export async function deleteDocumentComment(
  documentId: string,
  commentId: string,
  userId: string,
): Promise<{ deleted: true; id: string }> {
  const existingPerms = await getDocumentPermissionsOrThrow(documentId);
  if (!canReadDocument(existingPerms, userId)) {
    throw new AppError("Access denied", 403);
  }

  const comment = await prisma.documentComment.findUnique({
    where: { id: commentId },
    select: { id: true, documentId: true, authorId: true },
  });
  if (!comment || comment.documentId !== documentId) {
    throw new AppError("Comment thread not found", 404);
  }

  const canRemove =
    canManageShares(existingPerms, userId) ||
    canEditDocument(existingPerms, userId) ||
    comment.authorId === userId;

  if (!canRemove) {
    throw new AppError("You cannot delete this comment thread", 403);
  }

  await prisma.documentComment.delete({ where: { id: commentId } });

  realtimeBroker.broadcast(documentId, {
    type: "comments-changed",
    commentId,
  });

  return { deleted: true, id: commentId };
}
