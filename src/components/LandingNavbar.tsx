"use client";

import { motion, useScroll, useSpring } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

interface LandingNavbarProps {
  isSignedIn: boolean;
  userName?: string | null;
}

export function LandingNavbar({ isSignedIn, userName }: LandingNavbarProps) {
  const [scrolled, setScrolled] = useState(false);

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 26,
    restDelta: 0.001,
  });

  useEffect(() => {
    function handleScroll() {
      setScrolled(window.scrollY > 8);
    }
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 bg-[#F7F8FC]/85 backdrop-blur-md transition-[border-color,box-shadow] duration-200 ${
        scrolled
          ? "border-b border-[#E3E6F0] shadow-[0_1px_12px_rgba(14,21,43,0.04)]"
          : "border-b border-transparent"
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:gap-4 sm:px-8">
        <Link
          href="/"
          className="inline-flex shrink-0 items-center gap-2.5 text-[#0E152B] transition-opacity duration-150 hover:opacity-85"
        >
          <Image
            src="/dogollab-logo.svg"
            alt="Dogollab logo"
            width={30}
            height={30}
            className="h-7.5 w-7.5 object-contain"
          />
          <span className="text-[15px] font-bold tracking-tight text-[#0E152B]">
            Dogollab
          </span>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="flex shrink-0 items-center gap-3 sm:gap-6"
        >
          <a
            href="#features"
            className="hidden text-[13px] font-medium text-[#5B6275] transition-colors duration-150 hover:text-[#625efd] sm:inline"
          >
            Features
          </a>

          <span
            aria-hidden="true"
            className="hidden h-4 w-px bg-[#E3E6F0] sm:inline-block"
          />

          {isSignedIn ? (
            <>
              {userName && (
                <Link
                  href="/profile"
                  title="Open profile"
                  className="hidden rounded-full border border-[#E3E6F0] bg-white px-3 py-1 text-[12px] font-medium text-[#0E152B] transition-colors duration-150 hover:border-[#625efd]/45 hover:text-[#625efd] md:inline-flex"
                >
                  {userName}
                </Link>
              )}
              <Link
                href="/dashboard"
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#625efd] px-3.5 py-1.5 text-[12px] font-medium text-white shadow-xs shadow-[#625efd]/25 transition-all duration-150 ease-out hover:bg-[#514ce8] active:scale-[0.98] sm:px-4 sm:text-[13px]"
              >
                <span>Open Workspace</span>
                <span aria-hidden="true">→</span>
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="whitespace-nowrap text-[12px] font-medium text-[#5B6275] transition-colors duration-150 hover:text-[#625efd] sm:text-[13px]"
              >
                Sign in
              </Link>
              <Link
                href="/login"
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#625efd] px-3.5 py-1.5 text-[12px] font-medium text-white shadow-xs shadow-[#625efd]/25 transition-all duration-150 ease-out hover:bg-[#514ce8] active:scale-[0.98] sm:px-4 sm:text-[13px]"
              >
                <span>Get Started</span>
                <span aria-hidden="true">→</span>
              </Link>
            </>
          )}
        </nav>
      </div>

      <motion.div
        aria-hidden="true"
        style={{ scaleX: smoothProgress }}
        className="h-[2px] w-full origin-left bg-[#625efd]"
      />
    </header>
  );
}
