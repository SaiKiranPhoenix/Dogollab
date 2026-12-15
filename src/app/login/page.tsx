import { redirect } from "next/navigation";
import { LoginCard } from "@/components/LoginCard";
import { getCurrentUser } from "@/lib/current-user";

export const dynamic = "force-dynamic";

function sanitizeCallbackUrl(raw: string | undefined): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/dashboard";
  }
  return raw;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}) {
  const user = await getCurrentUser();
  if (user) {
    redirect("/dashboard");
  }

  const { callbackUrl, error } = await searchParams;
  return (
    <LoginCard
      callbackUrl={sanitizeCallbackUrl(callbackUrl)}
      errorCode={error}
    />
  );
}
