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
          initial={{ opacity: 0, y: 40, scale: 0.97 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden rounded-3xl border border-[#625efd]/25 bg-white px-6 py-16 text-center shadow-[0_20px_50px_-24px_rgba(98,94,253,0.28)] sm:px-12 sm:py-20"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(98,94,253,0.12),transparent_65%)]"
          />
          <div className="relative">
            <Image
              src="/dogollab-logo.svg"
              alt="Dogollab logo"
              width={48}
              height={48}
              className="mx-auto mb-5 h-12 w-12 rounded-xl border border-[#625efd]/20 bg-white p-1 object-contain shadow-xs"
            />
            <h2 className="font-serif text-4xl tracking-[-0.03em] text-[#0E152B] sm:text-6xl">
              Start with a{" "}
              <span className="italic text-[#625efd]">blank page.</span>
            </h2>
            <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-[#5B6275]">
              Sign in with Google to create documents, import existing files,
              and share with your team.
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
