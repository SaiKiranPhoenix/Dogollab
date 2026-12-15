"use client";

import { motion, useScroll, useSpring, useTransform } from "framer-motion";
import { useRef } from "react";

const STORY_STEPS = [
  {
    step: "01",
    eyebrow: "DRAFT EFFORTLESSLY",
    title: "Capture ideas at the speed of thought.",
    body: "Clean typography, fast keyboard shortcuts, and effortless imports from Word, Markdown, or text keep your team focused on what matters.",
    accent: "#625efd",
    badgeBg: "bg-[#625efd]/10 text-[#625efd] border-[#625efd]/20",
  },
  {
    step: "02",
    eyebrow: "SHARE IN ONE CLICK",
    title: "Invite teammates by email or copy a link.",
    body: "Grant Editor or Viewer permissions cleanly, invite people even before they sign up, and rotate link permissions anytime.",
    accent: "#0284c7",
    badgeBg: "bg-sky-50 text-sky-700 border-sky-200",
  },
  {
    step: "03",
    eyebrow: "EDIT TOGETHER LIVE",
    title: "See every cursor and merge automatically.",
    body: "Multiple collaborators write in the same document simultaneously—and offline edits on the go merge smoothly the moment you reconnect.",
    accent: "#10b981",
    badgeBg: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
] as const;

function StoryStepSvg({ index }: { index: number }) {
  if (index === 0) {
    return (
      <svg aria-hidden="true" viewBox="0 0 180 120" fill="none" className="h-28 w-44">
        <rect
          x="32"
          y="16"
          width="96"
          height="88"
          rx="12"
          fill="#FFFFFF"
          stroke="#E3E6F0"
          strokeWidth="2"
        />
        <motion.path
          d="M48 40h64M48 56h50M48 72h38"
          stroke="#625efd"
          strokeWidth="3.5"
          strokeLinecap="round"
          initial={{ pathLength: 0.2 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: false, amount: 0.4 }}
          transition={{ duration: 0.9, ease: "easeOut" }}
        />
        <motion.circle
          cx="142"
          cy="34"
          r="12"
          fill="#625efd"
          fillOpacity="0.12"
          animate={{ scale: [0.9, 1.15, 0.9] }}
          transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.path
          d="M142 26l2 5.5 5.5 2-5.5 2-2 5.5-2-5.5-5.5-2 5.5-2 2-5.5z"
          fill="#625efd"
          animate={{ rotate: [0, 20, 0] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
        />
      </svg>
    );
  }

  if (index === 1) {
    return (
      <svg aria-hidden="true" viewBox="0 0 180 120" fill="none" className="h-28 w-44">
        <motion.circle
          cx="52"
          cy="60"
          r="20"
          fill="#FFFFFF"
          stroke="#0284C7"
          strokeWidth="2"
          animate={{ y: [0, -4, 0] }}
          transition={{ duration: 3.5, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.circle
          cx="128"
          cy="40"
          r="15"
          fill="#FFFFFF"
          stroke="#625efd"
          strokeWidth="2"
          animate={{ y: [0, 4, 0] }}
          transition={{ duration: 3.8, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.circle
          cx="128"
          cy="84"
          r="15"
          fill="#FFFFFF"
          stroke="#10B981"
          strokeWidth="2"
          animate={{ y: [0, -3, 0] }}
          transition={{ duration: 4.1, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.path
          d="M71 54L113 42M71 66L113 82"
          stroke="#0284C7"
          strokeWidth="2"
          strokeDasharray="4 4"
          animate={{ strokeDashoffset: [0, -16] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: "linear" }}
        />
      </svg>
    );
  }

  return (
    <svg aria-hidden="true" viewBox="0 0 180 120" fill="none" className="h-28 w-44">
      <motion.circle
        cx="90"
        cy="60"
        r="38"
        stroke="#10B981"
        strokeOpacity="0.3"
        strokeWidth="2"
        strokeDasharray="6 6"
        animate={{ rotate: 360 }}
        transition={{ duration: 16, repeat: Infinity, ease: "linear" }}
      />
      <motion.circle
        cx="90"
        cy="60"
        r="24"
        fill="#ECFDF5"
        stroke="#10B981"
        strokeWidth="2"
        animate={{ scale: [0.95, 1.05, 0.95] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.path
        d="M80 60l7 7 14-15"
        stroke="#059669"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: false, amount: 0.4 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
      />
    </svg>
  );
}

export function LandingScrollStory() {
  const sectionRef = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start 0.85", "end 0.35"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 95,
    damping: 22,
  });

  const pathLength = useTransform(smoothProgress, [0, 1], [0.05, 1]);
  const orbY = useTransform(smoothProgress, [0, 1], [0, 320]);

  return (
    <section
      ref={sectionRef}
      aria-label="How Dogollab works"
      className="relative mx-auto max-w-6xl px-4 py-16 sm:px-8 sm:py-24"
    >
      <motion.div
        initial={{ opacity: 0, y: 28 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="mx-auto max-w-2xl text-center"
      >
        <span className="inline-flex items-center gap-2 rounded-full border border-[#625efd]/25 bg-white px-3.5 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-[#625efd]">
          WORKFLOW
        </span>
        <h2 className="mt-4 font-serif text-4xl tracking-[-0.03em] text-[#0E152B] sm:text-5xl">
          From first draft to{" "}
          <span className="italic text-[#625efd]">shared rhythm.</span>
        </h2>
      </motion.div>

      <div className="relative mt-14">
        {/* Scroll-driven animated SVG spine on desktop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-8 bottom-8 left-1/2 hidden w-16 -translate-x-1/2 lg:block"
        >
          <svg
            viewBox="0 0 64 520"
            preserveAspectRatio="none"
            fill="none"
            className="h-full w-full"
          >
            <path
              d="M32 0 C 56 120, 8 260, 32 390 C 44 455, 32 490, 32 520"
              stroke="#E3E6F0"
              strokeWidth="2"
              strokeDasharray="6 6"
            />
            <motion.path
              d="M32 0 C 56 120, 8 260, 32 390 C 44 455, 32 490, 32 520"
              stroke="#625efd"
              strokeWidth="3"
              strokeLinecap="round"
              style={{ pathLength }}
            />
          </svg>
          <motion.div
            style={{ y: orbY }}
            className="absolute top-0 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full border-2 border-white bg-[#625efd] shadow-md shadow-[#625efd]/50"
          />
        </div>

        <div className="space-y-8 lg:space-y-12">
          {STORY_STEPS.map((item, idx) => {
            const isEven = idx % 2 === 0;
            return (
              <motion.div
                key={item.step}
                initial={{
                  opacity: 0,
                  y: 44,
                  x: isEven ? -28 : 28,
                }}
                whileInView={{ opacity: 1, y: 0, x: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{
                  type: "spring",
                  stiffness: 110,
                  damping: 19,
                }}
                whileHover={{ y: -4 }}
                className={`relative grid grid-cols-1 items-center gap-6 rounded-3xl border border-[#E3E6F0] bg-white p-6 shadow-xs transition-shadow duration-200 hover:border-[#625efd]/40 hover:shadow-xl hover:shadow-[#625efd]/8 sm:p-8 lg:w-[46%] ${
                  isEven ? "lg:mr-auto" : "lg:ml-auto"
                }`}
              >
                <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
                  <div className="space-y-3">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase ${item.badgeBg}`}
                    >
                      {item.step} · {item.eyebrow}
                    </span>
                    <h3 className="text-xl font-semibold tracking-tight text-[#0E152B]">
                      {item.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#5B6275]">
                      {item.body}
                    </p>
                  </div>

                  <div className="shrink-0 rounded-2xl border border-[#E3E6F0] bg-[#F7F8FC] p-2">
                    <StoryStepSvg index={idx} />
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
