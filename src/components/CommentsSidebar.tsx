"use client";

import {
  Check,
  CheckCircle2,
  CornerDownRight,
  GitPullRequest,
  Loader2,
  MessageSquarePlus,
  Quote,
  RotateCcw,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import { getCollaboratorColor } from "@/lib/colors";
import { formatRelativeTime, getInitials } from "@/lib/format";
import type {
  CommentStatus,
  DocumentCommentRecord,
  SuggestionResolution,
  UserSummary,
} from "@/types/dogollab";

interface CommentsSidebarProps {
  open: boolean;
  comments: DocumentCommentRecord[];
  activeUser: UserSummary;
  canComment: boolean;
  canEdit: boolean;
  selectedQuote: string;
  activeCommentId: string | null;
  onClose: () => void;
  onClearQuote: () => void;
  onCreateComment: (body: string, quote: string) => Promise<void>;
  onReplyComment: (commentId: string, body: string) => Promise<void>;
  onUpdateStatus: (commentId: string, status: CommentStatus) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
  onDecideSuggestion: (
    comment: DocumentCommentRecord,
    decision: SuggestionResolution,
  ) => Promise<void>;
}

type FilterTab = "OPEN" | "RESOLVED" | "ALL";

export function CommentsSidebar({
  open,
  comments,
  activeUser,
  canComment,
  canEdit,
  selectedQuote,
  activeCommentId,
  onClose,
  onClearQuote,
  onCreateComment,
  onReplyComment,
  onUpdateStatus,
  onDeleteComment,
  onDecideSuggestion,
}: CommentsSidebarProps) {
  const [filter, setFilter] = useState<FilterTab>("OPEN");
  const [newBody, setNewBody] = useState("");
  const [submittingNew, setSubmittingNew] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!open) {
    return null;
  }

  const openCount = comments.filter((c) => c.status === "OPEN").length;
  const resolvedCount = comments.filter((c) => c.status === "RESOLVED").length;

  const visibleComments =
    filter === "ALL"
      ? comments
      : comments.filter((c) => c.status === filter);

  async function handleSubmitNew(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = newBody.trim();
    if (!trimmed) {
      return;
    }
    setSubmittingNew(true);
    try {
      await onCreateComment(trimmed, selectedQuote);
      setNewBody("");
    } finally {
      setSubmittingNew(false);
    }
  }

  async function handleSubmitReply(event: React.FormEvent, commentId: string) {
    event.preventDefault();
    const draft = (replyDrafts[commentId] ?? "").trim();
    if (!draft) {
      return;
    }
    setBusyId(`reply-${commentId}`);
    try {
      await onReplyComment(commentId, draft);
      setReplyDrafts((prev) => ({ ...prev, [commentId]: "" }));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <aside
      data-lenis-prevent
      aria-label="Comments and suggestions"
      className="no-print flex w-full shrink-0 flex-col rounded-2xl border border-[#E3E6F0] bg-white shadow-xs lg:sticky lg:top-20 lg:max-h-[calc(100vh-6.5rem)] lg:w-96"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#E3E6F0] px-4 py-3">
        <div className="flex items-center gap-2">
          <MessageSquarePlus className="h-4 w-4 text-[#625efd]" />
          <h2 className="text-sm font-semibold text-[#0E152B]">
            Comments &amp; Suggestions
          </h2>
          {openCount > 0 && (
            <span className="rounded-full bg-[#625efd]/12 px-2 py-0.5 text-[11px] font-semibold text-[#625efd]">
              {openCount}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close comments panel"
          className="rounded-lg p-1 text-[#5B6275] transition-colors hover:bg-neutral-100 hover:text-[#0E152B]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-1 border-b border-[#F3F4F6] bg-[#F7F8FC] px-3 py-2">
        {(
          [
            { id: "OPEN", label: `Open (${openCount})` },
            { id: "RESOLVED", label: `Resolved (${resolvedCount})` },
            { id: "ALL", label: `All (${comments.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
              filter === tab.id
                ? "bg-white text-[#625efd] shadow-2xs ring-1 ring-[#E3E6F0]"
                : "text-[#5B6275] hover:text-[#0E152B]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* New Comment Composer */}
      {canComment ? (
        <form
          onSubmit={(event) => void handleSubmitNew(event)}
          className="border-b border-[#E3E6F0] p-3.5"
        >
          {selectedQuote && (
            <div className="mb-2 flex items-start justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-xs text-amber-900">
              <div className="flex min-w-0 items-start gap-1.5">
                <Quote className="mt-0.5 h-3 w-3 shrink-0 text-amber-600" />
                <span className="line-clamp-2 italic">
                  &ldquo;{selectedQuote}&rdquo;
                </span>
              </div>
              <button
                type="button"
                onClick={onClearQuote}
                aria-label="Clear quoted text"
                className="rounded p-0.5 text-amber-700 hover:bg-amber-100"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}

          <textarea
            rows={2}
            value={newBody}
            onChange={(event) => setNewBody(event.target.value)}
            placeholder={
              selectedQuote
                ? "Add a comment on selected text..."
                : "Add a live comment for collaborators..."
            }
            className="w-full resize-none rounded-xl border border-[#E3E6F0] bg-[#F7F8FC] px-3 py-2 text-xs text-[#0E152B] placeholder:text-[#9CA3AF] focus:border-[#625efd] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#625efd]/20"
          />

          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-[11px] text-[#5B6275]">
              Posting as <strong>{activeUser.name}</strong>
            </span>
            <button
              type="submit"
              disabled={submittingNew || !newBody.trim()}
              className="inline-flex items-center gap-1 rounded-lg bg-[#625efd] px-3 py-1.5 text-xs font-medium text-white shadow-xs shadow-[#625efd]/20 transition-colors hover:bg-[#514ce8] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submittingNew ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Send className="h-3 w-3" />
              )}
              Comment
            </button>
          </div>
        </form>
      ) : (
        <div className="border-b border-[#E3E6F0] bg-[#F7F8FC] px-4 py-2.5 text-[11px] text-[#5B6275]">
          Read-only access — upgrade to Commenter or higher to post comments.
        </div>
      )}

      {/* Thread List */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
        {visibleComments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#E3E6F0] bg-[#F7F8FC] px-4 py-8 text-center">
            <p className="text-xs font-medium text-[#0E152B]">
              {filter === "OPEN"
                ? "No open comments or suggestions"
                : "No threads in this view"}
            </p>
            <p className="mt-1 text-[11px] text-[#5B6275]">
              Select text to anchor a comment, or switch to Suggesting mode to
              propose edits.
            </p>
          </div>
        ) : (
          visibleComments.map((comment) => {
            const isSuggestion = comment.kind === "SUGGESTION";
            const isActive = activeCommentId === comment.id;
            const authorColor = getCollaboratorColor(comment.author.id);
            const canResolve = canEdit || comment.authorId === activeUser.id;
            const busy =
              busyId === comment.id || busyId === `decide-${comment.id}`;

            return (
              <div
                key={comment.id}
                className={`rounded-xl border p-3.5 transition-all duration-150 ${
                  isActive
                    ? "border-[#625efd] bg-[#625efd]/[0.03] ring-2 ring-[#625efd]/15"
                    : comment.status === "RESOLVED"
                      ? "border-[#E3E6F0] bg-[#F7F8FC]/70 opacity-85"
                      : "border-[#E3E6F0] bg-white"
                }`}
              >
                {/* Thread Header */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      style={{
                        borderColor: authorColor,
                        color: authorColor,
                      }}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border bg-white text-[10px] font-bold"
                    >
                      {getInitials(comment.author.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#0E152B]">
                        {comment.author.name}
                      </p>
                      <p className="text-[10px] text-[#5B6275]">
                        {formatRelativeTime(comment.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {isSuggestion && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          comment.resolution === "ACCEPTED"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : comment.resolution === "REJECTED"
                              ? "border-rose-200 bg-rose-50 text-rose-700"
                              : "border-emerald-200 bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        <GitPullRequest className="h-2.5 w-2.5" />
                        {comment.resolution === "ACCEPTED"
                          ? "Accepted"
                          : comment.resolution === "REJECTED"
                            ? "Rejected"
                            : "Suggestion"}
                      </span>
                    )}

                    {canResolve && !isSuggestion && (
                      <button
                        type="button"
                        disabled={busy}
                        title={
                          comment.status === "OPEN"
                            ? "Resolve comment"
                            : "Reopen comment"
                        }
                        onClick={() => {
                          setBusyId(comment.id);
                          void onUpdateStatus(
                            comment.id,
                            comment.status === "OPEN" ? "RESOLVED" : "OPEN",
                          ).finally(() => setBusyId(null));
                        }}
                        className="rounded-md p-1 text-[#5B6275] hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-50"
                      >
                        {comment.status === "OPEN" ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <RotateCcw className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}

                    {canResolve && (
                      <button
                        type="button"
                        disabled={busy}
                        title="Delete thread"
                        onClick={() => {
                          setBusyId(comment.id);
                          void onDeleteComment(comment.id).finally(() =>
                            setBusyId(null),
                          );
                        }}
                        className="rounded-md p-1 text-[#9CA3AF] hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Anchored Quote OR Suggestion Diff Preview */}
                {isSuggestion ? (
                  <div className="mt-2.5 space-y-1.5 rounded-lg border border-[#E3E6F0] bg-[#F7F8FC] p-2.5 text-xs">
                    {comment.deletedText && (
                      <p className="text-rose-700">
                        <span className="mr-1.5 font-mono text-[10px] font-bold">
                          -
                        </span>
                        <span className="line-through decoration-rose-500">
                          {comment.deletedText}
                        </span>
                      </p>
                    )}
                    {comment.insertedText && (
                      <p className="text-emerald-800">
                        <span className="mr-1.5 font-mono text-[10px] font-bold">
                          +
                        </span>
                        <span className="underline decoration-emerald-500 underline-offset-2">
                          {comment.insertedText}
                        </span>
                      </p>
                    )}
                    {!comment.deletedText && !comment.insertedText && (
                      <p className="text-[#5B6275]">{comment.body}</p>
                    )}
                  </div>
                ) : (
                  <>
                    {comment.quote && (
                      <p className="mt-2 border-l-2 border-amber-400 pl-2 text-[11px] italic text-[#5B6275]">
                        &ldquo;{comment.quote}&rdquo;
                      </p>
                    )}
                    <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-[#0E152B]">
                      {comment.body}
                    </p>
                  </>
                )}

                {/* Suggestion Accept / Reject Actions */}
                {isSuggestion && comment.status === "OPEN" && canEdit && (
                  <div className="mt-2.5 flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setBusyId(`decide-${comment.id}`);
                        void onDecideSuggestion(comment, "ACCEPTED").finally(
                          () => setBusyId(null),
                        );
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <Check className="h-3 w-3" />
                      Accept
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setBusyId(`decide-${comment.id}`);
                        void onDecideSuggestion(comment, "REJECTED").finally(
                          () => setBusyId(null),
                        );
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50"
                    >
                      <X className="h-3 w-3" />
                      Reject
                    </button>
                  </div>
                )}

                {/* Replies */}
                {comment.replies.length > 0 && (
                  <div className="mt-3 space-y-2 border-t border-[#F3F4F6] pt-2.5">
                    {comment.replies.map((reply) => (
                      <div key={reply.id} className="flex items-start gap-2">
                        <CornerDownRight className="mt-0.5 h-3 w-3 shrink-0 text-[#9CA3AF]" />
                        <div className="min-w-0 flex-1 rounded-lg bg-[#F7F8FC] px-2.5 py-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-[#0E152B]">
                              {reply.author.name}
                            </span>
                            <span className="text-[10px] text-[#5B6275]">
                              {formatRelativeTime(reply.createdAt)}
                            </span>
                          </div>
                          <p className="mt-0.5 whitespace-pre-wrap text-[11px] leading-relaxed text-[#374151]">
                            {reply.body}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Inline Reply Input */}
                {canComment && (
                  <form
                    onSubmit={(event) => void handleSubmitReply(event, comment.id)}
                    className="mt-2.5 flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      value={replyDrafts[comment.id] ?? ""}
                      onChange={(event) =>
                        setReplyDrafts((prev) => ({
                          ...prev,
                          [comment.id]: event.target.value,
                        }))
                      }
                      placeholder="Reply..."
                      className="min-w-0 flex-1 rounded-lg border border-[#E3E6F0] bg-[#F7F8FC] px-2.5 py-1 text-[11px] text-[#0E152B] placeholder:text-[#9CA3AF] focus:border-[#625efd] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={
                        busyId === `reply-${comment.id}` ||
                        !(replyDrafts[comment.id] ?? "").trim()
                      }
                      aria-label="Send reply"
                      className="rounded-lg bg-[#625efd]/10 p-1.5 text-[#625efd] hover:bg-[#625efd]/20 disabled:opacity-40"
                    >
                      <Send className="h-3 w-3" />
                    </button>
                  </form>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
