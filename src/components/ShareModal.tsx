"use client";

import { Loader2, ShieldCheck, Trash2, UserPlus, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { getInitials } from "@/lib/format";
import type {
  DocumentShareRecord,
  ShareRole,
  UserSummary,
} from "@/types/dogollab";
import { useToast } from "./ToastProvider";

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
  const toast = useToast();
  const availableUsers = useMemo(
    () => users.filter((user) => user.id !== ownerId),
    [users, ownerId],
  );

  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [role, setRole] = useState<ShareRole>("EDITOR");
  const [submitting, setSubmitting] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !submitting && !revokingId) {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, submitting, revokingId, onClose]);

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
        share?: { user?: { name: string } };
        error?: string;
      };
      if (!response.ok) {
        const msg = payload.error ?? "Failed to share document.";
        setError(msg);
        toast.error(msg);
        return;
      }

      const collaboratorName =
        payload.share?.user?.name ??
        availableUsers.find((u) => u.id === targetUserId)?.name ??
        "collaborator";

      await onSharesChanged();
      toast.success(`Document shared with ${collaboratorName}`);
    } catch {
      setError("Network error while sharing document.");
      toast.error("Network error while sharing document.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRevoke(share: DocumentShareRecord) {
    setRevokingId(share.id);
    setError(null);
    try {
      const response = await fetch(
        `/api/documents/${documentId}/share/${share.id}`,
        { method: "DELETE" },
      );
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        const msg = payload.error ?? "Failed to revoke access.";
        setError(msg);
        toast.error(msg);
        return;
      }
      await onSharesChanged();
      toast.success("Access revoked");
    } catch {
      setError("Network error while revoking access.");
      toast.error("Network error while revoking access.");
    } finally {
      setRevokingId(null);
    }
  }

  return (
    <div
      data-lenis-prevent
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
    >
      <div className="animate-modal-in w-full max-w-lg rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="share-modal-title"
              className="text-base font-semibold text-[#111827]"
            >
              Share Document
            </h2>
            <p className="mt-1 text-sm text-[#6B7280]">
              Grant Editor or Viewer access, or revoke existing collaborators.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share modal"
            className="rounded-lg p-1.5 text-[#6B7280] transition-colors duration-150 hover:bg-neutral-100 hover:text-[#111827]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleShare} className="mt-5 flex flex-wrap gap-2">
          <select
            aria-label="Select collaborator"
            value={targetUserId}
            onChange={(event) => setSelectedUserId(event.target.value)}
            disabled={availableUsers.length === 0 || submitting}
            className="min-w-44 flex-1 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-[#111827] transition-colors duration-150 focus:border-[#625efd] focus:outline-none focus:ring-2 focus:ring-[#625efd]/20"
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
            className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-[#111827] transition-colors duration-150 focus:border-[#625efd] focus:outline-none focus:ring-2 focus:ring-[#625efd]/20"
          >
            <option value="EDITOR">Editor</option>
            <option value="VIEWER">Viewer</option>
          </select>

          <button
            type="submit"
            disabled={submitting || !targetUserId}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#625efd] px-4 py-2 text-sm font-medium text-white shadow-xs shadow-[#625efd]/25 transition-colors duration-150 hover:bg-[#514ce8] disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <UserPlus className="h-3.5 w-3.5" />
            )}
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
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Collaborators ({shares.length})
          </h3>

          {shares.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-[#E5E7EB] bg-[#FAFAFA] px-4 py-6 text-center text-sm text-[#6B7280]">
              Not shared with anyone yet.
            </p>
          ) : (
            <ul
              data-lenis-prevent
              className="mt-3 max-h-60 divide-y divide-[#F3F4F6] overflow-y-auto rounded-xl border border-[#E5E7EB]"
            >
              {shares.map((share) => (
                <li
                  key={share.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[11px] font-semibold text-[#374151]">
                      {getInitials(share.user.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#111827]">
                        {share.user.name}
                      </p>
                      <p className="truncate text-xs text-[#6B7280]">
                        {share.user.email}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        share.role === "EDITOR"
                          ? "border border-[#625efd]/20 bg-[#625efd]/10 text-[#625efd]"
                          : "border border-[#E5E7EB] bg-[#FAFAFA] text-[#374151]"
                      }`}
                    >
                      <ShieldCheck className="h-3 w-3" />
                      {share.role === "EDITOR" ? "Editor" : "Viewer"}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleRevoke(share)}
                      disabled={revokingId === share.id}
                      aria-label={`Revoke access for ${share.user.name}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 transition-colors duration-150 hover:bg-red-50 disabled:opacity-50"
                    >
                      <Trash2 className="h-3 w-3" />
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
