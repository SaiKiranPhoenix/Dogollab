import { redirect } from "next/navigation";
import { DashboardClient } from "@/components/DashboardClient";
import { getCurrentUser } from "@/lib/current-user";
import { listDocumentsForUser } from "@/services/document.service";
import {
  serializeDocumentSummary,
  serializeSharedDocument,
} from "@/lib/serialize";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ import?: string }>;
}) {
  const [{ import: importFlag }, user] = await Promise.all([
    searchParams,
    getCurrentUser(),
  ]);

  if (!user) {
    const requestedPath =
      importFlag === "true" ? "/dashboard?import=true" : "/dashboard";
    redirect(`/login?callbackUrl=${encodeURIComponent(requestedPath)}`);
  }

  const docs = await listDocumentsForUser(user.id);
  const owned = docs.owned.map(serializeDocumentSummary);
  const shared = docs.shared.map(serializeSharedDocument);

  return (
    <DashboardClient
      activeUser={user}
      initialOwned={owned}
      initialShared={shared}
      initialImportOpen={importFlag === "true"}
    />
  );
}
