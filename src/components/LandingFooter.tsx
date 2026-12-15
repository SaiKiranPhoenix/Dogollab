"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";

interface LandingFooterProps {
  isSignedIn: boolean;
}

export function LandingFooter({ isSignedIn }: LandingFooterProps) {
  const primaryHref = isSignedIn ? "/dashboard" : "/login";
  const primaryLabel = isSignedIn ? "Open Workspace" : "Get Started";

  return (
    <>
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-8 sm:py-28">
        <motion.div
          initial={{ opacity: 0, y: 48, scale: 0.96 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden rounded-3xl border border-[#625efd]/25 bg-white px-6 py-16 text-center shadow-[0_24px_60px_-24px_rgba(98,94,253,0.3)] sm:px-12 sm:py-20"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(98,94,253,0.14),transparent_65%)]"
          />

          {/* Decorative Animated Vector Accents */}
          <motion.svg
            aria-hidden="true"
            viewBox="0 0 80 80"
            fill="none"
            className="pointer-events-none absolute top-6 left-8 hidden h-16 w-16 text-[#625efd]/20 sm:block"
            animate={{ rotate: [0, 18, 0], y: [0, -6, 0] }}
            transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
          >
            <circle
              cx="40"
              cy="40"
              r="28"
              stroke="currentColor"
              strokeWidth="2"
              strokeDasharray="6 6"
            />
            <circle cx="40" cy="40" r="8" fill="currentColor" />
          </motion.svg>

          <motion.svg
            aria-hidden="true"
            viewBox="0 0 72 72"
            fill="none"
            className="pointer-events-none absolute right-10 bottom-8 hidden h-14 w-14 text-sky-500/25 sm:block"
            animate={{ rotate: [0, -15, 0], scale: [0.95, 1.08, 0.95] }}
            transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
          >
            <path
              d="M36 6l5 19 19 5-19 5-5 19-5-19-19-5 19-5 5-19z"
              fill="currentColor"
            />
          </motion.svg>

          <div className="relative">
            <motion.div
              animate={{ y: [0, -4, 0] }}
              transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
            >
              <Image
                src="/dogollab-logo.svg"
                alt="Dogollab logo"
                width={48}
                height={48}
                className="mx-auto mb-5 h-12 w-12 object-contain"
              />
            </motion.div>

            <h2 className="font-serif text-4xl tracking-[-0.03em] text-[#0E152B] sm:text-6xl">
              Start with a{" "}
              <span className="relative inline-block italic text-[#625efd]">
                blank page.
                <motion.svg
                  aria-hidden="true"
                  viewBox="0 0 220 14"
                  fill="none"
                  className="pointer-events-none absolute -bottom-2 left-0 w-full"
                >
                  <motion.path
                    d="M4 9 Q 110 2, 216 9"
                    stroke="#625efd"
                    strokeOpacity="0.45"
                    strokeWidth="3"
                    strokeLinecap="round"
                    initial={{ pathLength: 0 }}
                    whileInView={{ pathLength: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.9, delay: 0.25, ease: "easeOut" }}
                  />
                </motion.svg>
              </span>
            </h2>
            <p className="mx-auto mt-6 max-w-md text-sm leading-relaxed text-[#5B6275]">
              Sign in with Google to create documents, import existing files,
              and edit live with your team.
            </p>
            <div className="mt-8">
              <Link
                href={primaryHref}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#625efd] px-6 py-3 text-sm font-medium text-white shadow-sm shadow-[#625efd]/30 transition-all duration-150 ease-out hover:bg-[#514ce8] active:scale-[0.98]"
              >
                <span>{primaryLabel}</span>
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
        </motion.div>
      </section>

      <footer className="border-t border-[#E3E6F0] bg-[#F7F8FC]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-[#5B6275] sm:px-8">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-2 font-bold text-[#0E152B]">
              <Image
                src="/dogollab-logo.svg"
                alt="Dogollab logo"
                width={18}
                height={18}
                className="h-4.5 w-4.5 object-contain"
              />
              Dogollab
            </span>
            <span aria-hidden="true">·</span>
            <span>© {new Date().getFullYear()} Dogollab</span>
          </div>

          <Link
            href={primaryHref}
            className="font-medium text-[#5B6275] transition-colors duration-150 hover:text-[#625efd]"
          >
            {primaryLabel} →
          </Link>
        </div>
      </footer>
    </>
  );
}
