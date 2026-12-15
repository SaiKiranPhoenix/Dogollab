"use client";

import {
  Bell,
  CheckCheck,
  GitPullRequest,
  MessageSquare,
  Share2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { ActivityFeedItem } from "@/lib/activity-feed";
import { trackEngagementEvent } from "@/lib/analytics-client";
import { formatRelativeTime } from "@/lib/format";

export function ActivityInboxButton() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [markingSeen, setMarkingSeen] = useState(false);
  const [items, setItems] = useState<ActivityFeedItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadInbox = useCallback(async () => {
    try {
      const response = await fetch("/api/activity", { cache: "no-store" });
      if (!response.ok) {
        return;
      }
      const data = (await response.json()) as {
        items?: ActivityFeedItem[];
        unreadCount?: number;
      };
      setItems(data.items ?? []);
      setUnreadCount(data.unreadCount ?? 0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInbox();
  }, [loadInbox]);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  function handleToggleOpen() {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        void loadInbox();
        trackEngagementEvent({
          event: "activity_inbox_opened",
          feature: "activityInbox",
          metadata: { unreadCount },
        });
      }
      return next;
    });
  }

  async function handleMarkAllSeen() {
    setMarkingSeen(true);
    try {
      const response = await fetch("/api/activity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_seen" }),
      });
      if (response.ok) {
        setItems((prev) => prev.map((item) => ({ ...item, unread: false })));
        setUnreadCount(0);
      }
    } finally {
      setMarkingSeen(false);
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={handleToggleOpen}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={
          unreadCount > 0
            ? `Activity inbox (${unreadCount} unread updates)`
            : "Activity inbox"
        }
        title="Catch-up activity inbox"
        className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E3E6F0] bg-white text-[#5B6275] transition-colors duration-150 hover:border-[#625efd]/40 hover:text-[#0E152B]"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 inline-flex min-w-[16px] items-center justify-center rounded-full bg-[#625efd] px-1 py-0.2 text-[10px] font-semibold leading-none text-white ring-2 ring-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            aria-hidden="true"
            onClick={() => setOpen(false)}
          />
          <div
            role="dialog"
            aria-label="Catch-up activity inbox"
            data-lenis-prevent
            className="animate-modal-in fixed right-4 top-14 z-50 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-[#E3E6F0] bg-white shadow-xl sm:absolute sm:right-0 sm:top-10"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#E3E6F0] px-4 py-3">
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[#0E152B]">
                  Catch-Up Inbox
                </h3>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-[#625efd]/10 px-2 py-0.5 text-[10px] font-semibold text-[#625efd]">
                    {unreadCount} new
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    disabled={markingSeen}
                    onClick={() => void handleMarkAllSeen()}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[#625efd] transition-colors hover:bg-[#625efd]/8 disabled:opacity-50"
                  >
                    <CheckCheck className="h-3 w-3" />
                    Mark caught up
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close activity inbox"
                  className="rounded-md p-1 text-[#5B6275] transition-colors hover:bg-neutral-100 hover:text-[#0E152B]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="max-h-96 divide-y divide-[#E3E6F0]/70 overflow-y-auto">
              {loading ? (
                <div className="space-y-3 p-4">
                  <div className="h-10 animate-pulse rounded-lg bg-neutral-100" />
                  <div className="h-10 animate-pulse rounded-lg bg-neutral-100" />
                </div>
              ) : items.length === 0 ? (
                <div className="px-5 py-8 text-center">
                  <CheckCheck className="mx-auto h-7 w-7 text-emerald-500" />
                  <p className="mt-2 text-xs font-medium text-[#0E152B]">
                    You&apos;re all caught up
                  </p>
                  <p className="mt-1 text-[11px] text-[#5B6275]">
                    New teammate comments, suggestions, and shared docs will show
                    up right here.
                  </p>
                </div>
              ) : (
                items.map((item) => {
                  const Icon =
                    item.kind === "suggestion"
                      ? GitPullRequest
                      : item.kind === "share"
                        ? Share2
                        : MessageSquare;

                  return (
                    <Link
                      key={item.id}
                      href={`/docs/${item.documentId}`}
                      onClick={() => setOpen(false)}
                      className={`flex items-start gap-3 px-4 py-3 transition-colors hover:bg-[#F7F8FC] ${
                        item.unread ? "bg-[#625efd]/[0.03]" : "bg-white"
                      }`}
                    >
                      <span
                        className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                          item.kind === "suggestion"
                            ? "bg-emerald-50 text-emerald-600"
                            : item.kind === "share"
                              ? "bg-[#625efd]/10 text-[#625efd]"
                              : "bg-amber-50 text-amber-600"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-xs font-semibold text-[#0E152B]">
                            {item.actorName}
                          </p>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {item.unread && (
                              <span
                                className="h-1.5 w-1.5 rounded-full bg-[#625efd]"
                                aria-label="Unread"
                              />
                            )}
                            <span className="text-[10px] text-[#5B6275]">
                              {formatRelativeTime(item.createdAt)}
                            </span>
                          </div>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-xs text-[#5B6275]">
                          {item.summary}
                        </p>
                        <p className="mt-1 truncate text-[11px] font-medium text-[#0E152B]">
                          {item.documentTitle}
                        </p>
                      </div>
                    </Link>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
