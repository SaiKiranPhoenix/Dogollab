"use client";

import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  Loader2,
  RefreshCw,
  Share2,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { countTextStats, getInitials, htmlToPlainText } from "@/lib/format";
import type {
  DocumentAccessLevel,
  DocumentRecord,
  UserSummary,
} from "@/types/dogollab";
import { NavbarAuth } from "./NavbarAuth";
import { ShareModal } from "./ShareModal";
import { TiptapEditor } from "./TiptapEditor";
import { useToast } from "./ToastProvider";

type SaveStatus = "idle" | "saving" | "saved" | "error";

interface DocumentEditorClientProps {
  documentId: string;
  initialUsers: UserSummary[];
  activeUser: UserSummary;
  initialDocument: DocumentRecord | null;
  initialAccessLevel: DocumentAccessLevel;
  initialError: { status: number; message: string } | null;
}

export function DocumentEditorClient({
  documentId,
  initialUsers,
  activeUser,
  initialDocument,
  initialAccessLevel,
  initialError,
}: DocumentEditorClientProps) {
  const toast = useToast();

  const [users, setUsers] = useState<UserSummary[]>(initialUsers);
  const [doc, setDoc] = useState<DocumentRecord | null>(initialDocument);
  const [accessLevel, setAccessLevel] =
    useState<DocumentAccessLevel>(initialAccessLevel);
  const [title, setTitle] = useState(initialDocument?.title ?? "");
  const [content, setContent] = useState(
    initialDocument?.content || "<p></p>",
  );
  const [stats, setStats] = useState(() =>
    countTextStats(htmlToPlainText(initialDocument?.content ?? "")),
  );
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<{
    status: number;
    message: string;
  } | null>(initialError);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>(
    initialDocument ? "saved" : "idle",
  );
  const [versionConflict, setVersionConflict] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestTitleRef = useRef(title);
  const latestContentRef = useRef(content);
  const versionRef = useRef(initialDocument?.version ?? 1);
  const canEditRef = useRef(false);

  useEffect(() => {
    latestTitleRef.current = title;
  }, [title]);

  useEffect(() => {
    latestContentRef.current = content;
  }, [content]);

  const canEdit = accessLevel === "OWNER" || accessLevel === "EDITOR";
  useEffect(() => {
    canEditRef.current = canEdit;
  }, [canEdit]);

  const clearPendingAutosave = useCallback(() => {
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearPendingAutosave();
    };
  }, [clearPendingAutosave]);

  const collaborators = useMemo(() => {
    if (!doc) {
      return [];
    }
    return [doc.owner, ...doc.shares.map((s) => s.user)];
  }, [doc]);

  const reloadDocumentAndUsers = useCallback(async () => {
    clearPendingAutosave();
    setLoading(true);
    try {
      const [usersRes, docRes] = await Promise.all([
        fetch("/api/users", { cache: "no-store" }),
        fetch(`/api/documents/${documentId}`, { cache: "no-store" }),
      ]);

      if (usersRes.ok) {
        const usersData = (await usersRes.json()) as { users: UserSummary[] };
        setUsers(usersData.users);
      }

      if (!docRes.ok) {
        const payload = (await docRes.json().catch(() => ({}))) as {
          error?: string;
        };
        setDoc(null);
        setAccessLevel("NONE");
        setLoadError({
          status: docRes.status,
          message: payload.error ?? "Failed to reload document.",
        });
        return;
      }

      const data = (await docRes.json()) as {
        document: DocumentRecord;
        accessLevel: DocumentAccessLevel;
      };

      setDoc(data.document);
      setAccessLevel(data.accessLevel);
      setTitle(data.document.title);
      setContent(data.document.content || "<p></p>");
      setStats(countTextStats(htmlToPlainText(data.document.content || "")));
      latestTitleRef.current = data.document.title;
      latestContentRef.current = data.document.content || "<p></p>";
      versionRef.current = data.document.version;
      setVersionConflict(false);
      setSaveStatus("saved");
    } finally {
      setLoading(false);
    }
  }, [clearPendingAutosave, documentId]);

  const persistChanges = useCallback(
    async (nextTitle: string, nextContent: string) => {
      if (!canEditRef.current) {
        return;
      }
      setSaveStatus("saving");
      try {
        const trimmedTitle = nextTitle.trim() || "Untitled Document";
        const response = await fetch(`/api/documents/${documentId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: trimmedTitle,
            content: nextContent,
            expectedVersion: versionRef.current,
          }),
        });

        if (response.status === 409) {
          setSaveStatus("error");
          setVersionConflict(true);
          return;
        }

        if (!response.ok) {
          setSaveStatus("error");
          toast.error("Failed to save document changes.");
          return;
        }

        const payload = (await response.json()) as {
          document: DocumentRecord;
        };
        versionRef.current = payload.document.version;
        setDoc(payload.document);
        setVersionConflict(false);
        setSaveStatus("saved");
      } catch {
        setSaveStatus("error");
        toast.error("Network error while saving changes.");
      }
    },
    [documentId, toast],
  );

  const scheduleAutosave = useCallback(
    (nextTitle: string, nextContent: string) => {
      if (!canEditRef.current) {
        return;
      }
      clearPendingAutosave();
      setSaveStatus("saving");
      autosaveTimerRef.current = setTimeout(() => {
        void persistChanges(nextTitle, nextContent);
      }, 800);
    },
    [clearPendingAutosave, persistChanges],
  );

  function handleTitleChange(nextTitle: string) {
    setTitle(nextTitle);
    latestTitleRef.current = nextTitle;
    scheduleAutosave(nextTitle, latestContentRef.current);
  }

  function handleContentChange(nextContent: string) {
    setContent(nextContent);
    latestContentRef.current = nextContent;
    scheduleAutosave(latestTitleRef.current, nextContent);
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F8FC] text-[#0E152B]">
      <header className="sticky top-0 z-30 border-b border-[#E5E7EB] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <Link
              href="/dashboard"
              aria-label="Back to documents"
              title="Back to documents"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#6B7280] transition-colors duration-150 hover:bg-neutral-50 hover:text-[#111827]"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>

            <Image
              src="/dogollab-logo.svg"
              alt="Dogollab logo"
              width={28}
              height={28}
              className="hidden h-7 w-7 shrink-0 rounded-md border border-[#E5E7EB] bg-white p-0.5 object-contain sm:block"
            />

            {doc ? (
              <div className="flex min-w-0 flex-1 items-center gap-2">
                {canEdit ? (
                  <input
                    type="text"
                    aria-label="Document title"
                    value={title}
                    onChange={(event) => handleTitleChange(event.target.value)}
                    placeholder="Untitled Document"
                    className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1 text-[15px] font-semibold text-[#111827] transition-colors duration-150 hover:border-[#E5E7EB] focus:border-[#625efd] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#625efd]/20"
                  />
                ) : (
                  <h1 className="truncate px-2 py-1 text-[15px] font-semibold text-[#111827]">
                    {title}
                  </h1>
                )}

                {accessLevel === "VIEWER" && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                    <Eye className="h-3 w-3" />
                    View only
                  </span>
                )}
              </div>
            ) : (
              <span className="text-sm font-semibold text-[#111827]">
                Dogollab Document
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {doc && canEdit && (
              <div
                aria-live="polite"
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                  saveStatus === "saving"
                    ? "border-[#E5E7EB] bg-[#FAFAFA] text-[#6B7280]"
                    : saveStatus === "saved"
                      ? "border-emerald-200/80 bg-emerald-50/70 text-emerald-700"
                      : saveStatus === "error"
                        ? "border-red-200 bg-red-50 text-red-700"
                        : "border-transparent text-transparent"
                }`}
              >
                {saveStatus === "saving" && (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Saving...
                  </>
                )}
                {saveStatus === "saved" && (
                  <>
                    <CheckCircle2 className="h-3 w-3" />
                    Saved
                  </>
                )}
                {saveStatus === "error" && (
                  <>
                    <AlertCircle className="h-3 w-3" />
                    {versionConflict ? "Out of date" : "Error"}
                  </>
                )}
              </div>
            )}

            {doc && collaborators.length > 0 && (
              <div
                className="hidden items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#FAFAFA] px-2 py-1 md:flex"
                title={collaborators
                  .map((u) => `${u.name} (${u.email})`)
                  .join(", ")}
              >
                <div className="flex -space-x-1.5">
                  {collaborators.slice(0, 3).map((person) => (
                    <span
                      key={person.id}
                      className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-white bg-[#625efd]/12 text-[9px] font-semibold text-[#625efd]"
                    >
                      {getInitials(person.name)}
                    </span>
                  ))}
                </div>
                <span className="pr-0.5 text-[11px] font-medium text-[#6B7280]">
                  {collaborators.length}
                </span>
              </div>
            )}

            {doc && accessLevel === "OWNER" && (
              <button
                type="button"
                onClick={() => setShareOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#625efd] px-3 py-1.5 text-[13px] font-medium text-white shadow-xs shadow-[#625efd]/25 transition-colors duration-150 hover:bg-[#514ce8]"
              >
                <Share2 className="h-3.5 w-3.5" />
                Share
              </button>
            )}

            <NavbarAuth activeUser={activeUser} />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        {versionConflict && (
          <div
            role="alert"
            className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                This document was modified elsewhere. Reload to get the latest
                version before continuing.
              </span>
            </div>
            <button
              type="button"
              onClick={() => void reloadDocumentAndUsers()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-medium text-white transition-colors duration-150 hover:bg-amber-800"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reload latest
            </button>
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-10">
            <div className="h-6 w-56 animate-pulse rounded bg-neutral-100" />
            <div className="mt-6 h-4 w-full animate-pulse rounded bg-neutral-100" />
            <div className="mt-3 h-4 w-4/5 animate-pulse rounded bg-neutral-100" />
            <div className="mt-3 h-4 w-2/3 animate-pulse rounded bg-neutral-100" />
          </div>
        ) : loadError ? (
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-10 text-center">
            <AlertCircle className="mx-auto h-9 w-9 text-amber-500" />
            <h2 className="mt-3 text-base font-semibold text-[#111827]">
              {loadError.status === 403
                ? "Access Restricted"
                : "Document Unavailable"}
            </h2>
            <p className="mt-1 text-sm text-[#6B7280]">{loadError.message}</p>
            <Link
              href="/dashboard"
              className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#625efd] px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#514ce8]"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to documents
            </Link>
          </div>
        ) : doc ? (
          <TiptapEditor
            documentId={doc.id}
            content={content}
            editable={canEdit}
            onChange={handleContentChange}
            onStatsChange={setStats}
          />
        ) : null}
      </main>

      {doc && !loading && !loadError && (
        <footer className="border-t border-[#E5E7EB] bg-white/80">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs text-[#6B7280] sm:px-6">
            <div className="flex items-center gap-3">
              <span>
                {stats.words} {stats.words === 1 ? "word" : "words"}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {stats.chars} {stats.chars === 1 ? "character" : "characters"}
              </span>
            </div>
            <div>
              Owner:{" "}
              <span className="font-medium text-[#111827]">
                {doc.owner.name}
              </span>{" "}
              ({doc.owner.email})
            </div>
          </div>
        </footer>
      )}

      {doc && accessLevel === "OWNER" && (
        <ShareModal
          open={shareOpen}
          documentId={doc.id}
          ownerId={doc.ownerId}
          shares={doc.shares}
          users={users}
          onClose={() => setShareOpen(false)}
          onSharesChanged={reloadDocumentAndUsers}
        />
      )}
    </div>
  );
}
