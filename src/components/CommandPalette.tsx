"use client";

import {
  ArrowRight,
  Command,
  FileText,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { trackEngagementEvent } from "@/lib/analytics-client";
import { formatRelativeTime } from "@/lib/format";
import { formatRoleLabel } from "@/lib/permissions";
import type { DocumentSummaryRecord, SharedDocumentRecord } from "@/types/dogollab";

export interface CommandPaletteAction {
  id: string;
  label: string;
  description?: string;
  shortcut?: string;
  group?: string;
  onSelect: () => void | Promise<void>;
}

interface CommandPaletteProps {
  actions: CommandPaletteAction[];
  docs?: Array<{
    id: string;
    title: string;
    updatedAt: string;
    roleLabel: string;
  }>;
  triggerLabel?: string;
  className?: string;
}

export function CommandPalette({
  actions,
  docs: providedDocs,
  triggerLabel = "Commands",
  className = "",
}: CommandPaletteProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [fetchedDocs, setFetchedDocs] = useState<
    Array<{ id: string; title: string; updatedAt: string; roleLabel: string }>
  >([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const openPalette = useCallback(() => {
    setOpen(true);
    setQuery("");
    setActiveIndex(0);
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((prev) => {
          const next = !prev;
          if (next) {
            setQuery("");
            setActiveIndex(0);
          }
          return next;
        });
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    if (!open) {
      return;
    }

    const focusTimer = setTimeout(() => {
      inputRef.current?.focus();
    }, 10);

    if (providedDocs) {
      return () => clearTimeout(focusTimer);
    }

    let cancelled = false;
    async function loadDocs() {
      setLoadingDocs(true);
      try {
        const res = await fetch("/api/documents?limit=25");
        if (!res.ok) {
          return;
        }
        const data = (await res.json()) as {
          owned?: DocumentSummaryRecord[];
          shared?: SharedDocumentRecord[];
        };
        if (cancelled) {
          return;
        }
        const merged = [
          ...(data.owned ?? []).map((d) => ({
            id: d.id,
            title: d.title,
            updatedAt: d.updatedAt,
            roleLabel: "Owner",
          })),
          ...(data.shared ?? []).map((d) => ({
            id: d.id,
            title: d.title,
            updatedAt: d.updatedAt,
            roleLabel: formatRoleLabel(d.role),
          })),
        ];
        setFetchedDocs(merged);
      } finally {
        if (!cancelled) {
          setLoadingDocs(false);
        }
      }
    }

    void loadDocs();
    return () => {
      cancelled = true;
      clearTimeout(focusTimer);
    };
  }, [open, providedDocs]);

  const availableDocs = providedDocs ?? fetchedDocs;

  type PaletteEntry =
    | {
        key: string;
        kind: "action";
        action: CommandPaletteAction;
      }
    | {
        key: string;
        kind: "doc";
        doc: { id: string; title: string; updatedAt: string; roleLabel: string };
      };

  const entries = useMemo<PaletteEntry[]>(() => {
    const q = query.trim().toLowerCase();
    const filteredActions = actions
      .filter(
        (action) =>
          !q ||
          action.label.toLowerCase().includes(q) ||
          (action.description?.toLowerCase().includes(q) ?? false) ||
          (action.group?.toLowerCase().includes(q) ?? false),
      )
      .map((action) => ({
        key: `action:${action.id}`,
        kind: "action" as const,
        action,
      }));

    const filteredDocs = availableDocs
      .filter((doc) => !q || doc.title.toLowerCase().includes(q))
      .slice(0, 12)
      .map((doc) => ({
        key: `doc:${doc.id}`,
        kind: "doc" as const,
        doc,
      }));

    return [...filteredActions, ...filteredDocs];
  }, [actions, availableDocs, query]);

  const safeActiveIndex =
    entries.length === 0 ? 0 : Math.min(activeIndex, entries.length - 1);

  const runEntry = useCallback(
    (entry: PaletteEntry) => {
      setOpen(false);
      if (entry.kind === "action") {
        trackEngagementEvent({
          event: "command_palette_used",
          feature: "commandMenu",
          metadata: { action: entry.action.id },
        });
        void entry.action.onSelect();
      } else {
        trackEngagementEvent({
          event: "command_palette_used",
          feature: "commandMenu",
          documentId: entry.doc.id,
          metadata: { action: "open_document" },
        });
        router.push(`/docs/${entry.doc.id}`);
      }
    },
    [router],
  );

  function handleInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (entries.length > 0) {
        setActiveIndex((prev) => (prev + 1) % entries.length);
      }
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (entries.length > 0) {
        setActiveIndex((prev) => (prev - 1 + entries.length) % entries.length);
      }
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const target = entries[safeActiveIndex];
      if (target) {
        runEntry(target);
      }
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={openPalette}
        title="Open quick command palette (Ctrl/Cmd + K)"
        className={`inline-flex items-center gap-1.5 rounded-lg border border-[#E3E6F0] bg-white px-2.5 py-1.5 text-[13px] font-medium text-[#5B6275] transition-colors duration-150 hover:border-[#625efd]/40 hover:text-[#0E152B] ${className}`}
      >
        <Command className="h-3.5 w-3.5 text-[#625efd]" aria-hidden="true" />
        <span className="hidden md:inline">{triggerLabel}</span>
        <kbd className="hidden rounded border border-[#E3E6F0] bg-[#F7F8FC] px-1.5 py-0.5 font-mono text-[10px] text-[#5B6275] sm:inline">
          ⌘K
        </kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-[#0E152B]/30 px-4 pt-16 backdrop-blur-[2px] sm:pt-24"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
        >
          <div
            data-lenis-prevent
            onClick={(event) => event.stopPropagation()}
            className="animate-modal-in w-full max-w-xl overflow-hidden rounded-2xl border border-[#E3E6F0] bg-white shadow-2xl"
          >
            <div className="flex items-center gap-2.5 border-b border-[#E3E6F0] px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-[#5B6275]" aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={handleInputKeyDown}
                placeholder="Search documents or type a command..."
                aria-label="Search documents or commands"
                className="w-full bg-transparent text-sm text-[#0E152B] placeholder-[#9CA3AF] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close command palette"
                className="rounded-md p-1 text-[#5B6275] transition-colors hover:bg-neutral-100 hover:text-[#0E152B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div
              role="listbox"
              aria-label="Command palette results"
              className="max-h-80 overflow-y-auto p-2"
            >
              {loadingDocs && entries.length === 0 ? (
                <p className="px-3 py-6 text-center text-xs text-[#5B6275]">
                  Loading workspace items...
                </p>
              ) : entries.length === 0 ? (
                <p className="px-3 py-6 text-center text-xs text-[#5B6275]">
                  No matching commands or documents.
                </p>
              ) : (
                entries.map((entry, idx) => {
                  const selected = idx === safeActiveIndex;
                  if (entry.kind === "action") {
                    return (
                      <button
                        key={entry.key}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => runEntry(entry)}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors ${
                          selected
                            ? "bg-[#625efd]/10 text-[#0E152B]"
                            : "text-[#0E152B] hover:bg-[#F7F8FC]"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#625efd]/10 text-[#625efd]">
                            <Sparkles className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold">
                              {entry.action.label}
                            </p>
                            {entry.action.description && (
                              <p className="truncate text-[11px] text-[#5B6275]">
                                {entry.action.description}
                              </p>
                            )}
                          </div>
                        </div>
                        {entry.action.shortcut ? (
                          <kbd className="shrink-0 rounded border border-[#E3E6F0] bg-[#F7F8FC] px-1.5 py-0.5 font-mono text-[10px] text-[#5B6275]">
                            {entry.action.shortcut}
                          </kbd>
                        ) : (
                          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#5B6275]" />
                        )}
                      </button>
                    );
                  }

                  return (
                    <button
                      key={entry.key}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => runEntry(entry)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors ${
                        selected
                          ? "bg-[#625efd]/10 text-[#0E152B]"
                          : "text-[#0E152B] hover:bg-[#F7F8FC]"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F7F8FC] text-[#5B6275]">
                          <FileText className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium">
                            {entry.doc.title || "Untitled Document"}
                          </p>
                          <p className="text-[11px] text-[#5B6275]">
                            {entry.doc.roleLabel} · Updated{" "}
                            {formatRelativeTime(entry.doc.updatedAt)}
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#5B6275]" />
                    </button>
                  );
                })
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[#E3E6F0] bg-[#F7F8FC] px-4 py-2 text-[11px] text-[#5B6275]">
              <span>Use ↑ ↓ to navigate · Enter to select</span>
              <span>Esc to close</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
