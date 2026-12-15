import Link from "next/link";
import { LandingCapabilities } from "@/components/LandingCapabilities";
import { LandingFooter } from "@/components/LandingFooter";
import { LandingHeroShowcase } from "@/components/LandingHeroShowcase";
import { LandingNavbar } from "@/components/LandingNavbar";
import { LandingScrollStory } from "@/components/LandingScrollStory";
import { getCurrentUser } from "@/lib/current-user";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const user = await getCurrentUser();
  const isSignedIn = Boolean(user);

  const primaryHref = isSignedIn ? "/dashboard" : "/login";
  const primaryLabel = isSignedIn ? "Open Workspace" : "Get Started";
  const importHref = isSignedIn
    ? "/dashboard?import=true"
    : "/login?callbackUrl=%2Fdashboard%3Fimport%3Dtrue";

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#F7F8FC] text-[#0E152B]">
      <LandingNavbar isSignedIn={isSignedIn} userName={user?.name} />

      <main>
        {/* Hero Section */}
        <section className="bg-editorial-grid relative mx-auto max-w-6xl px-4 pt-14 pb-16 text-center sm:px-8 sm:pt-24 sm:pb-24">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-8 mx-auto h-72 max-w-2xl rounded-full bg-[radial-gradient(circle,rgba(98,94,253,0.16)_0%,rgba(56,189,248,0.08)_50%,transparent_75%)] blur-2xl"
          />

          <div className="relative">
            <div className="inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-full border border-[#625efd]/25 bg-white px-3.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[#625efd] shadow-xs sm:text-[11px] sm:tracking-[0.12em]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#625efd]" />
              COLLABORATIVE DOCUMENTS · LIVE SYNC
            </div>

            <h1 className="mx-auto mt-6 max-w-3xl font-serif text-5xl leading-[1.03] tracking-[-0.03em] text-[#0E152B] sm:text-7xl">
              Write together,{" "}
              <span className="italic text-[#625efd]">without the noise.</span>
            </h1>

            <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-[#5B6275] sm:text-[17px]">
              Share documents by email or link, edit live side by side, and keep
              every draft synced seamlessly on the go.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href={primaryHref}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#625efd] px-6 py-2.5 text-sm font-medium text-white shadow-sm shadow-[#625efd]/30 transition-all duration-150 ease-out hover:bg-[#514ce8] active:scale-[0.98]"
              >
                <span>{primaryLabel}</span>
                <span aria-hidden="true">→</span>
              </Link>
              <Link
                href={importHref}
                className="inline-flex items-center rounded-full border border-[#E3E6F0] bg-white px-5 py-2.5 text-sm font-medium text-[#0E152B] transition-colors duration-150 hover:border-[#625efd]/45 hover:text-[#625efd] active:scale-[0.98]"
              >
                Import a document
              </Link>
            </div>

            <LandingHeroShowcase />
          </div>
        </section>

        <LandingScrollStory />
        <LandingCapabilities />
        <LandingFooter isSignedIn={isSignedIn} />
      </main>
    </div>
  );
}
