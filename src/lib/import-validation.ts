export const MAX_IMPORT_FILE_SIZE_BYTES = 2 * 1024 * 1024;
export const MAX_PDF_IMPORT_FILE_SIZE_BYTES = 10 * 1024 * 1024;
export const ALLOWED_IMPORT_EXTENSIONS = [
  ".txt",
  ".md",
  ".docx",
  ".pdf",
] as const;
export type AllowedImportExtension = (typeof ALLOWED_IMPORT_EXTENSIONS)[number];

export class ImportValidationError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "ImportValidationError";
    this.status = status;
  }
}

/**
 * Extracts the lowercased extension (including leading dot) from a filename.
 */
export function getFileExtension(filename: string): string {
  const trimmed = filename.trim();
  const lastDot = trimmed.lastIndexOf(".");
  if (lastDot <= 0 || lastDot === trimmed.length - 1) {
    return "";
  }
  return trimmed.slice(lastDot).toLowerCase();
}

/**
 * Derives a clean document title from an imported filename.
 */
export function extractDocumentTitle(filename: string): string {
  const baseName = filename.trim().split(/[/\\]/).pop() ?? "";
  const lastDot = baseName.lastIndexOf(".");
  const withoutExt = lastDot > 0 ? baseName.slice(0, lastDot) : baseName;
  const cleaned = withoutExt.trim();
  return cleaned || "Untitled Document";
}

/**
 * Validates the file extension and size against import constraints.
 */
export function validateImportFile(
  filename: string,
  sizeBytes: number,
):
  | { ok: true; extension: AllowedImportExtension }
  | { ok: false; error: string; status: number } {
  const ext = getFileExtension(filename);
  if (!ALLOWED_IMPORT_EXTENSIONS.includes(ext as AllowedImportExtension)) {
    return {
      ok: false,
      error:
        "Unsupported file type. Supports .txt, .md, .docx (max 2MB), and .pdf (max 10MB).",
      status: 400,
    };
  }

  const maxBytes =
    ext === ".pdf" ? MAX_PDF_IMPORT_FILE_SIZE_BYTES : MAX_IMPORT_FILE_SIZE_BYTES;
  const limitLabel = ext === ".pdf" ? "10MB" : "2MB";

  if (sizeBytes < 0 || sizeBytes > maxBytes) {
    return {
      ok: false,
      error: `File exceeds the ${limitLabel} maximum size limit.`,
      status: 400,
    };
  }

  return { ok: true, extension: ext as AllowedImportExtension };
}
