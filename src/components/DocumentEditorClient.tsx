"use client";

import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  Loader2,
  Share2,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  DocumentAccessLevel,
  DocumentRecord,
  UserSummary,
} from "@/types/dogollab";
import { ShareModal } from "./ShareModal";
import { TiptapEditor } from "./TiptapEditor";
import { UserSwitcher } from "./UserSwitcher";

type SaveStatus = "idle" | "saving" | "saved" | "error";

interface DocumentEditorClientProps {
  documentId: string;
  initialUsers: UserSummary[];
  initialActiveUser: UserSummary | null;
  initialDocument: DocumentRecord | null;
  initialAccessLevel: DocumentAccessLevel;
  initialError: { status: number; message: string } | null;
}

export function DocumentEditorClient({
  documentId,
  initialUsers,
  initialActiveUser,
  initialDocument,
  initialAccessLevel,
  initialError,
}: DocumentEditorClientProps) {
  const router = useRouter();
  const [users, setUsers] = useState<UserSummary[]>(initialUsers);
  const [activeUser, setActiveUser] = useState<UserSummary | null>(
    initialActiveUser,
  );
  const [doc, setDoc] = useState<DocumentRecord | null>(initialDocument);
  const [accessLevel, setAccessLevel] =
    useState<DocumentAccessLevel>(initialAccessLevel);
  const [title, setTitle] = useState(initialDocument?.title ?? "");
  const [content, setContent] = useState(
    initialDocument?.content || "<p></p>",
  );
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<{
    status: number;
    message: string;
  } | null>(initialError);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>(
    initialDocument ? "saved" : "idle",
  );
  const [shareOpen, setShareOpen] = useState(false);

  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestTitleRef = useRef(title);
  const latestContentRef = useRef(content);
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

  const loadDocumentAndUsers = useCallback(async () => {
    clearPendingAutosave();
    setLoading(true);
    setLoadError(null);

    try {
      const [usersRes, docRes] = await Promise.all([
        fetch("/api/users", { cache: "no-store" }),
        fetch(`/api/documents/${documentId}`, { cache: "no-store" }),
      ]);

      if (usersRes.ok) {
        const usersData = (await usersRes.json()) as {
          users: UserSummary[];
          activeUser: UserSummary | null;
        };
        setUsers(usersData.users);
        setActiveUser(usersData.activeUser);
      }

      if (!docRes.ok) {
        const payload = (await docRes.json().catch(() => ({}))) as {
          error?: string;
        };
        setDoc(null);
        setAccessLevel("NONE");
        setLoadError({
          status: docRes.status,
          message:
            payload.error ??
            (docRes.status === 403
              ? "You do not have permission to view this document."
              : "Document not found."),
        });
        return;
      }

      const data = (await docRes.json()) as {
        document: DocumentRecord;
        accessLevel: DocumentAccessLevel;
        activeUser: UserSummary | null;
      };

      setDoc(data.document);
      setAccessLevel(data.accessLevel);
      if (data.activeUser) {
        setActiveUser(data.activeUser);
      }
      setTitle(data.document.title);
      setContent(data.document.content || "<p></p>");
      latestTitleRef.current = data.document.title;
      latestContentRef.current = data.document.content || "<p></p>";
      setSaveStatus("saved");
    } catch {
      setLoadError({
        status: 500,
        message: "Failed to load document.",
      });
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
          }),
        });

        if (!response.ok) {
          setSaveStatus("error");
          return;
        }

        const payload = (await response.json()) as {
          document: DocumentRecord;
        };
        setDoc(payload.document);
        setSaveStatus("saved");
      } catch {
        setSaveStatus("error");
      }
    },
    [documentId],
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

  async function handleSwitchUser(userId: string) {
    clearPendingAutosave();
    const response = await fetch("/api/users/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    if (response.ok) {
      await loadDocumentAndUsers();
      router.refresh();
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Link
              href="/"
              aria-label="Back to dashboard"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>

            <Image
              src="/dogollab-logo.svg"
              alt="Dogollab logo"
              width={32}
              height={32}
              className="hidden h-8 w-8 shrink-0 rounded-lg border border-slate-200 bg-white p-0.5 object-contain sm:block"
            />

            {doc ? (
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                {canEdit ? (
                  <input
                    type="text"
                    aria-label="Document title"
                    value={title}
                    onChange={(event) => handleTitleChange(event.target.value)}
                    placeholder="Untitled Document"
                    className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1 text-base font-semibold text-slate-900 transition hover:border-slate-200 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                ) : (
                  <h1 className="truncate px-2 py-1 text-base font-semibold text-slate-900">
                    {title}
                  </h1>
                )}

                {accessLevel === "VIEWER" && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 border border-amber-200">
                    <Eye className="h-3.5 w-3.5" />
                    View only
                  </span>
                )}
              </div>
            ) : (
              <span className="text-sm font-semibold text-slate-700">
                Dogollab Document
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {doc && canEdit && (
              <div
                aria-live="polite"
                className="flex items-center gap-1.5 text-xs font-medium"
              >
                {saveStatus === "saving" && (
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Saving...
                  </span>
                )}
                {saveStatus === "saved" && (
                  <span className="inline-flex items-center gap-1 text-emerald-600">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Saved
                  </span>
                )}
                {saveStatus === "error" && (
                  <span className="inline-flex items-center gap-1 text-red-600">
                    <AlertCircle className="h-3.5 w-3.5" />
                    Error
                  </span>
                )}
              </div>
            )}

            {doc && accessLevel === "OWNER" && (
              <button
                type="button"
                onClick={() => setShareOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-sm font-medium text-white shadow-xs transition hover:bg-blue-700"
              >
                <Share2 className="h-4 w-4" />
                Share
              </button>
            )}

            <UserSwitcher
              users={users}
              activeUser={activeUser}
              onSwitch={handleSwitchUser}
              disabled={loading}
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 shadow-xs">
            <div className="h-6 w-56 animate-pulse rounded bg-slate-200" />
            <div className="mt-6 h-4 w-full animate-pulse rounded bg-slate-100" />
            <div className="mt-3 h-4 w-4/5 animate-pulse rounded bg-slate-100" />
            <div className="mt-3 h-4 w-2/3 animate-pulse rounded bg-slate-100" />
          </div>
        ) : loadError ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-xs">
            <AlertCircle className="mx-auto h-10 w-10 text-amber-500" />
            <h2 className="mt-3 text-lg font-semibold text-slate-900">
              {loadError.status === 403
                ? "Access Restricted"
                : "Document Unavailable"}
            </h2>
            <p className="mt-1 text-sm text-slate-600">{loadError.message}</p>
            <Link
              href="/"
              className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Dashboard
            </Link>
          </div>
        ) : doc ? (
          <>
            <TiptapEditor
              documentId={doc.id}
              content={content}
              editable={canEdit}
              onChange={handleContentChange}
            />
            <p className="mt-3 text-right text-xs text-slate-400">
              Owner: {doc.owner.name} ({doc.owner.email})
            </p>
          </>
        ) : null}
      </main>

      {doc && accessLevel === "OWNER" && (
        <ShareModal
          open={shareOpen}
          documentId={doc.id}
          ownerId={doc.ownerId}
          shares={doc.shares}
          users={users}
          onClose={() => setShareOpen(false)}
          onSharesChanged={loadDocumentAndUsers}
        />
      )}
    </div>
  );
}
