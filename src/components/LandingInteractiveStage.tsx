"use client";

import Underline from "@tiptap/extension-underline";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { motion, useScroll, useSpring, useTransform } from "framer-motion";
import {
  Bold,
  Check,
  Heading1,
  Italic,
  List,
  MousePointer2,
  Underline as UnderlineIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

type StageMode = "edit" | "preview" | "share";

const INITIAL_STAGE_HTML = `
<h1>Team Kickoff Notes</h1>
<p>Dogollab keeps writing <strong>calm and structured</strong>. Format headings, emphasis, and lists without leaving your keyboard.</p>
<ul>
  <li><strong>Saves automatically</strong> as you type, so you never lose a thought.</li>
  <li><u>Simple teammate sharing</u> lets you grant View or Edit access in seconds.</li>
</ul>
`.trim();

export function LandingInteractiveStage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<StageMode>("edit");
  const [docTitle, setDocTitle] = useState("Team Kickoff Notes");
  const [saveLabel, setSaveLabel] = useState<"Saved" | "Saving...">("Saved");
  const [bobRole, setBobRole] = useState<"Editor" | "Viewer">("Editor");
  const [charlieRole, setCharlieRole] = useState<"Viewer" | "Editor">("Viewer");
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ["start end", "center center"],
  });

  const smoothScroll = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 22,
    mass: 0.7,
  });

  const rotateX = useTransform(smoothScroll, [0, 1], [10, 0]);
  const scale = useTransform(smoothScroll, [0, 1], [0.94, 1]);
  const stageY = useTransform(smoothScroll, [0, 1], [36, 0]);
  const leftCursorY = useTransform(smoothScroll, [0, 1], [44, -18]);
  const rightCursorY = useTransform(smoothScroll, [0, 1], [60, -28]);

  function triggerSimulatedSave() {
    setSaveLabel("Saving...");
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = setTimeout(() => {
      setSaveLabel("Saved");
    }, 550);
  }

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const editor = useEditor({
    extensions: [StarterKit, Underline],
    content: INITIAL_STAGE_HTML,
    editable: true,
    immediatelyRender: false,
    onUpdate: () => {
      triggerSimulatedSave();
    },
  });

  useEffect(() => {
    if (!editor) {
      return;
    }
    editor.setEditable(mode === "edit");
  }, [editor, mode]);

  return (
    <div
      ref={stageRef}
      className="relative mx-auto mt-12 max-w-4xl [perspective:1200px]"
    >
      {/* Floating parallax collaborator presence badges */}
      <motion.div
        aria-hidden="true"
        style={{ y: leftCursorY }}
        className="pointer-events-none absolute -top-4 -left-5 z-20 hidden items-center gap-1.5 rounded-full border border-[#625efd]/30 bg-white px-3 py-1.5 text-xs font-medium text-[#0E152B] shadow-md shadow-[#625efd]/15 lg:flex"
      >
        <MousePointer2 className="h-3.5 w-3.5 fill-[#625efd] text-[#625efd]" />
        <span>Alice</span>
        <span className="rounded-full bg-[#625efd]/12 px-1.5 py-0.5 font-mono text-[10px] text-[#625efd]">
          Owner
        </span>
      </motion.div>

      <motion.div
        aria-hidden="true"
        style={{ y: rightCursorY }}
        className="pointer-events-none absolute -right-5 bottom-10 z-20 hidden items-center gap-1.5 rounded-full border border-sky-300/70 bg-white px-3 py-1.5 text-xs font-medium text-[#0E152B] shadow-md shadow-sky-500/15 lg:flex"
      >
        <span className="h-2 w-2 rounded-full bg-emerald-500" />
        <span>Bob</span>
        <span className="rounded-full bg-sky-50 px-1.5 py-0.5 font-mono text-[10px] text-sky-700">
          {bobRole}
        </span>
      </motion.div>

      <motion.div
        style={{ rotateX, scale, y: stageY }}
        className="overflow-hidden rounded-2xl border border-[#625efd]/25 bg-white shadow-[0_24px_60px_-20px_rgba(98,94,253,0.22)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3E6F0] bg-[#F7F8FC]/90 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="hidden items-center gap-1.5 sm:flex"
              aria-hidden="true"
            >
              <span className="h-2.5 w-2.5 rounded-full bg-[#625efd]/70" />
              <span className="h-2.5 w-2.5 rounded-full bg-sky-400/70" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
            </div>
            <input
              type="text"
              aria-label="Sample document title"
              value={docTitle}
              readOnly={mode !== "edit"}
              onChange={(event) => {
                setDocTitle(event.target.value);
                triggerSimulatedSave();
              }}
              className="min-w-0 truncate rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-[13px] font-semibold text-[#0E152B] transition-colors duration-150 focus:border-[#625efd]/40 focus:bg-white focus:outline-none"
            />
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[11px] transition-colors duration-150 ${
                saveLabel === "Saved"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-[#625efd]/30 bg-[#625efd]/10 text-[#625efd]"
              }`}
            >
              {saveLabel === "Saved" && <Check className="h-3 w-3" />}
              {saveLabel}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="hidden items-center gap-1.5 rounded-full border border-[#E3E6F0] bg-white px-2.5 py-1 text-[11px] text-[#5B6275] md:inline-flex">
              <span className="font-semibold text-[#625efd]">Alice · Owner</span>
              <span aria-hidden="true">/</span>
              <span className="font-medium text-sky-700">Bob · {bobRole}</span>
            </div>

            <div
              role="tablist"
              aria-label="Preview mode"
              className="inline-flex rounded-lg border border-[#E3E6F0] bg-white p-0.5"
            >
              {(["edit", "preview", "share"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={mode === tab}
                  onClick={() => setMode(tab)}
                  className={`relative rounded-md px-2.5 py-1 text-[12px] font-medium capitalize transition-colors duration-150 ${
                    mode === tab
                      ? "text-white"
                      : "text-[#5B6275] hover:text-[#0E152B]"
                  }`}
                >
                  {mode === tab && (
                    <motion.span
                      layoutId="stage-tab-pill"
                      transition={{
                        type: "spring",
                        stiffness: 360,
                        damping: 30,
                      }}
                      className="absolute inset-0 rounded-md bg-[#625efd]"
                    />
                  )}
                  <span className="relative z-10">{tab}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {mode === "share" ? (
          <div className="p-6 text-left sm:p-10">
            <div className="mx-auto max-w-lg rounded-xl border border-[#E3E6F0] bg-[#F7F8FC] p-5">
              <div className="flex items-center justify-between border-b border-[#E3E6F0] pb-3">
                <div>
                  <p className="text-sm font-semibold text-[#0E152B]">
                    Teammate access
                  </p>
                  <p className="text-xs text-[#5B6275]">
                    Choose whether each person can edit or view this document.
                  </p>
                </div>
                <span className="rounded-full bg-[#625efd]/12 px-2 py-0.5 font-mono text-[10px] font-medium text-[#625efd]">
                  Sharing
                </span>
              </div>

              <div className="mt-3 divide-y divide-[#E3E6F0]">
                <div className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#625efd] text-[11px] font-semibold text-white">
                      AL
                    </span>
                    <div>
                      <p className="text-sm font-medium text-[#0E152B]">Alice</p>
                      <p className="text-xs text-[#5B6275]">Document owner</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-[#625efd] px-2.5 py-0.5 text-xs font-medium text-white">
                    Owner
                  </span>
                </div>

                <div className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-sky-100 text-[11px] font-semibold text-sky-700">
                      BO
                    </span>
                    <div>
                      <p className="text-sm font-medium text-[#0E152B]">Bob</p>
                      <p className="text-xs text-[#5B6275]">Teammate</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setBobRole((r) => (r === "Editor" ? "Viewer" : "Editor"))
                    }
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors duration-150 ${
                      bobRole === "Editor"
                        ? "border-[#625efd]/30 bg-[#625efd]/10 text-[#625efd]"
                        : "border-amber-200 bg-amber-50 text-amber-700"
                    }`}
                  >
                    {bobRole}
                  </button>
                </div>

                <div className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-100 text-[11px] font-semibold text-amber-700">
                      CH
                    </span>
                    <div>
                      <p className="text-sm font-medium text-[#0E152B]">
                        Charlie
                      </p>
                      <p className="text-xs text-[#5B6275]">Teammate</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setCharlieRole((r) =>
                        r === "Viewer" ? "Editor" : "Viewer",
                      )
                    }
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors duration-150 ${
                      charlieRole === "Editor"
                        ? "border-[#625efd]/30 bg-[#625efd]/10 text-[#625efd]"
                        : "border-amber-200 bg-amber-50 text-amber-700"
                    }`}
                  >
                    {charlieRole}
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            {mode === "edit" && editor ? (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3E6F0] bg-white px-4 py-2 sm:px-6">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    title="Bold (⌘B)"
                    aria-label="Bold"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => editor.chain().focus().toggleBold().run()}
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors duration-150 ${
                      editor.isActive("bold")
                        ? "bg-[#625efd]/15 text-[#625efd]"
                        : "text-[#5B6275] hover:bg-[#F7F8FC] hover:text-[#0E152B]"
                    }`}
                  >
                    <Bold className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Italic (⌘I)"
                    aria-label="Italic"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => editor.chain().focus().toggleItalic().run()}
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors duration-150 ${
                      editor.isActive("italic")
                        ? "bg-[#625efd]/15 text-[#625efd]"
                        : "text-[#5B6275] hover:bg-[#F7F8FC] hover:text-[#0E152B]"
                    }`}
                  >
                    <Italic className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Underline (⌘U)"
                    aria-label="Underline"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() =>
                      editor.chain().focus().toggleUnderline().run()
                    }
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors duration-150 ${
                      editor.isActive("underline")
                        ? "bg-[#625efd]/15 text-[#625efd]"
                        : "text-[#5B6275] hover:bg-[#F7F8FC] hover:text-[#0E152B]"
                    }`}
                  >
                    <UnderlineIcon className="h-3.5 w-3.5" />
                  </button>
                  <span
                    className="mx-1 h-4 w-px bg-[#E3E6F0]"
                    aria-hidden="true"
                  />
                  <button
                    type="button"
                    title="Heading 1"
                    aria-label="Heading 1"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() =>
                      editor.chain().focus().toggleHeading({ level: 1 }).run()
                    }
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors duration-150 ${
                      editor.isActive("heading", { level: 1 })
                        ? "bg-[#625efd]/15 text-[#625efd]"
                        : "text-[#5B6275] hover:bg-[#F7F8FC] hover:text-[#0E152B]"
                    }`}
                  >
                    <Heading1 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Bullet List"
                    aria-label="Bullet List"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() =>
                      editor.chain().focus().toggleBulletList().run()
                    }
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors duration-150 ${
                      editor.isActive("bulletList")
                        ? "bg-[#625efd]/15 text-[#625efd]"
                        : "text-[#5B6275] hover:bg-[#F7F8FC] hover:text-[#0E152B]"
                    }`}
                  >
                    <List className="h-3.5 w-3.5" />
                  </button>
                </div>
                <span className="font-mono text-[11px] text-[#625efd]">
                  Try typing here
                </span>
              </div>
            ) : (
              <div className="flex items-center justify-between border-b border-[#E3E6F0] bg-[#F7F8FC] px-4 py-2 sm:px-6">
                <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-700">
                  View only
                </span>
                <span className="font-mono text-[11px] text-[#5B6275]">
                  Read-only view
                </span>
              </div>
            )}

            <div
              data-lenis-prevent
              className="dogollab-editor px-6 py-7 text-left sm:px-10 sm:py-8 [&_.ProseMirror]:min-h-[220px]"
            >
              {editor ? (
                <EditorContent editor={editor} />
              ) : (
                <div className="min-h-[220px] space-y-3 text-left">
                  <h1 className="text-2xl font-bold tracking-tight text-[#0E152B]">
                    Team Kickoff Notes
                  </h1>
                  <p className="text-sm text-[#5B6275]">
                    Dogollab keeps writing calm and structured.
                  </p>
                </div>
              )}
            </div>
          </>
        )}
      </motion.div>
    </div>
  );
}
