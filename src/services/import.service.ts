import { emitDomainEvent } from "@/lib/events";
import { parseImportedFileToHtml } from "@/lib/import-parser";
import { prisma } from "@/lib/prisma";
import { sanitizeDocumentHtml } from "@/lib/sanitize";
import { documentDetailSelect } from "./document.service";

export async function importDocumentForUser(
  ownerId: string,
  file: { filename: string; size: number; buffer: Uint8Array },
) {
  const parsed = await parseImportedFileToHtml(file);
  const safeContent = sanitizeDocumentHtml(parsed.content);

  const document = await prisma.document.create({
    data: {
      title: parsed.title,
      content: safeContent,
      ownerId,
    },
    select: documentDetailSelect,
  });

  emitDomainEvent({
    event: "document.imported",
    actorId: ownerId,
    documentId: document.id,
    metadata: { extension: parsed.extension },
  });

  return document;
}
