"use client";

import { motion } from "framer-motion";

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 33 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/**
 * Ambient animated vector cluster rendered in the dashboard hero banner.
 * Uses subtle organic motion and deterministic coordinates for clean SSR hydration.
 */
export function DashboardBannerSvgs() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* Drifting paper plane / share vector */}
      <motion.svg
        viewBox="0 0 64 64"
        fill="none"
        className="absolute top-3 right-8 h-12 w-12 text-[#625efd]/25 sm:right-24 sm:h-14 sm:w-14"
        animate={{
          y: [0, -7, 0],
          x: [0, 5, 0],
          rotate: [-4, 4, -4],
        }}
        transition={{ duration: 6.5, repeat: Infinity, ease: "easeInOut" }}
      >
        <path
          d="M54 10L8 29l17 7 6 18 23-44z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M54 10L25 36"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </motion.svg>

      {/* Orbiting 4-point sparkles */}
      <motion.svg
        viewBox="0 0 48 48"
        fill="none"
        className="absolute right-4 bottom-2 h-9 w-9 text-sky-500/35 sm:right-8"
        animate={{
          scale: [0.9, 1.12, 0.9],
          rotate: [0, 18, 0],
          opacity: [0.45, 0.85, 0.45],
        }}
        transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
      >
        <path
          d="M24 4l3.6 12.4L40 20l-12.4 3.6L24 36l-3.6-12.4L8 20l12.4-3.6L24 4z"
          fill="currentColor"
        />
      </motion.svg>

      {/* Subtle animated ink ribbon across corner */}
      <motion.svg
        viewBox="0 0 220 90"
        fill="none"
        className="absolute -right-6 -bottom-4 h-24 w-56 text-[#625efd]/15"
      >
        <motion.path
          d="M10 68 C 52 22, 108 78, 152 34 C 176 10, 198 18, 214 8"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray="6 6"
          animate={{ strokeDashoffset: [0, -48] }}
          transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
        />
        <motion.circle
          cx="152"
          cy="34"
          r="5"
          fill="#625efd"
          fillOpacity="0.35"
          animate={{ scale: [1, 1.45, 1], opacity: [0.4, 0.9, 0.4] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
        />
      </motion.svg>

      {/* Floating geometric diamond */}
      <motion.svg
        viewBox="0 0 36 36"
        fill="none"
        className="absolute top-4 right-44 hidden h-7 w-7 text-emerald-500/35 md:block"
        animate={{
          y: [0, 6, 0],
          rotate: [0, 90, 180],
        }}
        transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
      >
        <rect
          x="18"
          y="4"
          width="19.8"
          height="19.8"
          rx="4"
          transform="rotate(45 18 4)"
          stroke="currentColor"
          strokeWidth="2"
        />
      </motion.svg>

      {/* Tiny pulsing cursor arrow */}
      <motion.svg
        viewBox="0 0 32 32"
        fill="none"
        className="absolute bottom-3 left-1/2 hidden h-6 w-6 text-amber-500/45 lg:block"
        animate={{
          x: [0, 18, 6, 0],
          y: [0, -8, 4, 0],
        }}
        transition={{ duration: 7.5, repeat: Infinity, ease: "easeInOut" }}
      >
        <path
          d="M7 5l16 9-7 2-3 7-6-18z"
          fill="currentColor"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </motion.svg>
    </div>
  );
}

/**
 * Deterministic "random" subtle animated corner SVG motif for document cards.
 */
export function DocumentCardAccentSvg({ seed }: { seed: string }) {
  const variant = hashString(seed) % 5;

  switch (variant) {
    case 0:
      return (
        <motion.svg
          aria-hidden="true"
          viewBox="0 0 48 48"
          fill="none"
          className="pointer-events-none absolute top-3 right-11 h-8 w-8 text-[#625efd]/20 transition-opacity duration-200 group-hover:text-[#625efd]/45"
          animate={{ rotate: [0, 14, 0], scale: [1, 1.08, 1] }}
          transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
        >
          <path
            d="M24 6l2.5 9.5L36 18l-9.5 2.5L24 30l-2.5-9.5L12 18l9.5-2.5L24 6z"
            fill="currentColor"
          />
          <circle cx="37" cy="33" r="2.5" fill="currentColor" />
        </motion.svg>
      );

    case 1:
      return (
        <motion.svg
          aria-hidden="true"
          viewBox="0 0 56 32"
          fill="none"
          className="pointer-events-none absolute top-4 right-11 h-6 w-11 text-sky-500/25 transition-opacity duration-200 group-hover:text-sky-500/55"
        >
          <motion.path
            d="M4 20 Q 14 6, 26 18 T 52 14"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            animate={{ pathLength: [0.35, 1, 0.35] }}
            transition={{ duration: 4.8, repeat: Infinity, ease: "easeInOut" }}
          />
        </motion.svg>
      );

    case 2:
      return (
        <motion.svg
          aria-hidden="true"
          viewBox="0 0 44 44"
          fill="none"
          className="pointer-events-none absolute top-3 right-11 h-8 w-8 text-emerald-500/25 transition-opacity duration-200 group-hover:text-emerald-500/50"
          animate={{ y: [0, -3, 0] }}
          transition={{ duration: 4.2, repeat: Infinity, ease: "easeInOut" }}
        >
          <circle cx="22" cy="22" r="14" stroke="currentColor" strokeWidth="1.6" strokeDasharray="4 4" />
          <motion.circle
            cx="22"
            cy="22"
            r="5"
            fill="currentColor"
            animate={{ scale: [0.85, 1.25, 0.85] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          />
        </motion.svg>
      );

    case 3:
      return (
        <motion.svg
          aria-hidden="true"
          viewBox="0 0 44 44"
          fill="none"
          className="pointer-events-none absolute top-3 right-11 h-8 w-8 text-amber-500/25 transition-opacity duration-200 group-hover:text-amber-500/55"
          animate={{ rotate: [-6, 8, -6] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
        >
          <rect
            x="10"
            y="10"
            width="16"
            height="20"
            rx="3"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <rect
            x="17"
            y="15"
            width="16"
            height="20"
            rx="3"
            fill="white"
            fillOpacity="0.6"
            stroke="currentColor"
            strokeWidth="1.8"
          />
        </motion.svg>
      );

    default:
      return (
        <motion.svg
          aria-hidden="true"
          viewBox="0 0 48 48"
          fill="none"
          className="pointer-events-none absolute top-3 right-11 h-8 w-8 text-violet-500/25 transition-opacity duration-200 group-hover:text-violet-500/50"
          animate={{ x: [0, 3, 0], y: [0, -3, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        >
          <path
            d="M12 10l22 12-9 3-4 9-9-24z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </motion.svg>
      );
  }
}

export function EmptyDocsIllustration() {
  return (
    <motion.svg
      aria-hidden="true"
      viewBox="0 0 120 96"
      fill="none"
      className="mx-auto h-24 w-28"
    >
      <motion.rect
        x="26"
        y="14"
        width="56"
        height="68"
        rx="10"
        fill="#FFFFFF"
        stroke="#E3E6F0"
        strokeWidth="2"
        animate={{ y: [0, -3, 0] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.path
        d="M38 34h32M38 46h24M38 58h18"
        stroke="#625efd"
        strokeOpacity="0.55"
        strokeWidth="3"
        strokeLinecap="round"
        initial={{ pathLength: 0.2 }}
        animate={{ pathLength: [0.3, 1, 0.3] }}
        transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.g
        animate={{ x: [0, 8, 0], y: [0, -5, 0] }}
        transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut" }}
      >
        <path
          d="M78 46l18 10-7.5 2.5L85 66l-7-20z"
          fill="#625efd"
          stroke="#FFFFFF"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </motion.g>
      <motion.circle
        cx="20"
        cy="26"
        r="4"
        fill="#38BDF8"
        fillOpacity="0.55"
        animate={{ scale: [0.8, 1.3, 0.8] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      />
    </motion.svg>
  );
}

export function EmptySharedIllustration() {
  return (
    <motion.svg
      aria-hidden="true"
      viewBox="0 0 120 96"
      fill="none"
      className="mx-auto h-24 w-28"
    >
      <motion.circle
        cx="38"
        cy="46"
        r="16"
        fill="#F7F8FC"
        stroke="#625efd"
        strokeOpacity="0.45"
        strokeWidth="2"
        animate={{ x: [0, -2, 0] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.circle
        cx="82"
        cy="46"
        r="16"
        fill="#FFFFFF"
        stroke="#0284C7"
        strokeOpacity="0.55"
        strokeWidth="2"
        animate={{ x: [0, 2, 0] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.path
        d="M54 46h12"
        stroke="#10B981"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray="3 3"
        animate={{ strokeDashoffset: [0, -12] }}
        transition={{ duration: 1.8, repeat: Infinity, ease: "linear" }}
      />
      <circle cx="38" cy="43" r="4.5" fill="#625efd" fillOpacity="0.7" />
      <circle cx="82" cy="43" r="4.5" fill="#0284C7" fillOpacity="0.7" />
    </motion.svg>
  );
}
