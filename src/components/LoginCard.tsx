"use client";

import { ArrowLeft, Loader2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useState } from "react";

interface LoginCardProps {
  callbackUrl: string;
  errorCode?: string;
}

function GoogleMark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-4 w-4 shrink-0"
    >
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function LoginCard({ callbackUrl, errorCode }: LoginCardProps) {
  const [signingIn, setSigningIn] = useState(false);

  async function handleGoogleSignIn() {
    setSigningIn(true);
    await signIn("google", { callbackUrl });
  }

  return (
    <div className="bg-editorial-grid relative flex min-h-screen flex-col items-center justify-center bg-[#F7F8FC] px-4 py-12 text-[#0E152B]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/4 mx-auto h-72 max-w-xl rounded-full bg-[radial-gradient(circle,rgba(98,94,253,0.14)_0%,transparent_70%)] blur-2xl"
      />

      <div className="relative w-full max-w-md rounded-2xl border border-[#E3E6F0] bg-white p-8 shadow-[0_20px_50px_-24px_rgba(98,94,253,0.22)] sm:p-10">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-medium text-[#5B6275] transition-colors duration-150 hover:text-[#625efd]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to home
          </Link>
          <span className="font-mono text-[11px] text-[#5B6275]">Sign in</span>
        </div>

        <div className="mt-8 text-center">
          <Image
            src="/dogollab-logo.svg"
            alt="Dogollab logo"
            width={48}
            height={48}
            className="mx-auto h-12 w-12 rounded-xl border border-[#625efd]/20 bg-white p-1 object-contain shadow-xs"
          />
          <h1 className="mt-5 font-serif text-4xl tracking-[-0.03em] text-[#0E152B]">
            Welcome to <span className="italic text-[#625efd]">Dogollab.</span>
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#5B6275]">
            Sign in with your Google account to access your documents, import
            files, and collaborate with teammates.
          </p>
        </div>

        {errorCode && (
          <div
            role="alert"
            className="mt-6 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-center text-xs text-red-700"
          >
            Unable to complete sign-in. Please try again.
          </div>
        )}

        <div className="mt-7">
          <button
            type="button"
            onClick={() => void handleGoogleSignIn()}
            disabled={signingIn}
            className="inline-flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#E3E6F0] bg-white px-4 py-3 text-sm font-semibold text-[#0E152B] shadow-xs transition-all duration-150 hover:border-[#625efd]/45 hover:bg-[#F7F8FC] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {signingIn ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#625efd]" />
            ) : (
              <GoogleMark />
            )}
            <span>
              {signingIn ? "Redirecting to Google..." : "Continue with Google"}
            </span>
          </button>
        </div>

        <p className="mt-6 text-center text-xs text-[#5B6275]">
          Protected workspace · Only invited teammates can view or edit your
          shared documents.
        </p>
      </div>
    </div>
  );
}
