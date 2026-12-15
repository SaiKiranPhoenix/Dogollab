"use client";

import {
  AnimatePresence,
  motion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  CheckCircle2,
  Globe,
  Mail,
  MousePointer2,
  Smartphone,
  Sparkles,
  Users,
  Wifi,
} from "lucide-react";
import { useRef, useState } from "react";

type ShowcaseTab = "coedit" | "share" | "onthego";

const TABS: Array<{ id: ShowcaseTab; label: string }> = [
  { id: "coedit", label: "Co-editing Live" },
  { id: "share", label: "Instant Sharing" },
  { id: "onthego", label: "On the Go Sync" },
];

export function LandingHeroShowcase() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<ShowcaseTab>("coedit");
  const [linkMode, setLinkMode] = useState<"Editor" | "Viewer">("Editor");

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start end", "end start"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 22,
    mass: 0.65,
  });

  const cardRotateX = useTransform(smoothProgress, [0, 0.45, 1], [8, 0, -4]);
  const cardScale = useTransform(smoothProgress, [0, 0.45, 1], [0.95, 1, 0.98]);
  const leftFloatY = useTransform(smoothProgress, [0, 1], [36, -54]);
  const rightFloatY = useTransform(smoothProgress, [0, 1], [58, -42]);
  const ringRotate = useTransform(smoothProgress, [0, 1], [-12, 24]);

  return (
    <div
      ref={containerRef}
      className="relative mx-auto mt-14 max-w-5xl [perspective:1200px]"
    >
      {/* Ambient Animated SVG Orbit Ring behind Showcase */}
      <motion.svg
        aria-hidden="true"
        viewBox="0 0 800 380"
        fill="none"
        style={{ rotate: ringRotate }}
        className="pointer-events-none absolute -top-12 left-1/2 -z-10 h-[420px] w-[820px] -translate-x-1/2 opacity-70"
      >
        <motion.ellipse
          cx="400"
          cy="190"
          rx="360"
          ry="140"
          stroke="#625efd"
          strokeOpacity="0.16"
          strokeWidth="1.5"
          strokeDasharray="8 10"
          animate={{ strokeDashoffset: [0, -72] }}
          transition={{ duration: 14, repeat: Infinity, ease: "linear" }}
        />
        <motion.ellipse
          cx="400"
          cy="190"
          rx="270"
          ry="105"
          stroke="#0284C7"
          strokeOpacity="0.14"
          strokeWidth="1.2"
          strokeDasharray="5 9"
          animate={{ strokeDashoffset: [0, 60] }}
          transition={{ duration: 11, repeat: Infinity, ease: "linear" }}
        />
        <motion.circle
          cx="115"
          cy="115"
          r="5"
          fill="#625efd"
          fillOpacity="0.45"
          animate={{ scale: [1, 1.6, 1], opacity: [0.4, 0.9, 0.4] }}
          transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.circle
          cx="680"
          cy="255"
          r="6"
          fill="#10B981"
          fillOpacity="0.45"
          animate={{ scale: [1, 1.5, 1], opacity: [0.4, 0.85, 0.4] }}
          transition={{ duration: 4.1, repeat: Infinity, ease: "easeInOut" }}
        />
      </motion.svg>

      {/* Parallax Floating Left Card */}
      <motion.div
        aria-hidden="true"
        style={{ y: leftFloatY }}
        className="pointer-events-none absolute -top-6 -left-3 z-20 hidden items-center gap-2.5 rounded-2xl border border-[#625efd]/25 bg-white/95 px-3.5 py-2.5 shadow-lg shadow-[#625efd]/12 backdrop-blur-sm lg:flex"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#625efd] text-white shadow-xs shadow-[#625efd]/30">
          <Mail className="h-4 w-4" />
        </span>
        <div className="text-left">
          <p className="text-xs font-semibold text-[#0E152B]">
            Invite sent to Maya
          </p>
          <p className="font-mono text-[10px] text-[#625efd]">
            Editor access · Instant link
          </p>
        </div>
      </motion.div>

      {/* Parallax Floating Right Card */}
      <motion.div
        aria-hidden="true"
        style={{ y: rightFloatY }}
        className="pointer-events-none absolute -right-3 bottom-6 z-20 hidden items-center gap-2.5 rounded-2xl border border-emerald-200 bg-white/95 px-3.5 py-2.5 shadow-lg shadow-emerald-500/10 backdrop-blur-sm lg:flex"
      >
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
        </span>
        <div className="text-left">
          <p className="text-xs font-semibold text-[#0E152B]">
            3 collaborators active
          </p>
          <p className="font-mono text-[10px] text-emerald-700">
            Zero conflicts · Saved
          </p>
        </div>
      </motion.div>

      {/* Interactive Scenario Selector Pills */}
      <div className="mb-5 flex justify-center">
        <div
          role="tablist"
          aria-label="Dogollab experience views"
          className="inline-flex flex-wrap items-center justify-center gap-1 rounded-full border border-[#E3E6F0] bg-white p-1.5 shadow-xs"
        >
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`relative rounded-full px-4 py-1.5 text-xs font-medium transition-colors duration-150 ${
                  active
                    ? "text-white"
                    : "text-[#5B6275] hover:text-[#0E152B]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="hero-pill-bg"
                    transition={{ type: "spring", stiffness: 320, damping: 28 }}
                    className="absolute inset-0 rounded-full bg-[#625efd] shadow-xs shadow-[#625efd]/30"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Animated Constellation Stage */}
      <motion.div
        style={{
          rotateX: cardRotateX,
          scale: cardScale,
          transformStyle: "preserve-3d",
        }}
        className="relative overflow-hidden rounded-3xl border border-[#625efd]/25 bg-white p-6 text-left shadow-[0_32px_70px_-28px_rgba(98,94,253,0.3)] sm:p-10"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_10%,rgba(98,94,253,0.08),transparent_42%),radial-gradient(circle_at_85%_85%,rgba(16,185,129,0.07),transparent_45%)]"
        />

        <AnimatePresence mode="wait">
          {activeTab === "coedit" && (
            <motion.div
              key="coedit"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="relative grid grid-cols-1 items-center gap-8 md:grid-cols-12"
            >
              {/* Left Narrative & Animated Active Users */}
              <div className="space-y-5 md:col-span-5">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#625efd]/10 px-3 py-1 font-mono text-[11px] font-semibold text-[#625efd]">
                  <Sparkles className="h-3.5 w-3.5" />
                  LIVE MULTIPLAYER CANVAS
                </div>
                <h2 className="font-serif text-3xl leading-[1.12] tracking-[-0.02em] text-[#0E152B]">
                  Write side by side,{" "}
                  <span className="italic text-[#625efd]">never overwrite.</span>
                </h2>
                <p className="text-sm leading-relaxed text-[#5B6275]">
                  Watch teammates&apos; cursors move in real time, edit the same
                  paragraph simultaneously, and undo only your own steps.
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {[
                    { name: "Alice", role: "Editing", color: "#625efd" },
                    { name: "Bob", role: "Editing", color: "#0284c7" },
                    { name: "Maya", role: "Reviewing", color: "#10b981" },
                  ].map((person) => (
                    <span
                      key={person.name}
                      className="inline-flex items-center gap-2 rounded-full border border-[#E3E6F0] bg-[#F7F8FC] px-3 py-1 text-xs font-medium text-[#0E152B]"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: person.color }}
                      />
                      {person.name}
                      <span className="text-[10px] text-[#5B6275]">
                        · {person.role}
                      </span>
                    </span>
                  ))}
                </div>
              </div>

              {/* Right Animated Vector Canvas */}
              <div className="relative rounded-2xl border border-[#E3E6F0] bg-[#F7F8FC] p-5 md:col-span-7">
                <div className="space-y-4">
                  {/* Mock structured blocks with live moving SVG cursors */}
                  <div className="relative rounded-xl border border-[#E3E6F0] bg-white p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold tracking-tight text-[#0E152B]">
                        Product Launch Roadmap
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" />
                        Live · Synced
                      </span>
                    </div>

                    <div className="mt-4 space-y-3 pb-4">
                      <div className="flex items-center gap-1.5">
                        <motion.div
                          className="h-2.5 rounded-full bg-[#0E152B]/15"
                          animate={{ width: ["56%", "72%", "56%"] }}
                          transition={{
                            duration: 5.5,
                            repeat: Infinity,
                            ease: "easeInOut",
                          }}
                        />
                        <span className="h-3.5 w-0.5 animate-pulse rounded-full bg-[#625efd]" />
                      </div>

                      <div className="flex items-center gap-1.5">
                        <motion.div
                          className="h-2.5 rounded-full bg-[#625efd]/25"
                          animate={{ width: ["38%", "60%", "38%"] }}
                          transition={{
                            duration: 4.8,
                            repeat: Infinity,
                            ease: "easeInOut",
                          }}
                        />
                        <span className="h-3.5 w-0.5 animate-pulse rounded-full bg-sky-600" />
                      </div>

                      <div className="h-2.5 w-3/5 rounded-full bg-[#0E152B]/10" />
                    </div>

                    {/* Floating Animated SVG Cursor 1 */}
                    <motion.div
                      animate={{
                        x: [0, 28, 12, 0],
                        y: [0, -10, 4, 0],
                      }}
                      transition={{
                        duration: 6.5,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                      className="pointer-events-none absolute bottom-3 left-14 flex items-center gap-1"
                    >
                      <MousePointer2 className="h-4 w-4 fill-[#625efd] text-[#625efd]" />
                      <span className="rounded-md bg-[#625efd] px-1.5 py-0.5 text-[9px] font-semibold text-white shadow-sm">
                        Alice
                      </span>
                    </motion.div>

                    {/* Floating Animated SVG Cursor 2 */}
                    <motion.div
                      animate={{
                        x: [0, -26, -8, 0],
                        y: [0, 8, -6, 0],
                      }}
                      transition={{
                        duration: 5.8,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                      className="pointer-events-none absolute right-14 bottom-6 flex items-center gap-1"
                    >
                      <MousePointer2 className="h-4 w-4 fill-sky-600 text-sky-600" />
                      <span className="rounded-md bg-sky-600 px-1.5 py-0.5 text-[9px] font-semibold text-white shadow-sm">
                        Bob
                      </span>
                    </motion.div>
                  </div>

                  {/* Animated Vector Pulse Strip */}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 420 44"
                    fill="none"
                    className="h-10 w-full"
                  >
                    <motion.path
                      d="M4 22 C 70 4, 140 40, 210 22 C 280 4, 350 40, 416 22"
                      stroke="#625efd"
                      strokeOpacity="0.35"
                      strokeWidth="2"
                      strokeDasharray="6 6"
                      animate={{ strokeDashoffset: [0, -48] }}
                      transition={{
                        duration: 3.5,
                        repeat: Infinity,
                        ease: "linear",
                      }}
                    />
                    <motion.circle
                      cx="105"
                      cy="22"
                      r="5"
                      fill="#625efd"
                      animate={{ r: [4, 6.5, 4] }}
                      transition={{ duration: 2.2, repeat: Infinity }}
                    />
                    <motion.circle
                      cx="210"
                      cy="22"
                      r="5"
                      fill="#0284C7"
                      animate={{ r: [6, 4, 6] }}
                      transition={{ duration: 2.2, repeat: Infinity }}
                    />
                    <motion.circle
                      cx="315"
                      cy="22"
                      r="5"
                      fill="#10B981"
                      animate={{ r: [4, 6.5, 4] }}
                      transition={{ duration: 2.2, repeat: Infinity }}
                    />
                  </svg>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === "share" && (
            <motion.div
              key="share"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="relative grid grid-cols-1 items-center gap-8 md:grid-cols-12"
            >
              <div className="space-y-4 md:col-span-5">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1 font-mono text-[11px] font-semibold text-sky-700">
                  <Users className="h-3.5 w-3.5" />
                  EMAIL &amp; LINK INVITES
                </div>
                <h2 className="font-serif text-3xl leading-[1.12] tracking-[-0.02em] text-[#0E152B]">
                  Share with anyone,{" "}
                  <span className="italic text-[#625efd]">
                    even before sign-up.
                  </span>
                </h2>
                <p className="text-sm leading-relaxed text-[#5B6275]">
                  Invite teammates by email, switch roles between Editor and
                  Viewer anytime, or turn on shareable team links.
                </p>

                <button
                  type="button"
                  onClick={() =>
                    setLinkMode((prev) =>
                      prev === "Editor" ? "Viewer" : "Editor",
                    )
                  }
                  className="inline-flex items-center gap-2 rounded-full border border-[#E3E6F0] bg-[#F7F8FC] px-3.5 py-1.5 text-xs font-medium text-[#0E152B] transition-colors hover:border-[#625efd]/40 hover:text-[#625efd]"
                >
                  <Globe className="h-3.5 w-3.5 text-[#625efd]" />
                  Click to toggle access: <strong>{linkMode}</strong>
                </button>
              </div>

              <div className="rounded-2xl border border-[#E3E6F0] bg-[#F7F8FC] p-5 md:col-span-7">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between rounded-xl border border-[#E3E6F0] bg-white px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#625efd] text-xs font-bold text-white">
                        AL
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-[#0E152B]">
                          alice@company.com
                        </p>
                        <p className="text-[11px] text-[#5B6275]">Owner</p>
                      </div>
                    </div>
                    <span className="rounded-full bg-[#625efd]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#625efd]">
                      Owner
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-[#E3E6F0] bg-white px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-100 text-xs font-bold text-sky-700">
                        MA
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-[#0E152B]">
                          maya@partner.io
                        </p>
                        <p className="text-[11px] text-emerald-700">
                          Invite auto-claimed on sign-in
                        </p>
                      </div>
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                        linkMode === "Editor"
                          ? "border-sky-200 bg-sky-50 text-sky-700"
                          : "border-amber-200 bg-amber-50 text-amber-700"
                      }`}
                    >
                      {linkMode}
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === "onthego" && (
            <motion.div
              key="onthego"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="relative grid grid-cols-1 items-center gap-8 md:grid-cols-12"
            >
              <div className="space-y-4 md:col-span-5">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 font-mono text-[11px] font-semibold text-emerald-700">
                  <Wifi className="h-3.5 w-3.5" />
                  RESILIENT ANYWHERE
                </div>
                <h2 className="font-serif text-3xl leading-[1.12] tracking-[-0.02em] text-[#0E152B]">
                  Edit on the go,{" "}
                  <span className="italic text-[#625efd]">
                    even through drops.
                  </span>
                </h2>
                <p className="text-sm leading-relaxed text-[#5B6275]">
                  Spotty train Wi-Fi? Keep typing—your edits queue locally and
                  merge seamlessly with your team the moment you&apos;re back.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-4 rounded-2xl border border-[#E3E6F0] bg-[#F7F8FC] p-6 md:col-span-7">
                <div className="w-44 rounded-xl border border-[#E3E6F0] bg-white p-3.5 text-center shadow-xs">
                  <Smartphone className="mx-auto h-6 w-6 text-[#625efd]" />
                  <p className="mt-2 text-xs font-semibold text-[#0E152B]">
                    Mobile Draft
                  </p>
                  <p className="mt-1 text-[11px] text-amber-700">
                    Offline · Queued
                  </p>
                </div>

                <svg
                  aria-hidden="true"
                  viewBox="0 0 80 32"
                  fill="none"
                  className="h-8 w-20"
                >
                  <motion.path
                    d="M4 16h72"
                    stroke="#10B981"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeDasharray="6 6"
                    animate={{ strokeDashoffset: [0, -24] }}
                    transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
                  />
                  <motion.circle
                    cx="40"
                    cy="16"
                    r="5"
                    fill="#10B981"
                    animate={{ scale: [0.85, 1.3, 0.85] }}
                    transition={{ duration: 1.8, repeat: Infinity }}
                  />
                </svg>

                <div className="w-44 rounded-xl border border-emerald-200 bg-white p-3.5 text-center shadow-xs">
                  <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-600" />
                  <p className="mt-2 text-xs font-semibold text-[#0E152B]">
                    Team Workspace
                  </p>
                  <p className="mt-1 text-[11px] text-emerald-700">
                    Merged &amp; Synced
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
