"use client";

import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  Check,
  Copy,
  Download,
  FileText,
  Loader2,
  LogOut,
  Mail,
  MousePointer2,
  Save,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { useState } from "react";
import { getCollaboratorColor } from "@/lib/colors";
import { formatRelativeTime, getInitials } from "@/lib/format";
import type { UserProfileOverview } from "@/services/user.service";
import type { UserSummary } from "@/types/dogollab";
import { DashboardBannerSvgs } from "./DashboardSvgDecor";
import { NavbarAuth } from "./NavbarAuth";
import { useToast } from "./ToastProvider";

interface ProfileClientProps {
  activeUser: UserSummary;
  overview: UserProfileOverview;
}

export function ProfileClient({ activeUser, overview }: ProfileClientProps) {
  const router = useRouter();
  const toast = useToast();

  const [displayName, setDisplayName] = useState(overview.user.name);
  const [savedName, setSavedName] = useState(overview.user.name);
  const [saving, setSaving] = useState(false);
  const [copiedInviteId, setCopiedInviteId] = useState<string | null>(null);

  const caretColor = getCollaboratorColor(overview.user.id);
  const memberSince = new Date(overview.user.createdAt).toLocaleDateString(
    "en-US",
    {
      month: "long",
      year: "numeric",
    },
  );
  const isDirty = displayName.trim() !== savedName;
  const currentUserSummary: UserSummary = {
    ...activeUser,
    name: savedName,
  };

  async function handleSaveName(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = displayName.trim();
    if (!trimmed) {
      toast.error("Display name cannot be empty.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        user?: { name: string };
        error?: string;
      };

      if (!response.ok || !payload.user) {
        toast.error(payload.error ?? "Failed to update display name.");
        return;
      }

      setDisplayName(payload.user.name);
      setSavedName(payload.user.name);
      toast.success("Display name updated");
      router.refresh();
    } catch {
      toast.error("Network error while saving profile.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCopyInviteLink(inviteId: string, token: string) {
    try {
      const url = `${window.location.origin}/share/${token}`;
      await navigator.clipboard.writeText(url);
      setCopiedInviteId(inviteId);
      toast.success("Invite link copied");
      setTimeout(() => {
        setCopiedInviteId((curr) => (curr === inviteId ? null : curr));
      }, 1800);
    } catch {
      toast.error("Could not copy invite link.");
    }
  }

  return (
    <div className="bg-editorial-grid min-h-screen bg-[#F7F8FC] text-[#0E152B]">
      <header className="sticky top-0 z-30 border-b border-[#E3E6F0] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              aria-label="Back to dashboard"
              title="Back to dashboard"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E3E6F0] bg-white text-[#5B6275] transition-colors duration-150 hover:bg-neutral-50 hover:text-[#0E152B]"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>

            <Link
              href="/"
              className="flex items-center gap-2.5 rounded-lg transition-opacity duration-150 hover:opacity-85"
            >
              <Image
                src="/dogollab-logo.svg"
                alt="Dogollab logo"
                width={32}
                height={32}
                className="h-8 w-8 object-contain"
              />
              <div>
                <h1 className="text-[15px] font-semibold tracking-tight text-[#0E152B]">
                  Profile &amp; Account
                </h1>
                <p className="text-xs text-[#5B6275]">Dogollab Workspace</p>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#625efd] px-3.5 py-2 text-[13px] font-medium text-white shadow-xs shadow-[#625efd]/25 transition-colors duration-150 hover:bg-[#514ce8]"
            >
              Open Workspace
            </Link>
            <NavbarAuth activeUser={currentUserSummary} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        {/* Identity & Live Cursor Card */}
        <motion.section
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden rounded-2xl border border-[#E3E6F0] bg-white p-6 shadow-[0_16px_45px_-26px_rgba(98,94,253,0.28)] sm:p-8"
        >
          <DashboardBannerSvgs />

          <div className="relative grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Avatar & Identity Form */}
            <div className="space-y-6 lg:col-span-7">
              <div className="flex flex-wrap items-center gap-4">
                {activeUser.image ? (
                  <Image
                    src={activeUser.image}
                    alt={savedName}
                    width={72}
                    height={72}
                    unoptimized
                    style={{ borderColor: caretColor }}
                    className="h-18 w-18 rounded-full border-[3px] object-cover shadow-sm"
                  />
                ) : (
                  <span
                    style={{
                      borderColor: caretColor,
                      color: caretColor,
                    }}
                    className="flex h-18 w-18 items-center justify-center rounded-full border-[3px] bg-[#F7F8FC] text-xl font-bold"
                  >
                    {getInitials(savedName)}
                  </span>
                )}

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-serif text-3xl tracking-[-0.02em] text-[#0E152B]">
                      {savedName}
                    </h2>
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                      <ShieldCheck className="h-3 w-3" />
                      Google Verified
                    </span>
                  </div>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-[#5B6275]">
                    <Mail className="h-3.5 w-3.5 text-[#625efd]" />
                    {overview.user.email}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-[#5B6275]">
                    <Calendar className="h-3.5 w-3.5 text-[#9CA3AF]" />
                    Member since {memberSince}
                  </p>
                </div>
              </div>

              <form
                onSubmit={handleSaveName}
                className="rounded-xl border border-[#E3E6F0] bg-[#F7F8FC] p-4"
              >
                <label
                  htmlFor="profile-display-name"
                  className="block text-xs font-semibold tracking-wide text-[#0E152B] uppercase"
                >
                  Display name
                </label>
                <p className="mt-0.5 text-xs text-[#5B6275]">
                  Shown to collaborators on shared documents and live cursors.
                </p>
                <div className="mt-3 flex flex-wrap gap-2.5">
                  <input
                    id="profile-display-name"
                    type="text"
                    maxLength={80}
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    disabled={saving}
                    className="min-w-48 flex-1 rounded-lg border border-[#E3E6F0] bg-white px-3 py-2 text-sm text-[#0E152B] transition-colors duration-150 focus:border-[#625efd] focus:outline-none focus:ring-2 focus:ring-[#625efd]/20"
                  />
                  <button
                    type="submit"
                    disabled={saving || !isDirty || !displayName.trim()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#625efd] px-4 py-2 text-sm font-medium text-white shadow-xs shadow-[#625efd]/25 transition-colors duration-150 hover:bg-[#514ce8] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    Save Name
                  </button>
                </div>
              </form>
            </div>

            {/* Live Collaborator Caret Identity Preview */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#E3E6F0] bg-[#F7F8FC] p-5 lg:col-span-5">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#625efd]/20 bg-white px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#625efd]">
                  <Sparkles className="h-3 w-3" />
                  Live Cursor Preview
                </span>
                <p className="mt-2 text-xs leading-relaxed text-[#5B6275]">
                  When editing documents together, teammates see your assigned
                  collaborator color and name badge in real time:
                </p>
              </div>

              <div className="relative my-5 rounded-xl border border-[#E3E6F0] bg-white p-4">
                <p className="text-sm leading-relaxed text-[#0E152B]">
                  Reviewing our launch checklist{" "}
                  <span className="relative inline-flex items-center align-baseline">
                    <span
                      style={{ backgroundColor: caretColor }}
                      className="inline-block h-4 w-0.5 animate-pulse"
                    />
                    <span
                      style={{ backgroundColor: caretColor }}
                      className="ml-0.5 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold text-white shadow-xs"
                    >
                      <MousePointer2 className="h-3 w-3 fill-white" />
                      {displayName.trim() || savedName}
                    </span>
                  </span>{" "}
                  with the team.
                </p>
              </div>

              <div className="flex items-center justify-between text-xs text-[#5B6275]">
                <span>Assigned color</span>
                <span className="inline-flex items-center gap-1.5 font-mono font-medium text-[#0E152B]">
                  <span
                    style={{ backgroundColor: caretColor }}
                    className="h-3 w-3 rounded-full"
                  />
                  {caretColor}
                </span>
              </div>
            </div>
          </div>
        </motion.section>

        {/* Workspace Stats Grid */}
        <section aria-label="Workspace statistics">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              {
                label: "Owned Documents",
                value: overview.stats.ownedCount,
                note: "Created or imported",
                accent: "text-[#625efd] bg-[#625efd]/10 border-[#625efd]/20",
              },
              {
                label: "Shared With Me",
                value: overview.stats.sharedCount,
                note: "Active collaborations",
                accent: "text-sky-700 bg-sky-50 border-sky-200",
              },
              {
                label: "Collaborators",
                value: overview.stats.collaboratorsCount,
                note: `${overview.stats.pendingInvitesCount} pending invites`,
                accent: "text-emerald-700 bg-emerald-50 border-emerald-200",
              },
              {
                label: "Words Written",
                value: overview.stats.totalWords.toLocaleString(),
                note: "Across your documents",
                accent: "text-amber-700 bg-amber-50 border-amber-200",
              },
            ].map((stat, idx) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.35,
                  delay: idx * 0.05,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="rounded-2xl border border-[#E3E6F0] bg-white p-5 transition-shadow duration-150 hover:shadow-md hover:shadow-[#625efd]/6"
              >
                <span
                  className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${stat.accent}`}
                >
                  {stat.label}
                </span>
                <p className="mt-3 font-serif text-3xl tracking-tight text-[#0E152B]">
                  {stat.value}
                </p>
                <p className="mt-1 text-xs text-[#5B6275]">{stat.note}</p>
              </motion.div>
            ))}
          </div>
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Recent Documents */}
          <section className="rounded-2xl border border-[#E3E6F0] bg-white p-6 lg:col-span-7">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#0E152B]">
                Recent Activity
              </h3>
              <Link
                href="/dashboard"
                className="text-xs font-medium text-[#625efd] hover:underline"
              >
                View all →
              </Link>
            </div>

            {overview.recentDocuments.length === 0 ? (
              <div className="mt-6 rounded-xl border border-dashed border-[#E3E6F0] bg-[#F7F8FC] p-8 text-center">
                <FileText className="mx-auto h-7 w-7 text-[#9CA3AF]" />
                <p className="mt-2 text-sm font-medium text-[#0E152B]">
                  No documents yet
                </p>
                <Link
                  href="/dashboard"
                  className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#625efd] hover:underline"
                >
                  Create your first document →
                </Link>
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-[#F3F4F6]">
                {overview.recentDocuments.map((doc) => (
                  <li key={doc.id}>
                    <Link
                      href={`/docs/${doc.id}`}
                      className="group flex items-center justify-between gap-3 rounded-xl px-2 py-3 transition-colors duration-150 hover:bg-[#F7F8FC]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E3E6F0] bg-[#F7F8FC] text-[#625efd]">
                          <FileText className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[#0E152B] transition-colors group-hover:text-[#625efd]">
                            {doc.title}
                          </p>
                          <p className="text-xs text-[#5B6275]">
                            {doc.wordCount} words ·{" "}
                            {formatRelativeTime(doc.updatedAt)}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                            doc.accessLevel === "OWNER"
                              ? "border-[#625efd]/20 bg-[#625efd]/10 text-[#625efd]"
                              : doc.accessLevel === "EDITOR"
                                ? "border-sky-200 bg-sky-50 text-sky-700"
                                : "border-amber-200 bg-amber-50 text-amber-700"
                          }`}
                        >
                          {doc.accessLevel === "OWNER"
                            ? "Owner"
                            : doc.accessLevel === "EDITOR"
                              ? "Editor"
                              : "Viewer"}
                        </span>
                        <ArrowUpRight className="h-4 w-4 text-[#9CA3AF] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#625efd]" />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Right Column: Collaborators + Outgoing Invites + Data Portability */}
          <div className="space-y-6 lg:col-span-5">
            <section className="rounded-2xl border border-[#E3E6F0] bg-white p-6">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#0E152B]">
                  Teammates &amp; Pending Invites
                </h3>
                <Users className="h-4 w-4 text-[#5B6275]" />
              </div>

              {overview.collaborators.length === 0 &&
              overview.outgoingInvites.length === 0 ? (
                <p className="mt-4 rounded-xl border border-dashed border-[#E3E6F0] bg-[#F7F8FC] p-5 text-center text-xs text-[#5B6275]">
                  Share any document from the editor to collaborate with
                  teammates here.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {overview.collaborators.slice(0, 5).map((person) => (
                    <div
                      key={person.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#E3E6F0] bg-[#F7F8FC] px-3.5 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          style={{
                            borderColor: getCollaboratorColor(person.id),
                            color: getCollaboratorColor(person.id),
                          }}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border bg-white text-[10px] font-bold"
                        >
                          {getInitials(person.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[#0E152B]">
                            {person.name}
                          </p>
                          <p className="truncate text-[11px] text-[#5B6275]">
                            {person.email}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-[11px] font-medium text-[#5B6275]">
                        {person.sharedDocCount}{" "}
                        {person.sharedDocCount === 1 ? "doc" : "docs"}
                      </span>
                    </div>
                  ))}

                  {overview.outgoingInvites.slice(0, 4).map((invite) => (
                    <div
                      key={invite.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-[#CBD2E6] bg-white px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-[#0E152B]">
                          {invite.email}
                        </p>
                        <p className="truncate text-[11px] text-[#5B6275]">
                          Invited to {invite.documentTitle} ·{" "}
                          {invite.role === "EDITOR" ? "Editor" : "Viewer"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyInviteLink(invite.id, invite.token)
                        }
                        title="Copy invite link"
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E3E6F0] bg-[#F7F8FC] px-2.5 py-1 text-[11px] font-medium text-[#0E152B] hover:border-[#625efd]/40 hover:text-[#625efd]"
                      >
                        {copiedInviteId === invite.id ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        Link
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Data Export & Account Session */}
            <section className="rounded-2xl border border-[#E3E6F0] bg-white p-6">
              <h3 className="text-sm font-semibold text-[#0E152B]">
                Data &amp; Session
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#5B6275]">
                Download a backup of all documents you own or sign out of your
                current session.
              </p>

              <div className="mt-4 flex flex-col gap-2.5">
                <a
                  href="/api/profile/export"
                  download
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E3E6F0] bg-[#F7F8FC] px-4 py-2.5 text-xs font-semibold text-[#0E152B] transition-colors duration-150 hover:border-[#625efd]/45 hover:text-[#625efd]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export My Documents (.json)
                </a>

                <button
                  type="button"
                  onClick={() => void signOut({ callbackUrl: "/" })}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50/60 px-4 py-2.5 text-xs font-semibold text-red-700 transition-colors duration-150 hover:bg-red-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out of Dogollab
                </button>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
