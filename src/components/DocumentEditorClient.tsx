"use client";

import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  Link2,
  Loader2,
  RefreshCw,
  Share2,
  WifiOff,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { countTextStats, getInitials, htmlToPlainText } from "@/lib/format";
import { DogollabRealtimeProvider } from "@/lib/realtime-client";
import type {
  ConnectionStatus,
  DocumentAccessLevel,
  DocumentRecord,
  RealtimePeer,
  UserSummary,
} from "@/types/dogollab";
import { NavbarAuth } from "./NavbarAuth";
import { ShareModal } from "./ShareModal";
import { TiptapEditor } from "./TiptapEditor";
import { useToast } from "./ToastProvider";

interface DocumentEditorClientProps {
  documentId: string;
  activeUser: UserSummary;
  initialDocument: DocumentRecord | null;
  initialAccessLevel: DocumentAccessLevel;
  initialError: { status: number; message: string } | null;
}

export function DocumentEditorClient({
  documentId,
  activeUser,
  initialDocument,
  initialAccessLevel,
  initialError,
}: DocumentEditorClientProps) {
  const toast = useToast();

  const [doc, setDoc] = useState<DocumentRecord | null>(initialDocument);
  const [accessLevel, setAccessLevel] =
    useState<DocumentAccessLevel>(initialAccessLevel);
  const [title, setTitle] = useState(initialDocument?.title ?? "");
  const [stats, setStats] = useState(() =>
    countTextStats(htmlToPlainText(initialDocument?.content ?? "")),
  );
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<{
    status: number;
    message: string;
  } | null>(initialError);

  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>(
    initialDocument ? "connecting" : "synced",
  );
  const [livePeers, setLivePeers] = useState<RealtimePeer[]>([]);
  const [seedHtml, setSeedHtml] = useState<string | null>(null);
  const [sessionEpoch, setSessionEpoch] = useState(0);
  const [shareOpen, setShareOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const titleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const providerRef = useRef<DogollabRealtimeProvider | null>(null);

  const canEdit = accessLevel === "OWNER" || accessLevel === "EDITOR";
  const initialCanEdit =
    initialAccessLevel === "OWNER" || initialAccessLevel === "EDITOR";
  const docId = doc?.id ?? null;
  const hasLoadError = loadError !== null;

  const refreshDocumentMetadata = useCallback(async () => {
    try {
      const docRes = await fetch(`/api/documents/${documentId}`, {
        cache: "no-store",
      });
      if (!docRes.ok) {
        return;
      }
      const data = (await docRes.json()) as {
        document: DocumentRecord;
        accessLevel: DocumentAccessLevel;
      };
      setDoc(data.document);
      setAccessLevel(data.accessLevel);
    } catch {
      // Transient metadata refresh error ignored
    }
  }, [documentId]);

  const provider = useMemo(() => {
    if (!docId || hasLoadError) {
      return null;
    }
    void sessionEpoch;
    return new DogollabRealtimeProvider({
      documentId: docId,
      user: activeUser,
      canEdit: initialCanEdit,
      callbacks: {
        onStatusChange: (status) => {
          setConnectionStatus(status);
        },
        onPeersChange: (peers) => {
          setLivePeers(peers);
        },
        onNeedsSeed: (htmlFallback) => {
          setSeedHtml(htmlFallback || "<p></p>");
        },
        onRemoteTitle: (nextTitle) => {
          setTitle(nextTitle);
        },
        onPermissionsChanged: (nextAccess) => {
          setAccessLevel(nextAccess);
          if (nextAccess === "NONE") {
            setLoadError({
              status: 403,
              message: "Your access to this document was revoked.",
            });
            toast.error("Your access to this document was revoked.");
          } else {
            void refreshDocumentMetadata();
          }
        },
        onResyncRequired: () => {
          setSessionEpoch((prev) => prev + 1);
        },
      },
    });
  }, [
    docId,
    hasLoadError,
    sessionEpoch,
    activeUser,
    initialCanEdit,
    refreshDocumentMetadata,
    toast,
  ]);

  useEffect(() => {
    providerRef.current = provider;
    if (!provider) {
      return;
    }
    provider.start();
    return () => {
      provider.destroy();
    };
  }, [provider]);

  useEffect(() => {
    providerRef.current?.setCanEdit(canEdit);
  }, [canEdit]);

  useEffect(() => {
    return () => {
      if (titleTimerRef.current) {
        clearTimeout(titleTimerRef.current);
      }
    };
  }, []);

  const handleFullReload = useCallback(async () => {
    setLoading(true);
    try {
      const docRes = await fetch(`/api/documents/${documentId}`, {
        cache: "no-store",
      });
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
      setLoadError(null);
      setSessionEpoch((prev) => prev + 1);
    } finally {
      setLoading(false);
    }
  }, [documentId]);

  function handleTitleChange(nextTitle: string) {
    setTitle(nextTitle);
    if (!canEdit) {
      return;
    }
    if (titleTimerRef.current) {
      clearTimeout(titleTimerRef.current);
    }
    titleTimerRef.current = setTimeout(() => {
      void providerRef.current?.sendTitleUpdate(
        nextTitle.trim() || "Untitled Document",
      );
    }, 350);
  }

  async function handleCopyQuickLink() {
    if (!doc) {
      return;
    }
    const targetUrl = doc.shareLink?.token
      ? `${window.location.origin}/share/${doc.shareLink.token}`
      : `${window.location.origin}/docs/${doc.id}`;
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopiedLink(true);
      toast.success("Document link copied");
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      toast.error("Failed to copy link.");
    }
  }

  // Deduplicate live peers by userId so multi-tab same-user still reads cleanly
  const uniqueActivePeers = useMemo(() => {
    const byUser = new Map<string, RealtimePeer>();
    for (const peer of livePeers) {
      const existing = byUser.get(peer.userId);
      if (!existing || !peer.isSelf) {
        byUser.set(peer.userId, peer);
      }
    }
    return Array.from(byUser.values());
  }, [livePeers]);

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F8FC] text-[#0E152B]">
      <header className="sticky top-0 z-30 border-b border-[#E3E6F0] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <Link
              href="/dashboard"
              aria-label="Back to documents"
              title="Back to documents"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E3E6F0] bg-white text-[#5B6275] transition-colors duration-150 hover:bg-neutral-50 hover:text-[#0E152B]"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>

            <Image
              src="/dogollab-logo.svg"
              alt="Dogollab logo"
              width={28}
              height={28}
              className="hidden h-7 w-7 shrink-0 object-contain sm:block"
            />

            {doc && !loadError ? (
              <div className="flex min-w-0 flex-1 items-center gap-2">
                {canEdit ? (
                  <input
                    type="text"
                    aria-label="Document title"
                    value={title}
                    onChange={(event) => handleTitleChange(event.target.value)}
                    placeholder="Untitled Document"
                    className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1 text-[15px] font-semibold text-[#0E152B] transition-colors duration-150 hover:border-[#E3E6F0] focus:border-[#625efd] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#625efd]/20"
                  />
                ) : (
                  <h1 className="truncate px-2 py-1 text-[15px] font-semibold text-[#0E152B]">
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
              <span className="text-sm font-semibold text-[#0E152B]">
                Dogollab Document
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {doc && !loadError && (
              <div
                aria-live="polite"
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                  connectionStatus === "syncing" ||
                  connectionStatus === "connecting"
                    ? "border-[#E3E6F0] bg-[#F7F8FC] text-[#5B6275]"
                    : connectionStatus === "synced"
                      ? "border-emerald-200/80 bg-emerald-50/70 text-emerald-700"
                      : connectionStatus === "offline"
                        ? "border-amber-200 bg-amber-50 text-amber-700"
                        : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                {(connectionStatus === "syncing" ||
                  connectionStatus === "connecting") && (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin" />
                    {connectionStatus === "connecting"
                      ? "Connecting..."
                      : "Syncing..."}
                  </>
                )}
                {connectionStatus === "synced" && (
                  <>
                    <CheckCircle2 className="h-3 w-3" />
                    Live · Synced
                  </>
                )}
                {connectionStatus === "offline" && (
                  <>
                    <WifiOff className="h-3 w-3" />
                    Offline · Saved locally
                  </>
                )}
                {(connectionStatus === "error" ||
                  connectionStatus === "revoked") && (
                  <>
                    <AlertCircle className="h-3 w-3" />
                    {connectionStatus === "revoked"
                      ? "Access revoked"
                      : "Reconnecting"}
                  </>
                )}
              </div>
            )}

            {doc && !loadError && uniqueActivePeers.length > 0 && (
              <div
                className="hidden items-center gap-1.5 rounded-full border border-[#E3E6F0] bg-[#F7F8FC] px-2 py-1 md:flex"
                title={uniqueActivePeers
                  .map((p) => `${p.name}${p.isSelf ? " (You)" : " · Active"}`)
                  .join(", ")}
              >
                <div className="flex -space-x-1.5">
                  {uniqueActivePeers.slice(0, 4).map((peer) => (
                    <span
                      key={peer.userId}
                      style={{
                        borderColor: peer.color,
                        color: peer.color,
                        backgroundColor: "#ffffff",
                      }}
                      className="relative inline-flex h-5 w-5 items-center justify-center rounded-full border-[1.5px] text-[9px] font-semibold"
                    >
                      {getInitials(peer.name)}
                      <span
                        className="absolute -right-0.5 -bottom-0.5 h-1.5 w-1.5 rounded-full bg-emerald-500 ring-1 ring-white"
                        aria-hidden="true"
                      />
                    </span>
                  ))}
                </div>
                <span className="pr-0.5 text-[11px] font-medium text-[#5B6275]">
                  {uniqueActivePeers.length} live
                </span>
              </div>
            )}

            {doc && !loadError && accessLevel !== "OWNER" && (
              <button
                type="button"
                onClick={() => void handleCopyQuickLink()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E3E6F0] bg-white px-2.5 py-1.5 text-[13px] font-medium text-[#0E152B] transition-colors duration-150 hover:border-[#625efd]/40 hover:text-[#625efd]"
              >
                {copiedLink ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Link2 className="h-3.5 w-3.5 text-[#5B6275]" />
                )}
                {copiedLink ? "Copied" : "Copy link"}
              </button>
            )}

            {doc && !loadError && accessLevel === "OWNER" && (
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

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
        {connectionStatus === "offline" && !loadError && (
          <div
            role="status"
            className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900"
          >
            <div className="flex items-center gap-2">
              <WifiOff className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                You are offline. Keep editing—changes will merge automatically
                when connection returns.
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleFullReload()}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-900 px-2.5 py-1 font-medium text-white hover:bg-amber-800"
            >
              <RefreshCw className="h-3 w-3" />
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-[#E3E6F0] bg-white p-10">
            <div className="h-6 w-56 animate-pulse rounded bg-neutral-100" />
            <div className="mt-6 h-4 w-full animate-pulse rounded bg-neutral-100" />
            <div className="mt-3 h-4 w-4/5 animate-pulse rounded bg-neutral-100" />
            <div className="mt-3 h-4 w-2/3 animate-pulse rounded bg-neutral-100" />
          </div>
        ) : loadError ? (
          <div className="rounded-2xl border border-[#E3E6F0] bg-white p-10 text-center">
            <AlertCircle className="mx-auto h-9 w-9 text-amber-500" />
            <h2 className="mt-3 text-base font-semibold text-[#0E152B]">
              {loadError.status === 403
                ? "Access Restricted"
                : "Document Unavailable"}
            </h2>
            <p className="mt-1 text-sm text-[#5B6275]">{loadError.message}</p>
            <Link
              href="/dashboard"
              className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#625efd] px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#514ce8]"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to documents
            </Link>
          </div>
        ) : doc && provider ? (
          <TiptapEditor
            provider={provider}
            editable={canEdit}
            seedHtml={seedHtml}
            onSeedCompleted={() => setSeedHtml(null)}
            onStatsChange={setStats}
            onRegisterHtmlGetter={(getter) => {
              provider.setHtmlGetter(getter);
            }}
          />
        ) : null}
      </main>

      {doc && !loading && !loadError && (
        <footer className="border-t border-[#E3E6F0] bg-white/80">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs text-[#5B6275] sm:px-6">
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
              <span className="font-medium text-[#0E152B]">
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
          documentTitle={title || doc.title}
          owner={doc.owner}
          shares={doc.shares}
          invites={doc.invites ?? []}
          shareLink={doc.shareLink ?? null}
          onClose={() => setShareOpen(false)}
          onSharesChanged={refreshDocumentMetadata}
        />
      )}
    </div>
  );
}
