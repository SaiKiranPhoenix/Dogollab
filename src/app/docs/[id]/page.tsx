import { redirect } from "next/navigation";
import { DocumentEditorClient } from "@/components/DocumentEditorClient";
import { getCurrentUser } from "@/lib/current-user";
import { getDocumentForUser } from "@/services/document.service";
import { listAllUsers } from "@/services/user.service";
import { AppError } from "@/lib/http";
import { serializeDocumentDetail } from "@/lib/serialize";
import type { DocumentAccessLevel, DocumentRecord } from "@/types/dogollab";

export const dynamic = "force-dynamic";

export default async function DocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, user] = await Promise.all([params, getCurrentUser()]);

  if (!user) {
    redirect(`/login?callbackUrl=${encodeURIComponent(`/docs/${id}`)}`);
  }

  const users = await listAllUsers();

  let initialDocument: DocumentRecord | null = null;
  let initialAccessLevel: DocumentAccessLevel = "NONE";
  let initialError: { status: number; message: string } | null = null;

  try {
    const result = await getDocumentForUser(id, user.id);
    initialDocument = serializeDocumentDetail(result.document);
    initialAccessLevel = result.accessLevel;
  } catch (error) {
    if (error instanceof AppError) {
      initialError = { status: error.status, message: error.message };
    } else {
      initialError = { status: 500, message: "Failed to load document." };
    }
  }

  return (
    <DocumentEditorClient
      documentId={id}
      initialUsers={users}
      activeUser={user}
      initialDocument={initialDocument}
      initialAccessLevel={initialAccessLevel}
      initialError={initialError}
    />
  );
}
