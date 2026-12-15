import mammoth from "mammoth";
import { marked } from "marked";
import {
  ALLOWED_IMPORT_EXTENSIONS,
  MAX_IMPORT_FILE_SIZE_BYTES,
  extractDocumentTitle,
  getFileExtension,
  validateImportFile,
  type AllowedImportExtension,
} from "./import-validation";

export {
  ALLOWED_IMPORT_EXTENSIONS,
  MAX_IMPORT_FILE_SIZE_BYTES,
  extractDocumentTitle,
  getFileExtension,
  validateImportFile,
  type AllowedImportExtension,
};

export class ImportValidationError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "ImportValidationError";
    this.status = status;
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Converts plain text into paragraph-wrapped HTML safe for Tiptap.
 */
export function plainTextToHtml(text: string): string {
  const normalized = text.replace(/\r\n?/g, "\n");
  if (!normalized) {
    return "<p></p>";
  }
  return normalized
    .split("\n")
    .map((line) => (line === "" ? "<p></p>" : `<p>${escapeHtml(line)}</p>`))
    .join("");
}

/**
 * Parses an uploaded .txt, .md, or .docx buffer into HTML and derives a title.
 */
export async function parseImportedFileToHtml(params: {
  filename: string;
  size: number;
  buffer: Buffer | Uint8Array;
}): Promise<{
  title: string;
  content: string;
  extension: AllowedImportExtension;
}> {
  const validation = validateImportFile(params.filename, params.size);
  if (!validation.ok) {
    throw new ImportValidationError(validation.error, validation.status);
  }

  const nodeBuffer = Buffer.isBuffer(params.buffer)
    ? params.buffer
    : Buffer.from(params.buffer);

  let content = "";

  if (validation.extension === ".txt") {
    content = plainTextToHtml(nodeBuffer.toString("utf-8"));
  } else if (validation.extension === ".md") {
    const markdown = nodeBuffer.toString("utf-8");
    const parsed = await marked.parse(markdown);
    content = parsed.trim() || "<p></p>";
  } else {
    const result = await mammoth.convertToHtml({ buffer: nodeBuffer });
    content = result.value.trim() || "<p></p>";
  }

  return {
    title: extractDocumentTitle(params.filename),
    content,
    extension: validation.extension,
  };
}
