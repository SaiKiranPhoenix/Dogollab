"use client";

import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  Loader2,
  Lock,
  MailPlus,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { getInitials } from "@/lib/format";
import type {
  DocumentInviteRecord,
  DocumentLinkRecord,
  DocumentShareRecord,
  EmailDeliveryResult,
  LinkAccess,
  ShareRole,
  UserSummary,
} from "@/types/dogollab";
import { useToast } from "./ToastProvider";

interface ShareModalProps {
  open: boolean;
  documentId: string;
  documentTitle: string;
  owner: UserSummary;
  shares: DocumentShareRecord[];
  invites: DocumentInviteRecord[];
  shareLink: DocumentLinkRecord | null;
  onClose: () => void;
  onSharesChanged: () => Promise<void>;
}

interface DeliveryNotice {
  email: string;
  shareUrl: string;
  result: EmailDeliveryResult;
}

export function ShareModal({
  open,
  documentId,
  documentTitle,
  owner,
  shares,
  invites,
  shareLink,
  onClose,
  onSharesChanged,
}: ShareModalProps) {
  const toast = useToast();

  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ShareRole>("EDITOR");
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [linkBusy, setLinkBusy] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deliveryNotice, setDeliveryNotice] = useState<DeliveryNotice | null>(
    null,
  );

  useEffect(() => {
    if (!open) {
      return;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !submitting && !busyId && !linkBusy) {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, submitting, busyId, linkBusy, onClose]);

  if (!open) {
    return null;
  }

  const currentLinkAccess: LinkAccess = shareLink?.access ?? "RESTRICTED";
  const shareUrl =
    typeof window !== "undefined" && shareLink?.token
      ? `${window.location.origin}/share/${shareLink.token}`
      : "";

  function buildMailtoHref(targetEmail: string, targetUrl: string): string {
    const subject = encodeURIComponent(
      `${owner.name} invited you to "${documentTitle}" on Dogollab`,
    );
    const body = encodeURIComponent(
      `Hi,\n\nI shared "${documentTitle}" with you on Dogollab so we can collaborate together.\n\nOpen document: ${targetUrl}\n`,
    );
    return `mailto:${encodeURIComponent(targetEmail)}?subject=${subject}&body=${body}`;
  }

  async function copyToClipboard(text: string, key: string, message: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success(message);
      setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr));
      }, 1800);
    } catch {
      toast.error("Could not copy link to clipboard.");
    }
  }

  async function handleInviteSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError("Enter a teammate's email address.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setDeliveryNotice(null);
    try {
      const response = await fetch(`/api/documents/${documentId}/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedEmail, role }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        kind?: "share" | "invite";
        share?: { user?: { name: string; email: string } };
        invite?: { email: string };
        shareUrl?: string;
        emailDelivery?: EmailDeliveryResult;
        error?: string;
      };

      if (!response.ok) {
        const msg = payload.error ?? "Failed to share document.";
        setError(msg);
        toast.error(msg);
        return;
      }

      const recipientEmail =
        payload.invite?.email ?? payload.share?.user?.email ?? trimmedEmail;
      const targetUrl =
        payload.shareUrl ||
        shareUrl ||
        `${window.location.origin}/docs/${documentId}`;

      setEmail("");
      await onSharesChanged();

      if (payload.emailDelivery) {
        setDeliveryNotice({
          email: recipientEmail,
          shareUrl: targetUrl,
          result: payload.emailDelivery,
        });
      }

      if (payload.emailDelivery?.status === "sent") {
        toast.success(`Invitation email sent to ${recipientEmail}`);
      } else if (payload.kind === "invite") {
        toast.info(
          `Access saved for ${recipientEmail} — copy or email the invite link`,
        );
      } else {
        toast.success(
          `Shared with ${payload.share?.user?.name ?? recipientEmail}`,
        );
      }
    } catch {
      setError("Network error while sharing document.");
      toast.error("Network error while sharing document.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendInvite(invite: DocumentInviteRecord) {
    setBusyId(`resend-${invite.id}`);
    setError(null);
    try {
      const response = await fetch(
        `/api/documents/${documentId}/invite/${invite.id}/resend`,
        { method: "POST" },
      );
      const payload = (await response.json().catch(() => ({}))) as {
        shareUrl?: string;
        emailDelivery?: EmailDeliveryResult;
        error?: string;
      };

      if (!response.ok) {
        const msg = payload.error ?? "Failed to resend invitation.";
        setError(msg);
        toast.error(msg);
        return;
      }

      if (payload.emailDelivery) {
        setDeliveryNotice({
          email: invite.email,
          shareUrl:
            payload.shareUrl ||
            `${window.location.origin}/share/${invite.token}`,
          result: payload.emailDelivery,
        });
      }

      if (payload.emailDelivery?.status === "sent") {
        toast.success(`Invitation email resent to ${invite.email}`);
      } else {
        toast.info("Email transport not configured — use link or mail app below");
      }
    } catch {
      toast.error("Network error while resending invitation.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRoleChange(
    share: DocumentShareRecord,
    nextRole: ShareRole,
  ) {
    if (nextRole === share.role) {
      return;
    }
    setBusyId(share.id);
    setError(null);
    try {
      const response = await fetch(
        `/api/documents/${documentId}/share/${share.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: nextRole }),
        },
      );
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        const msg = payload.error ?? "Failed to update role.";
        setError(msg);
        toast.error(msg);
        return;
      }
      await onSharesChanged();
      toast.success(`Updated ${share.user.name} to ${nextRole.toLowerCase()}`);
    } catch {
      toast.error("Network error while updating role.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRevokeShare(share: DocumentShareRecord) {
    setBusyId(share.id);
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
      toast.success("Collaborator access revoked");
    } catch {
      setError("Network error while revoking access.");
      toast.error("Network error while revoking access.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRevokeInvite(invite: DocumentInviteRecord) {
    setBusyId(invite.id);
    setError(null);
    try {
      const response = await fetch(
        `/api/documents/${documentId}/invite/${invite.id}`,
        { method: "DELETE" },
      );
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        const msg = payload.error ?? "Failed to cancel invitation.";
        setError(msg);
        toast.error(msg);
        return;
      }
      await onSharesChanged();
      toast.success("Invitation cancelled");
    } catch {
      toast.error("Network error while cancelling invitation.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleLinkUpdate(input: {
    access?: LinkAccess;
    rotateToken?: boolean;
  }) {
    setLinkBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/documents/${documentId}/link`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        const msg = payload.error ?? "Failed to update link settings.";
        setError(msg);
        toast.error(msg);
        return;
      }
      await onSharesChanged();
      toast.success(
        input.rotateToken ? "Share link rotated" : "Link access updated",
      );
    } catch {
      toast.error("Network error while updating link settings.");
    } finally {
      setLinkBusy(false);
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
      <div className="animate-modal-in max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E3E6F0] bg-white p-6 shadow-lg">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="share-modal-title"
              className="text-base font-semibold text-[#0E152B]"
            >
              Share Document
            </h2>
            <p className="mt-1 text-sm text-[#5B6275]">
              Invite teammates by email or configure share link access.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share modal"
            className="rounded-lg p-1.5 text-[#5B6275] transition-colors duration-150 hover:bg-neutral-100 hover:text-[#0E152B]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleInviteSubmit} className="mt-5 flex flex-wrap gap-2">
          <input
            type="email"
            aria-label="Collaborator email address"
            placeholder="teammate@company.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={submitting}
            className="min-w-44 flex-1 rounded-lg border border-[#E3E6F0] bg-white px-3 py-2 text-sm text-[#0E152B] placeholder:text-[#9CA3AF] transition-colors duration-150 focus:border-[#625efd] focus:outline-none focus:ring-2 focus:ring-[#625efd]/20"
          />

          <select
            aria-label="Select role"
            value={role}
            onChange={(event) => setRole(event.target.value as ShareRole)}
            disabled={submitting}
            className="rounded-lg border border-[#E3E6F0] bg-white px-3 py-2 text-sm text-[#0E152B] transition-colors duration-150 focus:border-[#625efd] focus:outline-none focus:ring-2 focus:ring-[#625efd]/20"
          >
            <option value="EDITOR">Editor</option>
            <option value="VIEWER">Viewer</option>
          </select>

          <button
            type="submit"
            disabled={submitting || !email.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#625efd] px-3.5 py-2 text-sm font-medium text-white shadow-xs shadow-[#625efd]/25 transition-colors duration-150 hover:bg-[#514ce8] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <MailPlus className="h-4 w-4" />
            )}
            Invite
          </button>
        </form>

        {error && (
          <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </p>
        )}

        {deliveryNotice && (
          <div
            className={`mt-3 rounded-xl border p-3 text-xs ${
              deliveryNotice.result.status === "sent"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-amber-200 bg-amber-50 text-amber-950"
            }`}
          >
            <div className="flex items-start gap-2">
              {deliveryNotice.result.status === "sent" ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              )}
              <div className="min-w-0 flex-1">
                {deliveryNotice.result.status === "sent" ? (
                  <p className="font-medium">
                    Invitation email delivered to {deliveryNotice.email}.
                  </p>
                ) : (
                  <>
                    <p className="font-medium">
                      Access granted to {deliveryNotice.email}, but automatic
                      email was not dispatched.
                    </p>
                    {deliveryNotice.result.reason && (
                      <p className="mt-1 text-[11px] opacity-85">
                        {deliveryNotice.result.reason}
                      </p>
                    )}
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void copyToClipboard(
                            deliveryNotice.shareUrl,
                            "notice-link",
                            "Invite link copied",
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-medium text-[#0E152B] hover:border-[#625efd]/40 hover:text-[#625efd]"
                      >
                        <Copy className="h-3 w-3" />
                        Copy invite link
                      </button>
                      <a
                        href={buildMailtoHref(
                          deliveryNotice.email,
                          deliveryNotice.shareUrl,
                        )}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#625efd] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#514ce8]"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Send via Mail app
                      </a>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="mt-6">
          <h3 className="text-xs font-medium tracking-wide text-[#5B6275] uppercase">
            People with access
          </h3>

          <ul className="mt-2.5 max-h-60 divide-y divide-[#F3F4F6] overflow-y-auto rounded-xl border border-[#E3E6F0] bg-[#F7F8FC]">
            <li className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#625efd] text-[11px] font-semibold text-white">
                  {getInitials(owner.name)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#0E152B]">
                    {owner.name}
                  </p>
                  <p className="truncate text-xs text-[#5B6275]">
                    {owner.email}
                  </p>
                </div>
              </div>
              <span className="rounded-full border border-[#625efd]/20 bg-[#625efd]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#625efd]">
                Owner
              </span>
            </li>

            {shares.map((share) => (
              <li
                key={share.id}
                className="flex items-center justify-between gap-3 bg-white px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#E3E6F0] bg-[#F7F8FC] text-[11px] font-semibold text-[#0E152B]">
                    {getInitials(share.user.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#0E152B]">
                      {share.user.name}
                    </p>
                    <p className="truncate text-xs text-[#5B6275]">
                      {share.user.email}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <select
                    aria-label={`Role for ${share.user.name}`}
                    value={share.role}
                    disabled={busyId === share.id}
                    onChange={(event) =>
                      void handleRoleChange(
                        share,
                        event.target.value as ShareRole,
                      )
                    }
                    className="rounded-lg border border-[#E3E6F0] bg-[#F7F8FC] px-2 py-1 text-xs font-medium text-[#0E152B] focus:border-[#625efd] focus:outline-none"
                  >
                    <option value="EDITOR">Editor</option>
                    <option value="VIEWER">Viewer</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleRevokeShare(share)}
                    disabled={busyId === share.id}
                    aria-label={`Revoke access for ${share.user.name}`}
                    className="rounded-lg p-1.5 text-[#5B6275] transition-colors duration-150 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                  >
                    {busyId === share.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </li>
            ))}

            {invites.map((invite) => {
              const inviteUrl =
                typeof window !== "undefined"
                  ? `${window.location.origin}/share/${invite.token}`
                  : "";
              const resending = busyId === `resend-${invite.id}`;
              return (
                <li
                  key={invite.id}
                  className="flex items-center justify-between gap-3 bg-white px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-dashed border-[#CBD2E6] bg-[#F7F8FC] text-[11px] font-semibold text-[#5B6275]">
                      {invite.email.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#0E152B]">
                        {invite.email}
                      </p>
                      <p className="text-[11px] text-[#5B6275]">
                        Pending sign-in ·{" "}
                        {invite.role === "EDITOR" ? "Editor" : "Viewer"}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleResendInvite(invite)}
                      disabled={resending}
                      title="Resend invitation email"
                      aria-label={`Resend invitation email to ${invite.email}`}
                      className="rounded-lg p-1.5 text-[#5B6275] transition-colors duration-150 hover:bg-[#F7F8FC] hover:text-[#625efd] disabled:opacity-50"
                    >
                      {resending ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                    </button>
                    {inviteUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          void copyToClipboard(
                            inviteUrl,
                            invite.id,
                            `Invite link copied for ${invite.email}`,
                          )
                        }
                        title="Copy invite link"
                        aria-label={`Copy invite link for ${invite.email}`}
                        className="rounded-lg p-1.5 text-[#5B6275] transition-colors duration-150 hover:bg-[#F7F8FC] hover:text-[#625efd]"
                      >
                        {copiedKey === invite.id ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleRevokeInvite(invite)}
                      disabled={busyId === invite.id}
                      aria-label={`Cancel invitation for ${invite.email}`}
                      className="rounded-lg p-1.5 text-[#5B6275] transition-colors duration-150 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                    >
                      {busyId === invite.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </li>
              );
            })}

            {shares.length === 0 && invites.length === 0 && (
              <li className="flex items-center gap-2 bg-white px-4 py-3 text-xs text-[#5B6275]">
                <ShieldCheck className="h-4 w-4 text-[#9CA3AF]" />
                Only you have direct access right now.
              </li>
            )}
          </ul>
        </div>

        <div className="mt-5 rounded-xl border border-[#E3E6F0] bg-[#F7F8FC] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E3E6F0] bg-white text-[#625efd]">
                {currentLinkAccess === "RESTRICTED" ? (
                  <Lock className="h-4 w-4" />
                ) : (
                  <Globe className="h-4 w-4" />
                )}
              </span>
              <div>
                <p className="text-xs font-semibold text-[#0E152B]">
                  General link access
                </p>
                <p className="text-[11px] text-[#5B6275]">
                  {currentLinkAccess === "RESTRICTED"
                    ? "Only invited collaborators can open the link"
                    : currentLinkAccess === "LINK_EDIT"
                      ? "Anyone signed in with the link can edit live"
                      : "Anyone signed in with the link can view"}
                </p>
              </div>
            </div>

            <select
              aria-label="General link access"
              value={currentLinkAccess}
              disabled={linkBusy}
              onChange={(event) =>
                void handleLinkUpdate({
                  access: event.target.value as LinkAccess,
                })
              }
              className="rounded-lg border border-[#E3E6F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0E152B] focus:border-[#625efd] focus:outline-none"
            >
              <option value="RESTRICTED">Restricted</option>
              <option value="LINK_VIEW">Anyone with link · View</option>
              <option value="LINK_EDIT">Anyone with link · Edit</option>
            </select>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E3E6F0] pt-3">
            <button
              type="button"
              onClick={() =>
                void copyToClipboard(
                  shareUrl || `${window.location.origin}/docs/${documentId}`,
                  "main-link",
                  "Document link copied",
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E3E6F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0E152B] transition-colors duration-150 hover:border-[#625efd]/40 hover:text-[#625efd]"
            >
              {copiedKey === "main-link" ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Copied
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5" />
                  Copy share link
                </>
              )}
            </button>

            <button
              type="button"
              disabled={linkBusy}
              onClick={() => void handleLinkUpdate({ rotateToken: true })}
              title="Invalidate old link and generate a new token"
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-[#5B6275] transition-colors duration-150 hover:bg-white hover:text-[#0E152B] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3 w-3 ${linkBusy ? "animate-spin" : ""}`}
              />
              Reset link
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
