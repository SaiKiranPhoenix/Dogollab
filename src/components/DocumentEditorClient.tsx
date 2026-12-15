"use client";

import type { Editor } from "@tiptap/core";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  Eye,
  FileCode,
  FileDown,
  FileText,
  GitPullRequest,
  History,
  Link2,
  ListTree,
  Loader2,
  Maximize2,
  MessageSquareText,
  Minimize2,
  Printer,
  RefreshCw,
  Share2,
  WifiOff,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { trackEngagementEvent } from "@/lib/analytics-client";
import {
  buildStandaloneHtml,
  htmlToMarkdown,
  sanitizeDownloadFilename,
  triggerFileDownload,
} from "@/lib/export";
import { getFeatureFlags } from "@/lib/feature-flags";
import { countTextStats, getInitials, htmlToPlainText } from "@/lib/format";
import {
  extractHeadingsFromHtml,
  formatReadingTime,
  type DocumentHeading,
} from "@/lib/outline";
import { formatRoleLabel, resolveDocumentCapabilities } from "@/lib/permissions";
import { DogollabRealtimeProvider } from "@/lib/realtime-client";
import {
  applySuggestionDecision,
  clearCommentHighlight,
  type SuggestionActivityPayload,
} from "@/lib/tiptap-collaboration-marks";
import type {
  CommentStatus,
  ConnectionStatus,
  DocumentAccessLevel,
  DocumentCapabilities,
  DocumentCommentRecord,
  DocumentRecord,
  EditorMode,
  RealtimePeer,
  SuggestionResolution,
  UserSummary,
} from "@/types/dogollab";
import { ActivityInboxButton } from "./ActivityInboxButton";
import { CommandPalette, type CommandPaletteAction } from "./CommandPalette";
import { CommentsSidebar } from "./CommentsSidebar";
import { DocumentOutlinePanel } from "./DocumentOutlinePanel";
import { NavbarAuth } from "./NavbarAuth";
import { PdfCollaborativeEditor } from "./PdfCollaborativeEditor";
import { ShareModal } from "./ShareModal";
import { TiptapEditor } from "./TiptapEditor";
import { useToast } from "./ToastProvider";
import { VersionHistoryModal } from "./VersionHistoryModal";

interface DocumentEditorClientProps {
  documentId: string;
  activeUser: UserSummary;
  initialDocument: DocumentRecord | null;
  initialComments: DocumentCommentRecord[];
  initialAccessLevel: DocumentAccessLevel;
  initialCapabilities: DocumentCapabilities;
  initialError: { status: number; message: string } | null;
}

export function DocumentEditorClient({
  documentId,
  activeUser,
  initialDocument,
  initialComments,
  initialAccessLevel,
  initialCapabilities,
  initialError,
}: DocumentEditorClientProps) {
  const router = useRouter();
  const toast = useToast();

  const [doc, setDoc] = useState<DocumentRecord | null>(initialDocument);
  const [comments, setComments] =
    useState<DocumentCommentRecord[]>(initialComments);
  const [accessLevel, setAccessLevel] =
    useState<DocumentAccessLevel>(initialAccessLevel);
  const [capabilities, setCapabilities] =
    useState<DocumentCapabilities>(initialCapabilities);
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
  const [historyOpen, setHistoryOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [retryingSync, setRetryingSync] = useState(false);

  const [editorMode, setEditorMode] = useState<EditorMode>("editing");
  const [commentsOpen, setCommentsOpen] = useState(
    () => initialComments.some((c) => c.status === "OPEN"),
  );
  const [selectedQuote, setSelectedQuote] = useState("");
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null);
  const featureFlags = useMemo(() => getFeatureFlags(), []);
  const [headings, setHeadings] = useState<DocumentHeading[]>(() =>
    extractHeadingsFromHtml(initialDocument?.content ?? ""),
  );
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [pdfViewMode, setPdfViewMode] = useState<"pdf" | "text">("pdf");
  const [exportingPdf, setExportingPdf] = useState(false);

  const titleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suggestionTimersRef = useRef<
    Map<string, ReturnType<typeof setTimeout>>
  >(new Map());
  const providerRef = useRef<DogollabRealtimeProvider | null>(null);
  const editorRef = useRef<Editor | null>(null);

  const canEdit = capabilities.canEdit;
  const canSuggest = capabilities.canSuggest;
  const canComment = capabilities.canComment;
  const canExport = capabilities.canExport;
  const canManageShares = capabilities.canManageShares;
  const canWriteCrdt = canEdit || canSuggest;
  const initialCanWriteCrdt =
    initialCapabilities.canEdit || initialCapabilities.canSuggest;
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
        capabilities?: DocumentCapabilities;
      };
      setDoc(data.document);
      setAccessLevel(data.accessLevel);
      if (data.capabilities) {
        setCapabilities(data.capabilities);
      }
    } catch {
      // Transient metadata refresh error ignored
    }
  }, [documentId]);

  const refreshComments = useCallback(async () => {
    try {
      const res = await fetch(`/api/documents/${documentId}/comments`, {
        cache: "no-store",
      });
      if (!res.ok) {
        return;
      }
      const data = (await res.json()) as {
        comments: DocumentCommentRecord[];
      };
      setComments(data.comments);
    } catch {
      // Transient comment fetch ignored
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
      canEdit: initialCanWriteCrdt,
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
        onPermissionsChanged: (nextAccess, _nextLink, nextCapabilities) => {
          setAccessLevel(nextAccess);
          if (nextCapabilities) {
            setCapabilities(nextCapabilities);
          } else if (nextAccess === "NONE") {
            setCapabilities(
              resolveDocumentCapabilities({ ownerId: "", shares: [] }, null),
            );
          }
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
        onCommentsChanged: () => {
          void refreshComments();
        },
        onDocumentRestored: (payload) => {
          setTitle(payload.title);
          setSessionEpoch((prev) => prev + 1);
          toast.info(`Document restored to v${payload.versionNumber}`);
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
    initialCanWriteCrdt,
    refreshDocumentMetadata,
    refreshComments,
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
    providerRef.current?.setCanEdit(canWriteCrdt);
  }, [canWriteCrdt]);

  useEffect(() => {
    const timers = suggestionTimersRef.current;
    return () => {
      if (titleTimerRef.current) {
        clearTimeout(titleTimerRef.current);
      }
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const handleFullReload = useCallback(async () => {
    setLoading(true);
    try {
      const [docRes, commentsRes] = await Promise.all([
        fetch(`/api/documents/${documentId}`, { cache: "no-store" }),
        fetch(`/api/documents/${documentId}/comments`, { cache: "no-store" }),
      ]);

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
        capabilities?: DocumentCapabilities;
      };
      if (commentsRes.ok) {
        const cData = (await commentsRes.json()) as {
          comments: DocumentCommentRecord[];
        };
        setComments(cData.comments);
      }

      setDoc(data.document);
      setAccessLevel(data.accessLevel);
      if (data.capabilities) {
        setCapabilities(data.capabilities);
      }
      setTitle(data.document.title);
      setLoadError(null);
      setSessionEpoch((prev) => prev + 1);
    } finally {
      setLoading(false);
    }
  }, [documentId]);

  const handleRefreshSync = useCallback(async () => {
    setRetryingSync(true);
    try {
      providerRef.current?.retrySync();
      await Promise.all([refreshDocumentMetadata(), refreshComments()]);
    } finally {
      setTimeout(() => setRetryingSync(false), 450);
    }
  }, [refreshDocumentMetadata, refreshComments]);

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

  function handleRequestComment(quote: string) {
    setSelectedQuote(quote);
    setCommentsOpen(true);
  }

  function handleCommentMarkClicked(commentId: string) {
    setActiveCommentId(commentId);
    setCommentsOpen(true);
  }

  function handleSuggestionTouched(payload: SuggestionActivityPayload) {
    setCommentsOpen(true);
    const existingTimer = suggestionTimersRef.current.get(payload.suggestionId);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    const timer = setTimeout(() => {
      suggestionTimersRef.current.delete(payload.suggestionId);
      const summaryParts: string[] = [];
      if (payload.deletedText) {
        summaryParts.push(`Delete "${payload.deletedText}"`);
      }
      if (payload.insertedText) {
        summaryParts.push(`Insert "${payload.insertedText}"`);
      }

      void fetch(`/api/documents/${documentId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "SUGGESTION",
          quote: payload.quote,
          body: summaryParts.join(" · ") || "Suggested edit",
          suggestionId: payload.suggestionId,
          insertedText: payload.insertedText,
          deletedText: payload.deletedText,
        }),
      })
        .then((res) => {
          if (res.ok) {
            void refreshComments();
          }
        })
        .catch(() => undefined);
    }, 450);

    suggestionTimersRef.current.set(payload.suggestionId, timer);
  }

  async function handleCreateComment(body: string, quote: string) {
    const response = await fetch(`/api/documents/${documentId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "COMMENT",
        quote,
        body,
      }),
    });

    const payload = (await response.json().catch(() => ({}))) as {
      comment?: DocumentCommentRecord;
      error?: string;
    };

    if (!response.ok || !payload.comment) {
      toast.error(payload.error ?? "Failed to post comment.");
      return;
    }

    // Anchor inline highlight mark inside CRDT doc if editor has active selection
    const currentEditor = editorRef.current;
    if (currentEditor && canEdit && quote) {
      const { from, to } = currentEditor.state.selection;
      if (from < to) {
        currentEditor
          .chain()
          .focus()
          .setMark("commentHighlight", { commentId: payload.comment.id })
          .run();
      }
    }

    setSelectedQuote("");
    setActiveCommentId(payload.comment.id);
    await refreshComments();
    toast.success("Comment added");
  }

  async function handleReplyComment(commentId: string, body: string) {
    const response = await fetch(
      `/api/documents/${documentId}/comments/${commentId}/replies`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      },
    );

    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      toast.error(payload.error ?? "Failed to post reply.");
      return;
    }

    await refreshComments();
  }

  async function handleUpdateCommentStatus(
    commentId: string,
    status: CommentStatus,
  ) {
    const response = await fetch(
      `/api/documents/${documentId}/comments/${commentId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      },
    );

    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      toast.error(payload.error ?? "Failed to update thread.");
      return;
    }

    if (status === "RESOLVED" && editorRef.current && canEdit) {
      clearCommentHighlight(editorRef.current, commentId);
    }

    await refreshComments();
    toast.success(
      status === "RESOLVED" ? "Comment resolved" : "Comment reopened",
    );
  }

  async function handleDeleteComment(commentId: string) {
    const response = await fetch(
      `/api/documents/${documentId}/comments/${commentId}`,
      { method: "DELETE" },
    );

    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      toast.error(payload.error ?? "Failed to delete thread.");
      return;
    }

    if (editorRef.current && canEdit) {
      clearCommentHighlight(editorRef.current, commentId);
    }

    await refreshComments();
    toast.success("Thread deleted");
  }

  async function handleDecideSuggestion(
    comment: DocumentCommentRecord,
    decision: SuggestionResolution,
  ) {
    if (!canEdit) {
      return;
    }

    if (editorRef.current && comment.suggestionId) {
      applySuggestionDecision(editorRef.current, comment.suggestionId, decision);
    }

    const response = await fetch(
      `/api/documents/${documentId}/comments/${comment.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "RESOLVED",
          resolution: decision,
        }),
      },
    );

    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      toast.error(payload.error ?? "Failed to apply suggestion decision.");
      return;
    }

    await refreshComments();
    toast.success(
      decision === "ACCEPTED" ? "Suggestion accepted" : "Suggestion rejected",
    );
  }

  useEffect(() => {
    if (!exportMenuOpen) {
      return;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setExportMenuOpen(false);
      }
    }
    function onWindowClick() {
      setExportMenuOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("click", onWindowClick);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("click", onWindowClick);
    };
  }, [exportMenuOpen]);

  const handlePrintPdf = () => {
    setExportMenuOpen(false);
    const previousTitle = window.document.title;
    window.document.title = title.trim() || "Untitled Document";
    window.print();
    setTimeout(() => {
      window.document.title = previousTitle;
    }, 300);
  };

  const handleExportPdf = async () => {
    setExportMenuOpen(false);
    if (exportingPdf) {
      return;
    }
    setExportingPdf(true);
    try {
      await providerRef.current?.flushNow();
      const response = await fetch(`/api/documents/${documentId}/export?format=pdf`, {
        cache: "no-store",
      });
      if (!response.ok) {
        const errPayload = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        toast.error(errPayload.error ?? "Failed to export PDF.");
        return;
      }

      const blob = await response.blob();
      const filename = sanitizeDownloadFilename(
        title || "Untitled Document",
        "pdf",
      );
      const url = URL.createObjectURL(blob);
      const anchor = window.document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      window.document.body.appendChild(anchor);
      anchor.click();
      window.document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success(`Exported ${filename}`);
    } catch {
      toast.error("Failed to download PDF file.");
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportMarkdown = () => {
    setExportMenuOpen(false);
    const liveHtml = editorRef.current?.getHTML() ?? doc?.content ?? "<p></p>";
    const md = htmlToMarkdown(title || "Untitled Document", liveHtml);
    const filename = sanitizeDownloadFilename(
      title || "Untitled Document",
      "md",
    );
    triggerFileDownload(filename, md, "text/markdown;charset=utf-8");
    toast.success(`Exported ${filename}`);
  };

  useEffect(() => {
    const onPaletteExport = (event: Event) => {
      const detail = (event as CustomEvent<"md" | "pdf">).detail;
      if (detail === "md") {
        handleExportMarkdown();
      } else if (detail === "pdf") {
        void handleExportPdf();
      }
    };
    window.addEventListener("dogollab:palette-export", onPaletteExport);
    return () =>
      window.removeEventListener("dogollab:palette-export", onPaletteExport);
  });

  const handleExportHtml = () => {
    setExportMenuOpen(false);
    const liveHtml = editorRef.current?.getHTML() ?? doc?.content ?? "<p></p>";
    const htmlDoc = buildStandaloneHtml(
      title || "Untitled Document",
      liveHtml,
    );
    const filename = sanitizeDownloadFilename(
      title || "Untitled Document",
      "html",
    );
    triggerFileDownload(filename, htmlDoc, "text/html;charset=utf-8");
    toast.success(`Exported ${filename}`);
  };

  const handleToggleFocusMode = useCallback(() => {
    setFocusMode((prev) => {
      const next = !prev;
      trackEngagementEvent({
        event: "focus_mode_toggled",
        feature: "outlineAndFocus",
        documentId,
        metadata: { enabled: next },
      });
      return next;
    });
  }, [documentId]);

  const handleJumpToHeading = useCallback(
    (heading: DocumentHeading) => {
      const editor = editorRef.current;
      if (editor && heading.pos !== undefined) {
        const dom = editor.view.nodeDOM(heading.pos);
        if (dom instanceof HTMLElement) {
          dom.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        if (editor.isEditable) {
          editor.chain().focus().setTextSelection(heading.pos + 1).run();
        }
      }
      trackEngagementEvent({
        event: "outline_jumped",
        feature: "outlineAndFocus",
        documentId,
        metadata: { headingLevel: heading.level },
      });
    },
    [documentId],
  );

  useEffect(() => {
    if (!focusMode) {
      return;
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setFocusMode(false);
      }
    }
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [focusMode]);

  const openThreadCount = useMemo(
    () => comments.filter((c) => c.status === "OPEN").length,
    [comments],
  );

  const buildEditorPaletteActions = (): CommandPaletteAction[] => {
    const actions: CommandPaletteAction[] = [
      {
        id: "back-dashboard",
        label: "Back to Workspace Dashboard",
        description: "Return to your document list",
        group: "Navigate",
        onSelect: () => router.push("/dashboard"),
      },
    ];

    if (!doc || loadError) {
      return actions;
    }

    if (featureFlags.outlineAndFocus) {
      actions.push(
        {
          id: "toggle-outline",
          label: outlineOpen ? "Hide Document Outline" : "Show Document Outline",
          description: "Jump across headings in this document",
          onSelect: () => setOutlineOpen((prev) => !prev),
        },
        {
          id: "toggle-focus-mode",
          label: focusMode ? "Exit Focus Mode" : "Enter Focus Mode",
          description: "Minimize chrome for calm deep writing",
          shortcut: "Esc",
          onSelect: () => handleToggleFocusMode(),
        },
      );
    }

    actions.push(
      {
        id: "toggle-comments",
        label: commentsOpen ? "Hide Comments Sidebar" : "Show Comments Sidebar",
        description: `${openThreadCount} open thread${openThreadCount === 1 ? "" : "s"}`,
        onSelect: () => setCommentsOpen((prev) => !prev),
      },
      {
        id: "open-history",
        label: "Open Version History",
        description: "Review snapshots or restore an earlier revision",
        onSelect: () => setHistoryOpen(true),
      },
    );

    if (canEdit) {
      actions.push({
        id: "switch-editor-mode",
        label:
          editorMode === "editing"
            ? "Switch to Suggesting Mode"
            : "Switch to Editing Mode",
        description: "Toggle direct editing vs. reviewable suggestions",
        onSelect: () =>
          setEditorMode((prev) =>
            prev === "editing" ? "suggesting" : "editing",
          ),
      });
    }

    if (canExport) {
      actions.push(
        {
          id: "export-markdown",
          label: "Export as Markdown (.md)",
          onSelect: () => {
            window.dispatchEvent(
              new CustomEvent("dogollab:palette-export", { detail: "md" }),
            );
          },
        },
        {
          id: "export-pdf",
          label: "Export / Print as PDF",
          onSelect: () => {
            window.dispatchEvent(
              new CustomEvent("dogollab:palette-export", { detail: "pdf" }),
            );
          },
        },
      );
    }

    if (canManageShares) {
      actions.push({
        id: "open-share",
        label: "Share & Manage Permissions",
        onSelect: () => setShareOpen(true),
      });
    }

    return actions;
  };

  const editorPaletteActions = buildEditorPaletteActions();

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
      {focusMode && (
        <div className="no-print fixed right-4 top-4 z-40 flex items-center gap-2 rounded-full border border-[#E3E6F0] bg-white/95 px-3 py-1.5 text-xs font-medium text-[#0E152B] shadow-md backdrop-blur-xs">
          <span className="h-2 w-2 rounded-full bg-[#625efd]" aria-hidden="true" />
          <span>Focus Mode</span>
          <span className="text-[#5B6275]">{formatReadingTime(stats.words)}</span>
          <button
            type="button"
            onClick={handleToggleFocusMode}
            className="inline-flex items-center gap-1 rounded-full bg-[#F7F8FC] px-2 py-0.5 text-[11px] font-medium text-[#5B6275] transition-colors hover:bg-[#625efd]/10 hover:text-[#625efd]"
          >
            <Minimize2 className="h-3 w-3" />
            Exit (Esc)
          </button>
        </div>
      )}

      {!focusMode && (
      <header className="no-print sticky top-0 z-30 border-b border-[#E3E6F0] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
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

                {(accessLevel === "VIEWER" ||
                  accessLevel === "COMMENTER" ||
                  accessLevel === "SUGGESTER" ||
                  accessLevel === "ADMIN") && (
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                      accessLevel === "ADMIN"
                        ? "border-[#625efd]/25 bg-[#625efd]/10 text-[#625efd]"
                        : accessLevel === "SUGGESTER"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : accessLevel === "COMMENTER"
                            ? "border-violet-200 bg-violet-50 text-violet-700"
                            : "border-amber-200 bg-amber-50 text-amber-700"
                    }`}
                  >
                    {accessLevel === "VIEWER" && <Eye className="h-3 w-3" />}
                    {formatRoleLabel(accessLevel)}
                  </span>
                )}

                {canEdit && doc.docType !== "PDF" && editorMode === "suggesting" && (
                  <span className="hidden shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 sm:inline-flex">
                    <GitPullRequest className="h-3 w-3" />
                    Suggesting
                  </span>
                )}

                {doc.docType === "PDF" && (
                  <span className="hidden shrink-0 items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700 sm:inline-flex">
                    PDF{doc.pdfPageCount ? ` · ${doc.pdfPageCount}p` : ""}
                  </span>
                )}
              </div>
            ) : (
              <span className="text-sm font-semibold text-[#0E152B]">
                Dogollab Document
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {featureFlags.commandMenu && (
              <CommandPalette
                actions={editorPaletteActions}
                triggerLabel="Commands"
              />
            )}

            {doc && !loadError && (
              <div className="flex items-center gap-1.5">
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
                        : "Sync failed"}
                    </>
                  )}
                </div>

                {(connectionStatus === "error" ||
                  connectionStatus === "offline") && (
                  <button
                    type="button"
                    onClick={() => void handleRefreshSync()}
                    disabled={retryingSync}
                    title="Retry live sync connection"
                    className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-700 transition-colors duration-150 hover:bg-red-50 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${retryingSync ? "animate-spin" : ""}`}
                    />
                    Refresh
                  </button>
                )}
              </div>
            )}

            {doc && !loadError && uniqueActivePeers.length > 0 && (
              <div
                className="hidden items-center gap-1.5 rounded-full border border-[#E3E6F0] bg-[#F7F8FC] px-2 py-1 lg:flex"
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

            {doc && !loadError && featureFlags.outlineAndFocus && (
              <button
                type="button"
                onClick={() => setOutlineOpen((prev) => !prev)}
                aria-pressed={outlineOpen}
                title="Toggle document outline"
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[13px] font-medium transition-colors duration-150 ${
                  outlineOpen
                    ? "border-[#625efd]/35 bg-[#625efd]/10 text-[#625efd]"
                    : "border-[#E3E6F0] bg-white text-[#0E152B] hover:border-[#625efd]/40 hover:text-[#625efd]"
                }`}
              >
                <ListTree className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Outline</span>
                {headings.length > 0 && (
                  <span className="rounded-full bg-[#F7F8FC] px-1.5 py-0.2 text-[10px] font-semibold text-[#5B6275]">
                    {headings.length}
                  </span>
                )}
              </button>
            )}

            {doc && !loadError && featureFlags.outlineAndFocus && (
              <button
                type="button"
                onClick={handleToggleFocusMode}
                title="Enter distraction-free focus mode"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E3E6F0] bg-white px-2.5 py-1.5 text-[13px] font-medium text-[#0E152B] transition-colors duration-150 hover:border-[#625efd]/40 hover:text-[#625efd]"
              >
                <Maximize2 className="h-3.5 w-3.5 text-[#5B6275]" />
                <span className="hidden xl:inline">Focus</span>
              </button>
            )}

            {doc && !loadError && (
              <button
                type="button"
                onClick={() => setHistoryOpen(true)}
                title="Version history"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E3E6F0] bg-white px-2.5 py-1.5 text-[13px] font-medium text-[#0E152B] transition-colors duration-150 hover:border-[#625efd]/40 hover:text-[#625efd]"
              >
                <History className="h-3.5 w-3.5 text-[#5B6275]" />
                <span className="hidden md:inline">History</span>
              </button>
            )}

            {doc && !loadError && canExport && (
              <div
                className="relative"
                onClick={(event) => event.stopPropagation()}
              >
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={exportMenuOpen}
                  onClick={() => setExportMenuOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E3E6F0] bg-white px-2.5 py-1.5 text-[13px] font-medium text-[#0E152B] transition-colors duration-150 hover:border-[#625efd]/40 hover:text-[#625efd]"
                >
                  <Download className="h-3.5 w-3.5 text-[#5B6275]" />
                  <span className="hidden md:inline">Export</span>
                  <ChevronDown className="h-3 w-3 text-[#5B6275]" />
                </button>

                {exportMenuOpen && (
                  <div
                    role="menu"
                    className="animate-modal-in absolute right-0 z-40 mt-1.5 w-52 overflow-hidden rounded-xl border border-[#E3E6F0] bg-white p-1.5 shadow-lg"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      disabled={exportingPdf}
                      onClick={() => void handleExportPdf()}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#0E152B] transition-colors hover:bg-[#F7F8FC] hover:text-[#625efd] disabled:opacity-50"
                    >
                      <FileDown className="h-3.5 w-3.5 text-[#625efd]" />
                      <div>
                        <p>{exportingPdf ? "Building PDF..." : "Export as PDF"}</p>
                        <p className="text-[10px] font-normal text-[#5B6275]">
                          Download flattened .pdf file
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={handlePrintPdf}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#0E152B] transition-colors hover:bg-[#F7F8FC] hover:text-[#625efd]"
                    >
                      <Printer className="h-3.5 w-3.5 text-[#5B6275]" />
                      <div>
                        <p>Print / Save Dialog</p>
                        <p className="text-[10px] font-normal text-[#5B6275]">
                          System print preview
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleExportMarkdown}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#0E152B] transition-colors hover:bg-[#F7F8FC] hover:text-[#625efd]"
                    >
                      <FileDown className="h-3.5 w-3.5 text-sky-600" />
                      <div>
                        <p>Export as Markdown</p>
                        <p className="text-[10px] font-normal text-[#5B6275]">
                          Download .md file
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleExportHtml}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#0E152B] transition-colors hover:bg-[#F7F8FC] hover:text-[#625efd]"
                    >
                      <FileCode className="h-3.5 w-3.5 text-emerald-600" />
                      <div>
                        <p>Export as HTML</p>
                        <p className="text-[10px] font-normal text-[#5B6275]">
                          Standalone web document
                        </p>
                      </div>
                    </button>
                  </div>
                )}
              </div>
            )}

            {doc && !loadError && (
              <button
                type="button"
                onClick={() => setCommentsOpen((prev) => !prev)}
                aria-pressed={commentsOpen}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[13px] font-medium transition-colors duration-150 ${
                  commentsOpen
                    ? "border-[#625efd]/35 bg-[#625efd]/10 text-[#625efd]"
                    : "border-[#E3E6F0] bg-white text-[#0E152B] hover:border-[#625efd]/40 hover:text-[#625efd]"
                }`}
              >
                <MessageSquareText className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Comments</span>
                {openThreadCount > 0 && (
                  <span className="rounded-full bg-[#625efd] px-1.5 py-0.2 text-[10px] font-semibold text-white">
                    {openThreadCount}
                  </span>
                )}
              </button>
            )}

            {doc && !loadError && !canManageShares && (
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

            {doc && !loadError && canManageShares && (
              <button
                type="button"
                onClick={() => setShareOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#625efd] px-3 py-1.5 text-[13px] font-medium text-white shadow-xs shadow-[#625efd]/25 transition-colors duration-150 hover:bg-[#514ce8]"
              >
                <Share2 className="h-3.5 w-3.5" />
                Share
              </button>
            )}

            {featureFlags.activityInbox && <ActivityInboxButton />}

            <NavbarAuth activeUser={activeUser} />
          </div>
        </div>
      </header>
      )}

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        <div className="flex flex-col items-start justify-center gap-6 lg:flex-row">
          {doc && !loading && !loadError && !focusMode && featureFlags.outlineAndFocus && (
            <DocumentOutlinePanel
              open={outlineOpen}
              headings={headings}
              onClose={() => setOutlineOpen(false)}
              onJumpToHeading={handleJumpToHeading}
            />
          )}
          <div className="w-full max-w-3xl min-w-0 flex-1">
            {connectionStatus === "error" && !loadError && (
              <div
                role="alert"
                className="no-print mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-900"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
                  <span>
                    Live sync failed to connect. Your recent edits are preserved
                    locally—refresh to reconnect and merge.
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleRefreshSync()}
                    disabled={retryingSync}
                    className="inline-flex items-center gap-1 rounded-lg bg-red-700 px-3 py-1 font-medium text-white transition-colors hover:bg-red-800 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${retryingSync ? "animate-spin" : ""}`}
                    />
                    Refresh sync
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleFullReload()}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-300 bg-white px-2.5 py-1 font-medium text-red-800 transition-colors hover:bg-red-100"
                  >
                    Reload page data
                  </button>
                </div>
              </div>
            )}

            {connectionStatus === "offline" && !loadError && (
              <div
                role="status"
                className="no-print mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900"
              >
                <div className="flex items-center gap-2">
                  <WifiOff className="h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    You are offline. Keep editing—changes will merge
                    automatically when connection returns.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleRefreshSync()}
                  disabled={retryingSync}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-900 px-2.5 py-1 font-medium text-white hover:bg-amber-800 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${retryingSync ? "animate-spin" : ""}`}
                  />
                  Refresh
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
                <p className="mt-1 text-sm text-[#5B6275]">
                  {loadError.message}
                </p>
                <Link
                  href="/dashboard"
                  className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#625efd] px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#514ce8]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to documents
                </Link>
              </div>
            ) : doc && provider ? (
              <>
                <div className="dogollab-print-only mb-6 border-b border-[#E3E6F0] pb-4">
                  <h1 className="font-serif text-4xl tracking-tight text-[#0E152B]">
                    {title || "Untitled Document"}
                  </h1>
                  <p className="mt-1 text-xs text-[#5B6275]">
                    {doc.owner.name} &middot; {stats.words} words
                  </p>
                </div>

                {doc.docType === "PDF" && (
                  <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E3E6F0] bg-white px-3 py-2">
                    <div
                      role="tablist"
                      aria-label="PDF workspace view"
                      className="inline-flex items-center gap-1 rounded-lg bg-[#F7F8FC] p-1"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={pdfViewMode === "pdf"}
                        onClick={() => setPdfViewMode("pdf")}
                        className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                          pdfViewMode === "pdf"
                            ? "bg-white text-[#625efd] shadow-2xs"
                            : "text-[#5B6275] hover:text-[#0E152B]"
                        }`}
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Collaborative PDF Canvas
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={pdfViewMode === "text"}
                        onClick={() => setPdfViewMode("text")}
                        className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                          pdfViewMode === "text"
                            ? "bg-white text-[#625efd] shadow-2xs"
                            : "text-[#5B6275] hover:text-[#0E152B]"
                        }`}
                      >
                        Extracted Text View
                      </button>
                    </div>
                    <span className="text-[11px] text-[#5B6275]">
                      Live CRDT annotations sync automatically &amp; flatten on PDF export
                    </span>
                  </div>
                )}

                {doc.docType === "PDF" && pdfViewMode === "pdf" ? (
                  <PdfCollaborativeEditor
                    documentId={doc.id}
                    provider={provider}
                    canWrite={canEdit || canSuggest}
                    canExport={canExport}
                    peers={uniqueActivePeers}
                    onExportPdf={() => void handleExportPdf()}
                  />
                ) : (
                  <TiptapEditor
                    provider={provider}
                    canDirectEdit={canEdit}
                    canSuggest={canSuggest}
                    canComment={canComment}
                    editorMode={editorMode}
                    onEditorModeChange={setEditorMode}
                    seedHtml={seedHtml}
                    onSeedCompleted={() => setSeedHtml(null)}
                    onStatsChange={setStats}
                    onHeadingsChange={setHeadings}
                    onRegisterHtmlGetter={(getter) => {
                      provider.setHtmlGetter(getter);
                    }}
                    onEditorReady={(editorInstance) => {
                      editorRef.current = editorInstance;
                    }}
                    onRequestComment={handleRequestComment}
                    onCommentMarkClicked={handleCommentMarkClicked}
                    onSuggestionTouched={handleSuggestionTouched}
                  />
                )}
              </>
            ) : null}
          </div>

          {doc && !loading && !loadError && !focusMode && (
            <CommentsSidebar
              open={commentsOpen}
              comments={comments}
              activeUser={activeUser}
              canComment={canComment}
              canEdit={canEdit}
              selectedQuote={selectedQuote}
              activeCommentId={activeCommentId}
              onClose={() => setCommentsOpen(false)}
              onClearQuote={() => setSelectedQuote("")}
              onCreateComment={handleCreateComment}
              onReplyComment={handleReplyComment}
              onUpdateStatus={handleUpdateCommentStatus}
              onDeleteComment={handleDeleteComment}
              onDecideSuggestion={handleDecideSuggestion}
            />
          )}
        </div>
      </main>

      {doc && !loading && !loadError && !focusMode && (
        <footer className="no-print border-t border-[#E3E6F0] bg-white/80">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs text-[#5B6275] sm:px-6">
            <div className="flex items-center gap-3">
              <span>
                {stats.words} {stats.words === 1 ? "word" : "words"}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {stats.chars} {stats.chars === 1 ? "character" : "characters"}
              </span>
              {featureFlags.outlineAndFocus && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{formatReadingTime(stats.words)}</span>
                </>
              )}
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

      {doc && canManageShares && (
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

      {doc && !loadError && historyOpen && (
        <VersionHistoryModal
          open={historyOpen}
          documentId={doc.id}
          canEdit={capabilities.canManageVersions}
          currentTitle={title || doc.title}
          getCurrentHtml={() =>
            editorRef.current?.getHTML() ?? doc.content ?? "<p></p>"
          }
          onClose={() => setHistoryOpen(false)}
          onRestored={handleFullReload}
        />
      )}
    </div>
  );
}
