"use client";

import { motion } from "framer-motion";
import {
  FileText,
  FileUp,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { formatRelativeTime, getInitials } from "@/lib/format";
import { getFeatureFlags } from "@/lib/feature-flags";
import { formatRoleLabel } from "@/lib/permissions";
import { DOCUMENT_TEMPLATES, type DocumentTemplate } from "@/lib/templates";
import type {
  DocumentSummaryRecord,
  SharedDocumentRecord,
  UserSummary,
} from "@/types/dogollab";
import { ActivityInboxButton } from "./ActivityInboxButton";
import { CommandPalette, type CommandPaletteAction } from "./CommandPalette";
import {
  DashboardBannerSvgs,
  DocumentCardAccentSvg,
  EmptyDocsIllustration,
  EmptySharedIllustration,
} from "./DashboardSvgDecor";
import { DeleteConfirmModal } from "./DeleteConfirmModal";
import { ImportFileModal } from "./ImportFileModal";
import { NavbarAuth } from "./NavbarAuth";
import { StarterTemplatesStrip } from "./StarterTemplatesStrip";
import { useToast } from "./ToastProvider";

interface DashboardClientProps {
  activeUser: UserSummary;
  initialOwned: DocumentSummaryRecord[];
  initialShared: SharedDocumentRecord[];
  initialImportOpen?: boolean;
}

export function DashboardClient({
  activeUser,
  initialOwned,
  initialShared,
  initialImportOpen = false,
}: DashboardClientProps) {
  const router = useRouter();
  const toast = useToast();

  const [owned, setOwned] = useState<DocumentSummaryRecord[]>(initialOwned);
  const [shared, setShared] = useState<SharedDocumentRecord[]>(initialShared);
  const [searchQuery, setSearchQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [creatingTemplateId, setCreatingTemplateId] = useState<string | null>(
    null,
  );
  const [importOpen, setImportOpen] = useState(initialImportOpen);
  const [deleteTarget, setDeleteTarget] =
    useState<DocumentSummaryRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const featureFlags = useMemo(() => getFeatureFlags(), []);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredOwned = useMemo(
    () =>
      normalizedQuery
        ? owned.filter((doc) =>
            doc.title.toLowerCase().includes(normalizedQuery),
          )
        : owned,
    [owned, normalizedQuery],
  );

  const filteredShared = useMemo(
    () =>
      normalizedQuery
        ? shared.filter((doc) =>
            doc.title.toLowerCase().includes(normalizedQuery),
          )
        : shared,
    [shared, normalizedQuery],
  );

  const pinnedDocs = useMemo(() => {
    const ownedPinned = filteredOwned
      .filter((doc) => doc.pinned)
      .map((doc) => ({ doc, roleLabel: "Owner" }));
    const sharedPinned = filteredShared
      .filter((doc) => doc.pinned)
      .map((doc) => ({ doc, roleLabel: formatRoleLabel(doc.role) }));
    return [...ownedPinned, ...sharedPinned];
  }, [filteredOwned, filteredShared]);

  const paletteDocs = useMemo(
    () => [
      ...owned.map((doc) => ({
        id: doc.id,
        title: doc.title,
        updatedAt: doc.updatedAt,
        roleLabel: "Owner",
      })),
      ...shared.map((doc) => ({
        id: doc.id,
        title: doc.title,
        updatedAt: doc.updatedAt,
        roleLabel: formatRoleLabel(doc.role),
      })),
    ],
    [owned, shared],
  );

  const paletteActions: CommandPaletteAction[] = (() => {
    const actions: CommandPaletteAction[] = [
      {
        id: "new-blank-doc",
        label: "Create blank document",
        description: "Start a fresh collaborative document",
        group: "Create",
        onSelect: () => void handleCreateDocument(),
      },
      {
        id: "new-blank-pdf",
        label: "Create collaborative PDF canvas",
        description: "Open a blank PDF page for live team markup & editing",
        group: "Create",
        onSelect: () => void handleCreateDocument(undefined, "PDF"),
      },
      {
        id: "open-import-modal",
        label: "Import file (.txt, .md, .docx, .pdf)",
        description: "Import a PDF or document into Dogollab",
        group: "Create",
        onSelect: () => setImportOpen(true),
      },
      {
        id: "open-profile",
        label: "Open Profile & Workspace Stats",
        description: "View account activity, collaborators, and exports",
        group: "Navigate",
        onSelect: () => router.push("/profile"),
      },
    ];

    if (featureFlags.templates) {
      for (const template of DOCUMENT_TEMPLATES) {
        actions.push({
          id: `template-${template.id}`,
          label: `New from template: ${template.name}`,
          description: template.description,
          group: "Templates",
          onSelect: () => void handleCreateDocument(template),
        });
      }
    }

    return actions;
  })();

  async function handleTogglePin(docId: string, currentlyPinned: boolean) {
    const nextPinned = !currentlyPinned;
    setOwned((prev) =>
      prev.map((doc) =>
        doc.id === docId ? { ...doc, pinned: nextPinned } : doc,
      ),
    );
    setShared((prev) =>
      prev.map((doc) =>
        doc.id === docId ? { ...doc, pinned: nextPinned } : doc,
      ),
    );

    try {
      const response = await fetch(`/api/documents/${docId}/pin`, {
        method: nextPinned ? "POST" : "DELETE",
      });
      if (!response.ok) {
        throw new Error("Pin failed");
      }
      toast.success(nextPinned ? "Pinned to top" : "Removed from Pinned");
    } catch {
      setOwned((prev) =>
        prev.map((doc) =>
          doc.id === docId ? { ...doc, pinned: currentlyPinned } : doc,
        ),
      );
      setShared((prev) =>
        prev.map((doc) =>
          doc.id === docId ? { ...doc, pinned: currentlyPinned } : doc,
        ),
      );
      toast.error("Failed to update pin status.");
    }
  }

  async function handleCreateDocument(
    template?: DocumentTemplate,
    docType: "DOCUMENT" | "PDF" = "DOCUMENT",
  ) {
    if (template) {
      setCreatingTemplateId(template.id);
    } else {
      setCreating(true);
    }

    try {
      const response = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          template
            ? { templateId: template.id }
            : docType === "PDF"
              ? { title: "Untitled PDF", docType: "PDF" }
              : { title: "Untitled Document" },
        ),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        document?: { id: string };
        error?: string;
      };

      if (!response.ok || !payload.document?.id) {
        toast.error(payload.error ?? "Failed to create document.");
        return;
      }

      router.push(`/docs/${payload.document.id}`);
    } catch {
      toast.error("Network error while creating document.");
    } finally {
      setCreating(false);
      setCreatingTemplateId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) {
      return;
    }

    setDeleting(true);
    try {
      const response = await fetch(`/api/documents/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        toast.error(payload.error ?? "Failed to delete document.");
        return;
      }

      const deletedTitle = deleteTarget.title;
      setOwned((prev) => prev.filter((doc) => doc.id !== deleteTarget.id));
      setDeleteTarget(null);
      toast.success(`Deleted "${deletedTitle}"`);
    } catch {
      toast.error("Network error while deleting document.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F8FC] text-[#0E152B]">
      <header className="sticky top-0 z-30 border-b border-[#E3E6F0] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-3 rounded-lg transition-opacity duration-150 hover:opacity-80"
          >
            <Image
              src="/dogollab-logo.svg"
              alt="Dogollab logo"
              width={36}
              height={36}
              className="h-9 w-9 object-contain"
            />
            <div>
              <h1 className="text-[15px] font-semibold tracking-tight text-[#0E152B]">
                Dogollab
              </h1>
              <p className="text-xs text-[#5B6275]">Workspace Documents</p>
            </div>
          </Link>

          <div className="flex flex-wrap items-center gap-2.5">
            {featureFlags.commandMenu && (
              <CommandPalette
                actions={paletteActions}
                docs={paletteDocs}
                triggerLabel="Search"
              />
            )}

            <button
              type="button"
              onClick={() => void handleCreateDocument()}
              disabled={creating}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#625efd] px-3.5 py-2 text-[13px] font-medium text-white shadow-xs shadow-[#625efd]/25 transition-colors duration-150 hover:bg-[#514ce8] disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              {creating ? "Creating..." : "New Document"}
            </button>

            <button
              type="button"
              onClick={() => void handleCreateDocument(undefined, "PDF")}
              disabled={creating}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2 text-[13px] font-medium text-rose-700 transition-colors duration-150 hover:bg-rose-100/70 disabled:opacity-50"
            >
              <FileText className="h-3.5 w-3.5" />
              New PDF
            </button>

            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E3E6F0] bg-white px-3.5 py-2 text-[13px] font-medium text-[#0E152B] transition-colors duration-150 hover:border-[#D1D5DB] hover:bg-neutral-50"
            >
              <FileUp className="h-3.5 w-3.5 text-[#5B6275]" />
              Import File
            </button>

            <div className="hidden h-5 w-px bg-[#E3E6F0] sm:block" />

            {featureFlags.activityInbox && <ActivityInboxButton />}

            <NavbarAuth activeUser={activeUser} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6">
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden rounded-2xl border border-[#E3E6F0] bg-white p-6 shadow-[0_14px_40px_-24px_rgba(98,94,253,0.22)] sm:p-7"
        >
          <DashboardBannerSvgs />

          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#625efd]/20 bg-[#625efd]/8 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#625efd]">
                <Sparkles className="h-3 w-3" />
                Live Workspace
              </span>
              <h2 className="mt-2.5 font-serif text-3xl tracking-[-0.02em] text-[#0E152B] sm:text-4xl">
                Ready to write,{" "}
                <span className="italic text-[#625efd]">
                  {activeUser.name.split(" ")[0]}?
                </span>
              </h2>
              <p className="mt-1.5 text-sm text-[#5B6275]">
                Start a blank page, import a file, or jump into a shared doc
                with teammates.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative w-full sm:w-72">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5B6275]"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search documents by title..."
                  aria-label="Search documents by title"
                  className="w-full rounded-lg border border-[#E3E6F0] bg-[#F7F8FC] py-2 pl-9 pr-9 text-sm text-[#0E152B] placeholder-[#9CA3AF] transition-colors duration-150 focus:border-[#625efd] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#625efd]/20"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-[#5B6275] transition-colors duration-150 hover:bg-neutral-100 hover:text-[#0E152B]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <span className="inline-flex shrink-0 items-center justify-center rounded-lg border border-[#E3E6F0] bg-[#F7F8FC] px-3 py-2 text-xs font-medium text-[#5B6275]">
                {filteredOwned.length + filteredShared.length} accessible{" "}
                {filteredOwned.length + filteredShared.length === 1
                  ? "doc"
                  : "docs"}
              </span>
            </div>
          </div>
        </motion.section>

        {featureFlags.templates && (
          <StarterTemplatesStrip
            creatingTemplateId={creatingTemplateId}
            creatingBlank={creating}
            onSelectTemplate={(template) => void handleCreateDocument(template)}
            onStartBlank={() => void handleCreateDocument()}
          />
        )}

        {featureFlags.pinnedDocs && pinnedDocs.length > 0 && (
          <section aria-labelledby="pinned-documents-heading">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Star
                  className="h-3.5 w-3.5 fill-amber-400 text-amber-500"
                  aria-hidden="true"
                />
                <h2
                  id="pinned-documents-heading"
                  className="text-sm font-semibold text-[#0E152B]"
                >
                  Pinned
                </h2>
              </div>
              <span className="text-xs text-[#5B6275]">
                {pinnedDocs.length}{" "}
                {pinnedDocs.length === 1 ? "document" : "documents"}
              </span>
            </div>

            <div className="mt-3 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {pinnedDocs.map(({ doc, roleLabel }) => (
                <div
                  key={`pinned-${doc.id}`}
                  className="group relative flex flex-col justify-between overflow-hidden rounded-xl border border-amber-200/80 bg-white p-4 transition-all duration-150 hover:-translate-y-0.5 hover:border-[#625efd]/40 hover:shadow-md hover:shadow-[#625efd]/5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/docs/${doc.id}`}
                      className="min-w-0 flex-1"
                    >
                      <h3 className="truncate text-sm font-semibold text-[#0E152B] transition-colors group-hover:text-[#625efd]">
                        {doc.title}
                      </h3>
                      {doc.excerpt && (
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#5B6275]">
                          {doc.excerpt}
                        </p>
                      )}
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleTogglePin(doc.id, true)}
                      aria-label={`Unpin ${doc.title}`}
                      aria-pressed={true}
                      title="Unpin document"
                      className="shrink-0 rounded-lg p-1.5 text-amber-500 transition-colors hover:bg-amber-50"
                    >
                      <Star className="h-4 w-4 fill-amber-400" />
                    </button>
                  </div>
                  <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[#F3F4F6] pt-2.5 text-[11px] text-[#5B6275]">
                    <span>{formatRelativeTime(doc.updatedAt)}</span>
                    <span className="rounded-full border border-[#E3E6F0] bg-[#F7F8FC] px-2 py-0.5 font-medium text-[#0E152B]">
                      {roleLabel}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <section aria-labelledby="my-documents-heading">
          <div className="flex items-center justify-between">
            <h2
              id="my-documents-heading"
              className="text-sm font-semibold text-[#0E152B]"
            >
              My Documents
            </h2>
            <span className="text-xs text-[#5B6275]">
              {filteredOwned.length}{" "}
              {filteredOwned.length === 1 ? "document" : "documents"}
            </span>
          </div>

          {filteredOwned.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-[#E3E6F0] bg-white px-6 py-12 text-center">
              <EmptyDocsIllustration />
              <p className="mt-3 text-sm font-medium text-[#0E152B]">
                {normalizedQuery
                  ? `No documents match "${searchQuery.trim()}"`
                  : "No documents yet"}
              </p>
              <p className="mt-1 text-xs text-[#5B6275]">
                {normalizedQuery
                  ? "Try clearing your search or create a new document."
                  : "Create a blank document, PDF canvas, or import a .txt, .md, .docx, or .pdf file."}
              </p>
              {!normalizedQuery && (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCreateDocument()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#625efd] px-3 py-1.5 text-xs font-medium text-white transition-colors duration-150 hover:bg-[#514ce8]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    New Document
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E3E6F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0E152B] transition-colors duration-150 hover:bg-neutral-50"
                  >
                    <FileUp className="h-3.5 w-3.5 text-[#5B6275]" />
                    Import File
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-4 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredOwned.map((doc, idx) => (
                <motion.div
                  key={doc.id}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.35,
                    delay: Math.min(idx * 0.04, 0.24),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="group relative flex flex-col justify-between overflow-hidden rounded-xl border border-[#E3E6F0] bg-white p-5 transition-all duration-150 hover:-translate-y-0.5 hover:border-[#625efd]/35 hover:shadow-md hover:shadow-[#625efd]/5"
                >
                  <DocumentCardAccentSvg seed={doc.id} />
                  <div className="relative flex items-start justify-between gap-3">
                    <Link
                      href={`/docs/${doc.id}`}
                      className="flex min-w-0 flex-1 items-start gap-3"
                    >
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E3E6F0] bg-[#F7F8FC] text-[#625efd]">
                        <FileText className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold text-[#0E152B] transition-colors duration-150 group-hover:text-[#625efd]">
                          {doc.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-[#5B6275]">
                          Owner: {doc.owner.name}
                        </p>
                        {doc.excerpt && (
                          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#5B6275]/90">
                            {doc.excerpt}
                          </p>
                        )}
                      </div>
                    </Link>

                    <div className="flex shrink-0 items-center gap-0.5">
                      {featureFlags.pinnedDocs && (
                        <button
                          type="button"
                          onClick={() =>
                            void handleTogglePin(doc.id, Boolean(doc.pinned))
                          }
                          aria-label={
                            doc.pinned ? `Unpin ${doc.title}` : `Pin ${doc.title}`
                          }
                          aria-pressed={Boolean(doc.pinned)}
                          title={doc.pinned ? "Unpin document" : "Pin to top"}
                          className={`rounded-lg p-1.5 transition-colors duration-150 ${
                            doc.pinned
                              ? "text-amber-500 hover:bg-amber-50"
                              : "text-[#9CA3AF] hover:bg-amber-50 hover:text-amber-500"
                          }`}
                        >
                          <Star
                            className={`h-4 w-4 ${doc.pinned ? "fill-amber-400" : ""}`}
                          />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(doc)}
                        aria-label={`Delete ${doc.title}`}
                        title="Delete document"
                        className="rounded-lg p-1.5 text-[#9CA3AF] transition-colors duration-150 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#F3F4F6] pt-3">
                    <span className="text-xs text-[#5B6275]">
                      {formatRelativeTime(doc.updatedAt)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {doc.shares.length > 0 && (
                        <div
                          className="flex -space-x-1.5"
                          title={`Shared with ${doc.shares.length}`}
                        >
                          {doc.shares.slice(0, 3).map((share) => (
                            <span
                              key={share.id}
                              className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-white bg-[#F7F8FC] text-[9px] font-semibold text-[#0E152B]"
                            >
                              {getInitials(share.user.name)}
                            </span>
                          ))}
                        </div>
                      )}
                      {doc.shareLink && doc.shareLink.access !== "RESTRICTED" && (
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                          {doc.shareLink.access === "LINK_EDIT"
                            ? "Link · Edit"
                            : doc.shareLink.access === "LINK_SUGGEST"
                              ? "Link · Suggest"
                              : doc.shareLink.access === "LINK_COMMENT"
                                ? "Link · Comment"
                                : "Link · View"}
                        </span>
                      )}
                      <span className="rounded-full border border-[#625efd]/20 bg-[#625efd]/10 px-2 py-0.5 text-[11px] font-medium text-[#625efd]">
                        Owner
                      </span>
                      {doc.docType === "PDF" && (
                        <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-medium text-rose-700">
                          PDF{doc.pdfPageCount ? ` · ${doc.pdfPageCount}p` : ""}
                        </span>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </section>

        <section aria-labelledby="shared-documents-heading">
          <div className="flex items-center justify-between">
            <h2
              id="shared-documents-heading"
              className="text-sm font-semibold text-[#0E152B]"
            >
              Shared With Me
            </h2>
            <span className="text-xs text-[#5B6275]">
              {filteredShared.length}{" "}
              {filteredShared.length === 1 ? "document" : "documents"}
            </span>
          </div>

          {filteredShared.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-[#E3E6F0] bg-white px-6 py-10 text-center">
              <EmptySharedIllustration />
              <p className="mt-2.5 text-sm font-medium text-[#0E152B]">
                {normalizedQuery
                  ? `No shared documents match "${searchQuery.trim()}"`
                  : "No shared documents yet"}
              </p>
              <p className="mt-1 text-xs text-[#5B6275]">
                {normalizedQuery
                  ? "Try another keyword."
                  : "Documents shared with your email address will appear here."}
              </p>
            </div>
          ) : (
            <div className="mt-4 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredShared.map((doc, idx) => (
                <motion.div
                  key={doc.id}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.35,
                    delay: Math.min(idx * 0.04, 0.24),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                >
                  <div className="group relative flex h-full flex-col justify-between overflow-hidden rounded-xl border border-[#E3E6F0] bg-white p-5 transition-all duration-150 hover:-translate-y-0.5 hover:border-[#625efd]/35 hover:shadow-md hover:shadow-[#625efd]/5">
                    <DocumentCardAccentSvg seed={doc.id} />
                    <div className="relative flex items-start justify-between gap-2">
                      <Link
                        href={`/docs/${doc.id}`}
                        className="flex min-w-0 flex-1 items-start gap-3"
                      >
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E3E6F0] bg-[#F7F8FC] text-[#5B6275]">
                          <FileText className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-[#0E152B] transition-colors duration-150 group-hover:text-[#625efd]">
                            {doc.title}
                          </h3>
                          <p className="mt-0.5 text-xs text-[#5B6275]">
                            Owner: {doc.owner.name}
                          </p>
                          {doc.excerpt && (
                            <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#5B6275]/90">
                              {doc.excerpt}
                            </p>
                          )}
                        </div>
                      </Link>

                      {featureFlags.pinnedDocs && (
                        <button
                          type="button"
                          onClick={() =>
                            void handleTogglePin(doc.id, Boolean(doc.pinned))
                          }
                          aria-label={
                            doc.pinned ? `Unpin ${doc.title}` : `Pin ${doc.title}`
                          }
                          aria-pressed={Boolean(doc.pinned)}
                          title={doc.pinned ? "Unpin document" : "Pin to top"}
                          className={`shrink-0 rounded-lg p-1.5 transition-colors duration-150 ${
                            doc.pinned
                              ? "text-amber-500 hover:bg-amber-50"
                              : "text-[#9CA3AF] hover:bg-amber-50 hover:text-amber-500"
                          }`}
                        >
                          <Star
                            className={`h-4 w-4 ${doc.pinned ? "fill-amber-400" : ""}`}
                          />
                        </button>
                      )}
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#F3F4F6] pt-3">
                      <span className="text-xs text-[#5B6275]">
                        {formatRelativeTime(doc.updatedAt)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {doc.docType === "PDF" && (
                          <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-medium text-rose-700">
                            PDF{doc.pdfPageCount ? ` · ${doc.pdfPageCount}p` : ""}
                          </span>
                        )}
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                            doc.role === "ADMIN"
                              ? "border-[#625efd]/25 bg-[#625efd]/10 text-[#625efd]"
                              : doc.role === "EDITOR"
                                ? "border-sky-200 bg-sky-50 text-sky-700"
                                : doc.role === "SUGGESTER"
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                  : doc.role === "COMMENTER"
                                    ? "border-violet-200 bg-violet-50 text-violet-700"
                                    : "border-amber-200 bg-amber-50 text-amber-700"
                          }`}
                        >
                          {formatRoleLabel(doc.role)}
                        </span>
                      </div>
                    </div>
                  </div>
                </motion.div>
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

      <DeleteConfirmModal
        open={deleteTarget !== null}
        documentTitle={deleteTarget?.title ?? ""}
        deleting={deleting}
        onCancel={() => {
          if (!deleting) {
            setDeleteTarget(null);
          }
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
