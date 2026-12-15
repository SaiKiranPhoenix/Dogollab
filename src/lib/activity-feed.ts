import { formatRoleLabel, type ShareRole } from "@/lib/permissions";

export type ActivityItemKind = "comment" | "suggestion" | "reply" | "share";

export interface ActivityFeedItem {
  id: string;
  kind: ActivityItemKind;
  documentId: string;
  documentTitle: string;
  actorName: string;
  summary: string;
  createdAt: string;
  unread: boolean;
}

export interface RawActivityInputs {
  lastSeenActivityAt: Date | null;
  comments: Array<{
    id: string;
    documentId: string;
    documentTitle: string;
    authorName: string;
    kind: "COMMENT" | "SUGGESTION";
    status: "OPEN" | "RESOLVED";
    body: string;
    quote: string;
    createdAt: Date;
  }>;
  replies: Array<{
    id: string;
    documentId: string;
    documentTitle: string;
    authorName: string;
    body: string;
    createdAt: Date;
  }>;
  shares: Array<{
    id: string;
    documentId: string;
    documentTitle: string;
    ownerName: string;
    role: ShareRole;
    createdAt: Date;
  }>;
}

function truncateText(text: string, maxLength = 96): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLength) {
    return clean;
  }
  return `${clean.slice(0, maxLength - 1)}…`;
}

/**
 * Pure feed merger that ranks comments, pending suggestions, replies, and
 * incoming shares chronologically and flags items newer than `lastSeenActivityAt`.
 */
export function buildActivityFeed(
  input: RawActivityInputs,
  limit = 20
): { items: ActivityFeedItem[]; unreadCount: number } {
  const cutoffMs = input.lastSeenActivityAt?.getTime() ?? 0;
  const items: Array<ActivityFeedItem & { sortMs: number }> = [];

  for (const comment of input.comments) {
    const isSuggestion = comment.kind === "SUGGESTION";
    const preview = truncateText(comment.body || comment.quote || "Updated text");
    items.push({
      id: `comment:${comment.id}`,
      kind: isSuggestion ? "suggestion" : "comment",
      documentId: comment.documentId,
      documentTitle: comment.documentTitle,
      actorName: comment.authorName,
      summary: isSuggestion
        ? `${comment.status === "OPEN" ? "Suggested edit" : "Suggestion resolved"}: "${preview}"`
        : `Commented: "${preview}"`,
      createdAt: comment.createdAt.toISOString(),
      unread: comment.createdAt.getTime() > cutoffMs,
      sortMs: comment.createdAt.getTime(),
    });
  }

  for (const reply of input.replies) {
    items.push({
      id: `reply:${reply.id}`,
      kind: "reply",
      documentId: reply.documentId,
      documentTitle: reply.documentTitle,
      actorName: reply.authorName,
      summary: `Replied: "${truncateText(reply.body)}"`,
      createdAt: reply.createdAt.toISOString(),
      unread: reply.createdAt.getTime() > cutoffMs,
      sortMs: reply.createdAt.getTime(),
    });
  }

  for (const share of input.shares) {
    items.push({
      id: `share:${share.id}`,
      kind: "share",
      documentId: share.documentId,
      documentTitle: share.documentTitle,
      actorName: share.ownerName,
      summary: `Shared this doc with ${formatRoleLabel(share.role)} access`,
      createdAt: share.createdAt.toISOString(),
      unread: share.createdAt.getTime() > cutoffMs,
      sortMs: share.createdAt.getTime(),
    });
  }

  items.sort((a, b) => b.sortMs - a.sortMs);

  const bounded = items.slice(0, limit).map((item) => ({
    id: item.id,
    kind: item.kind,
    documentId: item.documentId,
    documentTitle: item.documentTitle,
    actorName: item.actorName,
    summary: item.summary,
    createdAt: item.createdAt,
    unread: item.unread,
  }));

  const unreadCount = bounded.filter((item) => item.unread).length;
  return { items: bounded, unreadCount };
}
