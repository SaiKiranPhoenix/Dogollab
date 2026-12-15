import { AlertCircle, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { AppError } from "@/lib/http";
import { resolveShareTokenForUser } from "@/services/share.service";

export const dynamic = "force-dynamic";

export default async function ShareLinkPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const [{ token }, user] = await Promise.all([params, getCurrentUser()]);

  if (!user) {
    redirect(`/login?callbackUrl=${encodeURIComponent(`/share/${token}`)}`);
  }

  let targetDocumentId: string | null = null;
  let errorMessage: string | null = null;

  try {
    const resolved = await resolveShareTokenForUser(token, user);
    targetDocumentId = resolved.documentId;
  } catch (error) {
    if (error instanceof AppError) {
      errorMessage = error.message;
    } else {
      errorMessage = "Unable to open this shared link.";
    }
  }

  if (targetDocumentId) {
    redirect(`/docs/${targetDocumentId}`);
  }

  return (
    <div className="bg-editorial-grid flex min-h-screen items-center justify-center bg-[#F7F8FC] px-4 py-12 text-[#0E152B]">
      <div className="w-full max-w-md rounded-2xl border border-[#E3E6F0] bg-white p-8 text-center shadow-[0_20px_50px_-24px_rgba(14,21,43,0.16)]">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-amber-200 bg-amber-50 text-amber-600">
          <AlertCircle className="h-5 w-5" />
        </div>
        <h1 className="mt-4 text-lg font-semibold text-[#0E152B]">
          Unable to open shared link
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5B6275]">
          {errorMessage ?? "This share link is unavailable."}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#625efd] px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#514ce8]"
          >
            <ArrowLeft className="h-4 w-4" />
            Go to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
