"use client";

import {
  FileText,
  FileUp,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import type {
  DocumentRecord,
  SharedDocumentRecord,
  UserSummary,
} from "@/types/dogollab";
import { ImportFileModal } from "./ImportFileModal";
import { UserSwitcher } from "./UserSwitcher";

interface DashboardClientProps {
  initialUsers: UserSummary[];
  initialActiveUser: UserSummary | null;
  initialOwned: DocumentRecord[];
  initialShared: SharedDocumentRecord[];
}

function formatUpdatedAt(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function DashboardClient({
  initialUsers,
  initialActiveUser,
  initialOwned,
  initialShared,
}: DashboardClientProps) {
  const router = useRouter();
  const [users, setUsers] = useState<UserSummary[]>(initialUsers);
  const [activeUser, setActiveUser] = useState<UserSummary | null>(
    initialActiveUser,
  );
  const [owned, setOwned] = useState<DocumentRecord[]>(initialOwned);
  const [shared, setShared] = useState<SharedDocumentRecord[]>(initialShared);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [usersRes, docsRes] = await Promise.all([
        fetch("/api/users", { cache: "no-store" }),
        fetch("/api/documents", { cache: "no-store" }),
      ]);

      if (usersRes.ok) {
        const usersData = (await usersRes.json()) as {
          users: UserSummary[];
          activeUser: UserSummary | null;
        };
        setUsers(usersData.users);
        setActiveUser(usersData.activeUser);
      }

      if (!docsRes.ok) {
        const errPayload = (await docsRes.json().catch(() => ({}))) as {
          error?: string;
        };
        setError(errPayload.error ?? "Failed to load documents.");
        return;
      }

      const docsData = (await docsRes.json()) as {
        activeUser: UserSummary | null;
        owned: DocumentRecord[];
        shared: SharedDocumentRecord[];
      };
      if (docsData.activeUser) {
        setActiveUser(docsData.activeUser);
      }
      setOwned(docsData.owned);
      setShared(docsData.shared);
    } catch {
      setError("Failed to refresh documents.");
    } finally {
      setLoading(false);
    }
  }, []);

  async function handleSwitchUser(userId: string) {
    setError(null);
    const response = await fetch("/api/users/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });

    if (!response.ok) {
      setError("Failed to switch active user.");
      return;
    }

    await refreshDashboard();
    router.refresh();
  }

  async function handleCreateDocument() {
    setCreating(true);
    setError(null);
    try {
      const response = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Untitled Document" }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        document?: { id: string };
        error?: string;
      };

      if (!response.ok || !payload.document?.id) {
        setError(payload.error ?? "Failed to create document.");
        return;
      }

      router.push(`/docs/${payload.document.id}`);
    } catch {
      setError("Network error while creating document.");
    } finally {
      setCreating(false);
    }
  }

  async function handleDeleteDocument(id: string) {
    setDeletingId(id);
    setError(null);
    try {
      const response = await fetch(`/api/documents/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        setError(payload.error ?? "Failed to delete document.");
        return;
      }
      setOwned((prev) => prev.filter((doc) => doc.id !== id));
    } catch {
      setError("Network error while deleting document.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Image
              src="/dogollab-logo.svg"
              alt="Dogollab logo"
              width={36}
              height={36}
              className="h-9 w-9 rounded-lg border border-slate-200 bg-white p-0.5 object-contain"
            />
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-900">
                Dogollab
              </h1>
              <p className="text-xs text-slate-500">
                Collaborative Document Editor
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleCreateDocument()}
              disabled={creating}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {creating ? "Creating..." : "+ New Document"}
            </button>

            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50"
            >
              <FileUp className="h-4 w-4" />
              Import File
            </button>

            <div className="h-6 w-px bg-slate-200 hidden sm:block" />

            <UserSwitcher
              users={users}
              activeUser={activeUser}
              onSwitch={handleSwitchUser}
              disabled={loading}
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-10">
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <section aria-labelledby="my-documents-heading">
          <div className="flex items-center justify-between">
            <h2
              id="my-documents-heading"
              className="text-base font-semibold text-slate-900"
            >
              My Documents
            </h2>
            <span className="text-xs font-medium text-slate-500">
              {owned.length} {owned.length === 1 ? "document" : "documents"}
            </span>
          </div>

          {owned.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
              <FileText className="mx-auto h-9 w-9 text-slate-300" />
              <p className="mt-3 text-sm font-medium text-slate-700">
                No documents owned by {activeUser?.name ?? "you"} yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Create a new document or import a .txt, .md, or .docx file to get started.
              </p>
            </div>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {owned.map((doc) => (
                <div
                  key={doc.id}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-blue-300 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <Link
                        href={`/docs/${doc.id}`}
                        className="flex items-start gap-2.5 min-w-0 flex-1"
                      >
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                          <FileText className="h-4 w-4" />
                        </span>
                        <h3 className="truncate text-sm font-semibold text-slate-900 group-hover:text-blue-600">
                          {doc.title}
                        </h3>
                      </Link>
                      <button
                        type="button"
                        onClick={() => void handleDeleteDocument(doc.id)}
                        disabled={deletingId === doc.id}
                        aria-label={`Delete ${doc.title}`}
                        title="Delete document"
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                    <span>Updated {formatUpdatedAt(doc.updatedAt)}</span>
                    {doc.shares.length > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                        <Users className="h-3 w-3" />
                        {doc.shares.length}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section aria-labelledby="shared-documents-heading">
          <div className="flex items-center justify-between">
            <h2
              id="shared-documents-heading"
              className="text-base font-semibold text-slate-900"
            >
              Shared With Me
            </h2>
            <span className="text-xs font-medium text-slate-500">
              {shared.length} {shared.length === 1 ? "document" : "documents"}
            </span>
          </div>

          {shared.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
              <Users className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2.5 text-sm font-medium text-slate-700">
                Nothing shared with {activeUser?.name ?? "this user"} yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Switch to another user and share a document to test collaboration.
              </p>
            </div>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {shared.map((doc) => (
                <Link
                  key={doc.id}
                  href={`/docs/${doc.id}`}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-blue-300 hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                        <FileText className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold text-slate-900 group-hover:text-blue-600">
                          {doc.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Owner: {doc.owner.name}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        doc.role === "EDITOR"
                          ? "bg-blue-50 text-blue-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {doc.role === "EDITOR" ? "Editor" : "Viewer"}
                    </span>
                  </div>

                  <div className="mt-5 border-t border-slate-100 pt-3 text-xs text-slate-500">
                    Updated {formatUpdatedAt(doc.updatedAt)}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>

      <ImportFileModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={(docId) => {
          setImportOpen(false);
          router.push(`/docs/${docId}`);
        }}
      />
    </div>
  );
}
