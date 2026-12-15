"use client";

import { motion } from "framer-motion";
import {
  Bold,
  CheckCircle2,
  FileText,
  Heading1,
  Italic,
  List,
  ShieldCheck,
  Underline,
} from "lucide-react";

const cardVariants = {
  hidden: { opacity: 0, y: 48, scale: 0.96 },
  visible: (delay: number) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      type: "spring" as const,
      stiffness: 110,
      damping: 18,
      delay,
    },
  }),
};

export function LandingCapabilities() {
  return (
    <section
      id="features"
      className="mx-auto max-w-6xl px-4 py-20 sm:px-8 sm:py-28"
    >
      <motion.div
        initial={{ opacity: 0, y: 32 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-2xl"
      >
        <span className="inline-flex items-center gap-2 rounded-full border border-[#625efd]/25 bg-[#625efd]/8 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-[#625efd]">
          FEATURES
        </span>
        <h2 className="mt-4 font-serif text-4xl tracking-[-0.03em] text-[#0E152B] sm:text-5xl">
          Everything essential,{" "}
          <span className="italic text-[#625efd]">designed for focus.</span>
        </h2>
      </motion.div>

      <div className="mt-12 grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* 1. Focused Rich Text (7 cols) */}
        <motion.div
          custom={0}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          variants={cardVariants}
          whileHover={{ y: -3 }}
          className="lg:col-span-7"
        >
          <div className="flex h-full flex-col justify-between rounded-2xl border border-[#E3E6F0] bg-white p-6 shadow-xs transition-all duration-200 hover:border-[#625efd]/45 hover:shadow-lg hover:shadow-[#625efd]/8 sm:p-8">
            <div>
              <span className="inline-flex items-center rounded-md bg-[#625efd]/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#625efd]">
                01 · WRITING
              </span>
              <h3 className="mt-3 text-xl font-semibold tracking-tight text-[#0E152B]">
                Focused Rich Text
              </h3>
              <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#5B6275]">
                A clean formatting bar for headings, bold, italic, underline,
                and lists—free of cluttered menus.
              </p>
            </div>

            <div className="mt-7 rounded-xl border border-[#E3E6F0] bg-[#F7F8FC] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3E6F0] pb-3">
                <div className="flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-[#625efd] px-2.5 py-1 text-xs font-medium text-white shadow-xs shadow-[#625efd]/30">
                    <Bold className="h-3 w-3" />
                    <kbd className="font-mono text-[10px] opacity-90">⌘B</kbd>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E3E6F0] bg-white px-2.5 py-1 text-xs text-[#0E152B]">
                    <Italic className="h-3 w-3 text-[#625efd]" />
                    <kbd className="font-mono text-[10px] text-[#5B6275]">
                      ⌘I
                    </kbd>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E3E6F0] bg-white px-2.5 py-1 text-xs text-[#0E152B]">
                    <Underline className="h-3 w-3 text-sky-600" />
                    <kbd className="font-mono text-[10px] text-[#5B6275]">
                      ⌘U
                    </kbd>
                  </span>
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#E3E6F0] bg-white text-[#5B6275]">
                    <Heading1 className="h-3.5 w-3.5" />
                  </span>
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#E3E6F0] bg-white text-[#5B6275]">
                    <List className="h-3.5 w-3.5" />
                  </span>
                </div>
                <span className="font-mono text-[11px] font-medium text-[#625efd]">
                  Clean formatting
                </span>
              </div>
              <div className="pt-4 text-sm leading-relaxed text-[#0E152B]">
                <p className="font-semibold">Weekly Team Notes</p>
                <p className="mt-1 text-[#5B6275]">
                  Readable typography,{" "}
                  <strong className="font-semibold text-[#625efd]">
                    clear structure
                  </strong>
                  , and instant keyboard shortcuts.
                  <span className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-[#625efd] align-middle" />
                </p>
              </div>
            </div>
          </div>
        </motion.div>

        {/* 2. Instant File Import (5 cols) */}
        <motion.div
          custom={0.1}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          variants={cardVariants}
          whileHover={{ y: -3 }}
          className="lg:col-span-5"
        >
          <div className="flex h-full flex-col justify-between rounded-2xl border border-[#E3E6F0] bg-white p-6 shadow-xs transition-all duration-200 hover:border-[#625efd]/45 hover:shadow-lg hover:shadow-[#625efd]/8 sm:p-8">
            <div>
              <span className="inline-flex items-center rounded-md bg-sky-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-sky-700">
                02 · IMPORT
              </span>
              <h3 className="mt-3 text-xl font-semibold tracking-tight text-[#0E152B]">
                Instant File Import
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#5B6275]">
                Drop existing notes and documents up to 2MB and start editing
                right away.
              </p>
            </div>

            <div className="mt-7 space-y-3 rounded-xl border border-[#E3E6F0] bg-[#F7F8FC] p-4">
              <div className="flex items-center gap-2">
                <span className="rounded-md border border-[#625efd]/30 bg-[#625efd]/10 px-2.5 py-1 font-mono text-xs font-semibold text-[#625efd]">
                  .md
                </span>
                <span className="rounded-md border border-sky-200 bg-sky-50 px-2.5 py-1 font-mono text-xs font-semibold text-sky-700">
                  .docx
                </span>
                <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-700">
                  .txt
                </span>
                <span className="ml-auto inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#5B6275]">
                  <FileText className="h-3.5 w-3.5 text-[#625efd]" />
                  Ready to edit
                </span>
              </div>

              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E3E6F0]">
                <motion.div
                  initial={{ scaleX: 0 }}
                  whileInView={{ scaleX: 1 }}
                  viewport={{ once: true }}
                  transition={{
                    duration: 0.9,
                    ease: [0.16, 1, 0.3, 1],
                    delay: 0.25,
                  }}
                  className="h-full w-full origin-left bg-[#625efd]"
                />
              </div>

              <div className="rounded-lg border border-[#E3E6F0] bg-white p-3">
                <p className="text-xs font-semibold text-[#0E152B]">
                  Product Launch Brief
                </p>
                <p className="mt-1 text-xs text-[#5B6275]">
                  Imported cleanly with headings, lists, and formatting intact.
                </p>
              </div>
            </div>
          </div>
        </motion.div>

        {/* 3. Share with View or Edit Access (5 cols) */}
        <motion.div
          custom={0.14}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          variants={cardVariants}
          whileHover={{ y: -3 }}
          className="lg:col-span-5"
        >
          <div className="flex h-full flex-col justify-between rounded-2xl border border-[#E3E6F0] bg-white p-6 shadow-xs transition-all duration-200 hover:border-[#625efd]/45 hover:shadow-lg hover:shadow-[#625efd]/8 sm:p-8">
            <div>
              <span className="inline-flex items-center rounded-md bg-amber-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-700">
                03 · SHARING
              </span>
              <h3 className="mt-3 text-xl font-semibold tracking-tight text-[#0E152B]">
                Share with View or Edit Access
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#5B6275]">
                Invite teammates as Editors to collaborate or Viewers to read
                without accidental changes.
              </p>
            </div>

            <div className="mt-7 space-y-2 rounded-xl border border-[#E3E6F0] bg-[#F7F8FC] p-3">
              {[
                {
                  initials: "AL",
                  name: "Alice",
                  role: "Owner",
                  note: "Full access",
                  avatarClass: "bg-[#625efd] text-white",
                  badgeClass: "bg-[#625efd] text-white border-[#625efd]",
                },
                {
                  initials: "BO",
                  name: "Bob",
                  role: "Editor",
                  note: "Can edit",
                  avatarClass: "bg-sky-100 text-sky-700",
                  badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
                },
                {
                  initials: "CH",
                  name: "Charlie",
                  role: "Viewer",
                  note: "View only",
                  avatarClass: "bg-amber-100 text-amber-700",
                  badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
                },
              ].map((row, idx) => (
                <motion.div
                  key={row.name}
                  initial={{ opacity: 0, x: -16 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{
                    duration: 0.45,
                    delay: 0.2 + idx * 0.08,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#E3E6F0] bg-white px-3 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold ${row.avatarClass}`}
                    >
                      {row.initials}
                    </span>
                    <div>
                      <span className="font-semibold text-[#0E152B]">
                        {row.name}
                      </span>
                      <span className="ml-2 text-[11px] text-[#5B6275]">
                        {row.note}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${row.badgeClass}`}
                  >
                    <ShieldCheck className="h-3 w-3" />
                    {row.role}
                  </span>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.div>

        {/* 4. Pick Up Right Where You Left Off (7 cols) */}
        <motion.div
          custom={0.2}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          variants={cardVariants}
          whileHover={{ y: -3 }}
          className="lg:col-span-7"
        >
          <div className="flex h-full flex-col justify-between rounded-2xl border border-[#E3E6F0] bg-white p-6 shadow-xs transition-all duration-200 hover:border-[#625efd]/45 hover:shadow-lg hover:shadow-[#625efd]/8 sm:p-8">
            <div>
              <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-700">
                04 · ALWAYS SAVED
              </span>
              <h3 className="mt-3 text-xl font-semibold tracking-tight text-[#0E152B]">
                Pick Up Right Where You Left Off
              </h3>
              <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#5B6275]">
                Saves automatically as you type, so every draft stays up to date
                whenever you return.
              </p>
            </div>

            <div className="mt-7 rounded-xl border border-[#E3E6F0] bg-[#F7F8FC] p-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-[#E3E6F0] bg-white p-3.5">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#625efd]">
                    01 · Write
                  </p>
                  <p className="mt-1.5 text-xs font-semibold text-[#0E152B]">
                    Draft notes &amp; edits
                  </p>
                </div>
                <div className="rounded-lg border border-[#E3E6F0] bg-white p-3.5">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-sky-600">
                    02 · Auto-save
                  </p>
                  <p className="mt-1.5 text-xs font-semibold text-[#0E152B]">
                    Saves as you type
                  </p>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3.5">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                    03 · Ready
                  </p>
                  <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Saved
                  </p>
                </div>
              </div>

              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#E3E6F0]">
                <motion.div
                  initial={{ scaleX: 0 }}
                  whileInView={{ scaleX: 1 }}
                  viewport={{ once: true }}
                  transition={{
                    duration: 1.0,
                    ease: [0.16, 1, 0.3, 1],
                    delay: 0.3,
                  }}
                  className="h-full w-full origin-left bg-[#625efd]"
                />
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
