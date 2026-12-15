"use client";

import { ShieldCheck, Trash2, UserPlus, X } from "lucide-react";
import { useMemo, useState } from "react";
import type { DocumentShareRecord, ShareRole, UserSummary } from "@/types/dogollab";

interface ShareModalProps {
  open: boolean;
  documentId: string;
  ownerId: string;
  shares: DocumentShareRecord[];
  users: UserSummary[];
  onClose: () => void;
  onSharesChanged: () => Promise<void>;
}

export function ShareModal({
  open,
  documentId,
  ownerId,
  shares,
  users,
  onClose,
  onSharesChanged,
}: ShareModalProps) {
  const availableUsers = useMemo(
    () => users.filter((user) => user.id !== ownerId),
    [users, ownerId],
  );

  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [role, setRole] = useState<ShareRole>("EDITOR");
  const [submitting, setSubmitting] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) {
    return null;
  }

  const targetUserId = selectedUserId || availableUsers[0]?.id || "";

  async function handleShare(event: React.FormEvent) {
    event.preventDefault();
    if (!targetUserId) {
      setError("No collaborators available to share with.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch(`/api/documents/${documentId}/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: targetUserId, role }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        setError(payload.error ?? "Failed to share document.");
        return;
      }

      await onSharesChanged();
    } catch {
      setError("Network error while sharing document.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRevoke(shareId: string) {
    setRevokingId(shareId);
    setError(null);
    try {
      const response = await fetch(
        `/api/documents/${documentId}/share/${shareId}`,
        { method: "DELETE" },
      );
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        setError(payload.error ?? "Failed to revoke access.");
        return;
      }
      await onSharesChanged();
    } catch {
      setError("Network error while revoking access.");
    } finally {
      setRevokingId(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="share-modal-title"
              className="text-lg font-semibold text-slate-900"
            >
              Share Document
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Grant Editor or Viewer access, or revoke existing collaborators.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleShare} className="mt-5 flex flex-wrap gap-2">
          <select
            aria-label="Select collaborator"
            value={targetUserId}
            onChange={(event) => setSelectedUserId(event.target.value)}
            disabled={availableUsers.length === 0 || submitting}
            className="min-w-44 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          >
            {availableUsers.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name} ({user.email})
              </option>
            ))}
          </select>

          <select
            aria-label="Select role"
            value={role}
            onChange={(event) => setRole(event.target.value as ShareRole)}
            disabled={submitting}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          >
            <option value="EDITOR">Editor</option>
            <option value="VIEWER">Viewer</option>
          </select>

          <button
            type="submit"
            disabled={submitting || !targetUserId}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <UserPlus className="h-4 w-4" />
            {submitting ? "Saving..." : "Share"}
          </button>
        </form>

        {error && (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <div className="mt-6">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Collaborators ({shares.length})
          </h3>

          {shares.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
              Not shared with anyone yet.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200">
              {shares.map((share) => (
                <li
                  key={share.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {share.user.name}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {share.user.email}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        share.role === "EDITOR"
                          ? "bg-blue-50 text-blue-700"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {share.role === "EDITOR" ? "Editor" : "Viewer"}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleRevoke(share.id)}
                      disabled={revokingId === share.id}
                      aria-label={`Revoke access for ${share.user.name}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {revokingId === share.id ? "Revoking..." : "Revoke"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
