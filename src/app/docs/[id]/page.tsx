import { DocumentEditorClient } from "@/components/DocumentEditorClient";
import { getActiveUser } from "@/lib/active-user";
import { canReadDocument, getUserDocumentAccess } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import type { DocumentAccessLevel, DocumentRecord } from "@/types/dogollab";

export const dynamic = "force-dynamic";

export default async function DocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [users, activeUser, docRow] = await Promise.all([
    prisma.user.findMany({
      orderBy: { email: "asc" },
      select: { id: true, name: true, email: true },
    }),
    getActiveUser(),
    prisma.document.findUnique({
      where: { id },
      include: {
        owner: { select: { id: true, name: true, email: true } },
        shares: {
          orderBy: { createdAt: "asc" },
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
        },
      },
    }),
  ]);

  let initialDocument: DocumentRecord | null = null;
  let initialAccessLevel: DocumentAccessLevel = "NONE";
  let initialError: { status: number; message: string } | null = null;

  if (!docRow) {
    initialError = { status: 404, message: "Document not found." };
  } else if (!activeUser || !canReadDocument(docRow, activeUser.id)) {
    initialError = {
      status: 403,
      message: "You do not have permission to view this document.",
    };
  } else {
    initialAccessLevel = getUserDocumentAccess(docRow, activeUser.id);
    initialDocument = {
      ...docRow,
      createdAt: docRow.createdAt.toISOString(),
      updatedAt: docRow.updatedAt.toISOString(),
      shares: docRow.shares.map((share) => ({
        ...share,
        createdAt: share.createdAt.toISOString(),
      })),
    };
  }

  return (
    <DocumentEditorClient
      documentId={id}
      initialUsers={users}
      initialActiveUser={activeUser}
      initialDocument={initialDocument}
      initialAccessLevel={initialAccessLevel}
      initialError={initialError}
    />
  );
}
