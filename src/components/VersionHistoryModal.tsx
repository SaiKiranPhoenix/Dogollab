"use client";

import {
  BookmarkPlus,
  Clock,
  FileDown,
  History,
  Loader2,
  RotateCcw,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  htmlToMarkdown,
  sanitizeDownloadFilename,
  triggerFileDownload,
} from "@/lib/export";
import { formatRelativeTime, getInitials } from "@/lib/format";
import { sanitizeDocumentHtml } from "@/lib/sanitize";
import type { DocumentVersionRecord } from "@/types/dogollab";
import { useToast } from "./ToastProvider";

interface VersionHistoryModalProps {
  open: boolean;
  documentId: string;
  canEdit: boolean;
  currentTitle: string;
  getCurrentHtml: () => string;
  onClose: () => void;
  onRestored: () => Promise<void>;
}

export function VersionHistoryModal({
  open,
  documentId,
  canEdit,
  currentTitle,
  getCurrentHtml,
  onClose,
  onRestored,
}: VersionHistoryModalProps) {
  const toast = useToast();

  const [versions, setVersions] = useState<DocumentVersionRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [labelInput, setLabelInput] = useState("");

  const fetchVersions = useCallback(async () => {
    try {
      const response = await fetch(`/api/documents/${documentId}/versions`, {
        cache: "no-store",
      });
      if (!response.ok) {
        return;
      }
      const data = (await response.json()) as {
        versions: DocumentVersionRecord[];
      };
      setVersions(data.versions);
      setSelectedId((prev) =>
        prev && data.versions.some((v) => v.id === prev)
          ? prev
          : (data.versions[0]?.id ?? null),
      );
    } finally {
      setLoading(false);
    }
  }, [documentId]);

  useEffect(() => {
    if (!open) {
      return;
    }
    let active = true;
    fetch(`/api/documents/${documentId}/versions`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { versions: DocumentVersionRecord[] } | null) => {
        if (!active || !data) {
          return;
        }
        setVersions(data.versions);
        setSelectedId((prev) =>
          prev && data.versions.some((v) => v.id === prev)
            ? prev
            : (data.versions[0]?.id ?? null),
        );
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [open, documentId]);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !saving && !restoring) {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, saving, restoring, onClose]);

  if (!open) {
    return null;
  }

  const selectedVersion =
    versions.find((v) => v.id === selectedId) ?? versions[0] ?? null;

  async function handleSaveSnapshot(event: React.FormEvent) {
    event.preventDefault();
    if (!canEdit) {
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(`/api/documents/${documentId}/versions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: labelInput.trim() || undefined,
          title: currentTitle.trim() || "Untitled Document",
          content: getCurrentHtml(),
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        version?: DocumentVersionRecord;
        error?: string;
      };

      if (!response.ok || !payload.version) {
        toast.error(payload.error ?? "Failed to save version snapshot.");
        return;
      }

      setLabelInput("");
      setSelectedId(payload.version.id);
      await fetchVersions();
      toast.success(`Saved version v${payload.version.versionNumber}`);
    } catch {
      toast.error("Network error while saving snapshot.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRestoreVersion(version: DocumentVersionRecord) {
    if (!canEdit) {
      return;
    }
    setRestoring(true);
    try {
      const response = await fetch(
        `/api/documents/${documentId}/versions/${version.id}/restore`,
        { method: "POST" },
      );
      const payload = (await response.json().catch(() => ({}))) as {
        restoredVersionNumber?: number;
        error?: string;
      };
      if (!response.ok) {
        toast.error(payload.error ?? "Failed to restore version.");
        return;
      }

      await onRestored();
      await fetchVersions();
      toast.success(`Restored version v${version.versionNumber}`);
      onClose();
    } catch {
      toast.error("Network error while restoring version.");
    } finally {
      setRestoring(false);
    }
  }

  function handleDownloadSnapshotMarkdown(version: DocumentVersionRecord) {
    const md = htmlToMarkdown(version.title, version.content);
    const filename = sanitizeDownloadFilename(
      `${version.title}-v${version.versionNumber}`,
      "md",
    );
    triggerFileDownload(filename, md, "text/markdown;charset=utf-8");
    toast.success(`Exported v${version.versionNumber} as Markdown`);
  }

  return (
    <div
      data-lenis-prevent
      className="no-print animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="version-history-title"
    >
      <div className="animate-modal-in flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#E3E6F0] bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E3E6F0] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#625efd]/10 text-[#625efd]">
              <History className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="version-history-title"
                className="text-base font-semibold text-[#0E152B]"
              >
                Version History
              </h2>
              <p className="text-xs text-[#5B6275]">
                Save named milestones, preview earlier drafts, and restore
                non-destructively.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close version history"
            className="rounded-lg p-1.5 text-[#5B6275] transition-colors hover:bg-neutral-100 hover:text-[#0E152B]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-12">
          {/* Left Timeline */}
          <div className="flex flex-col border-b border-[#E3E6F0] bg-[#F7F8FC] md:col-span-5 md:border-r md:border-b-0">
            {canEdit && (
              <form
                onSubmit={(event) => void handleSaveSnapshot(event)}
                className="border-b border-[#E3E6F0] bg-white p-4"
              >
                <label
                  htmlFor="version-label-input"
                  className="block text-[11px] font-semibold tracking-wide text-[#5B6275] uppercase"
                >
                  Create snapshot
                </label>
                <div className="mt-2 flex gap-2">
                  <input
                    id="version-label-input"
                    type="text"
                    maxLength={100}
                    value={labelInput}
                    onChange={(event) => setLabelInput(event.target.value)}
                    placeholder="Milestone name (optional)..."
                    disabled={saving}
                    className="min-w-0 flex-1 rounded-lg border border-[#E3E6F0] bg-[#F7F8FC] px-2.5 py-1.5 text-xs text-[#0E152B] placeholder:text-[#9CA3AF] focus:border-[#625efd] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#625efd] px-3 py-1.5 text-xs font-medium text-white shadow-xs shadow-[#625efd]/25 transition-colors hover:bg-[#514ce8] disabled:opacity-50"
                  >
                    {saving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <BookmarkPlus className="h-3.5 w-3.5" />
                    )}
                    Save
                  </button>
                </div>
              </form>
            )}

            <div className="flex-1 overflow-y-auto p-3">
              {loading ? (
                <div className="space-y-2.5 p-2">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="h-16 animate-pulse rounded-xl border border-[#E3E6F0] bg-white"
                    />
                  ))}
                </div>
              ) : versions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#E3E6F0] bg-white p-6 text-center">
                  <Clock className="mx-auto h-6 w-6 text-[#9CA3AF]" />
                  <p className="mt-2 text-xs font-medium text-[#0E152B]">
                    No saved versions yet
                  </p>
                  <p className="mt-1 text-[11px] text-[#5B6275]">
                    Save a snapshot above to capture your current progress.
                  </p>
                </div>
              ) : (
                <ul className="space-y-2">
                  {versions.map((ver) => {
                    const selected = selectedVersion?.id === ver.id;
                    return (
                      <li key={ver.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedId(ver.id)}
                          className={`w-full rounded-xl border p-3 text-left transition-all duration-150 ${
                            selected
                              ? "border-[#625efd] bg-white shadow-xs ring-2 ring-[#625efd]/15"
                              : "border-[#E3E6F0] bg-white/80 hover:border-[#625efd]/40 hover:bg-white"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <span className="rounded-md bg-[#625efd]/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#625efd]">
                                v{ver.versionNumber}
                              </span>
                              <span className="truncate text-xs font-semibold text-[#0E152B]">
                                {ver.label || ver.title}
                              </span>
                            </div>
                            <span className="shrink-0 text-[10px] text-[#5B6275]">
                              {formatRelativeTime(ver.createdAt)}
                            </span>
                          </div>
                          <div className="mt-2 flex items-center justify-between text-[11px] text-[#5B6275]">
                            <span className="inline-flex items-center gap-1.5 truncate">
                              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#F7F8FC] text-[8px] font-bold text-[#0E152B] ring-1 ring-[#E3E6F0]">
                                {getInitials(ver.createdBy.name)}
                              </span>
                              {ver.createdBy.name}
                            </span>
                            <span>{ver.wordCount} words</span>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* Right Preview Pane */}
          <div className="flex min-h-0 flex-col bg-white md:col-span-7">
            {selectedVersion ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3E6F0] px-6 py-3.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-[#625efd]/10 px-2 py-0.5 font-mono text-[11px] font-bold text-[#625efd]">
                        v{selectedVersion.versionNumber}
                      </span>
                      <h3 className="truncate text-sm font-semibold text-[#0E152B]">
                        {selectedVersion.title}
                      </h3>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#5B6275]">
                      Saved by {selectedVersion.createdBy.name} ·{" "}
                      {new Date(selectedVersion.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleDownloadSnapshotMarkdown(selectedVersion)
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E3E6F0] bg-[#F7F8FC] px-3 py-1.5 text-xs font-medium text-[#0E152B] transition-colors hover:border-[#625efd]/40 hover:text-[#625efd]"
                    >
                      <FileDown className="h-3.5 w-3.5" />
                      Export .md
                    </button>

                    {canEdit && (
                      <button
                        type="button"
                        disabled={restoring}
                        onClick={() => void handleRestoreVersion(selectedVersion)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#625efd] px-3 py-1.5 text-xs font-medium text-white shadow-xs shadow-[#625efd]/25 transition-colors hover:bg-[#514ce8] disabled:opacity-50"
                      >
                        {restoring ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RotateCcw className="h-3.5 w-3.5" />
                        )}
                        Restore version
                      </button>
                    )}
                  </div>
                </div>

                <div className="dogollab-editor flex-1 overflow-y-auto px-6 py-6">
                  <div
                    className="ProseMirror"
                    dangerouslySetInnerHTML={{
                      __html: sanitizeDocumentHtml(selectedVersion.content),
                    }}
                  />
                </div>
              </>
            ) : (
              <div className="flex flex-1 items-center justify-center p-10 text-center text-xs text-[#5B6275]">
                Select a version on the left to inspect its contents or restore.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
