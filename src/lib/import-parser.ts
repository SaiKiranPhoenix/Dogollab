import mammoth from "mammoth";
import { marked } from "marked";
import { PDFDocument } from "pdf-lib";
import { extractText } from "unpdf";
import {
  ALLOWED_IMPORT_EXTENSIONS,
  ImportValidationError,
  MAX_IMPORT_FILE_SIZE_BYTES,
  MAX_PDF_IMPORT_FILE_SIZE_BYTES,
  extractDocumentTitle,
  getFileExtension,
  validateImportFile,
  type AllowedImportExtension,
} from "./import-validation";

export {
  ALLOWED_IMPORT_EXTENSIONS,
  ImportValidationError,
  MAX_IMPORT_FILE_SIZE_BYTES,
  MAX_PDF_IMPORT_FILE_SIZE_BYTES,
  extractDocumentTitle,
  getFileExtension,
  validateImportFile,
  type AllowedImportExtension,
};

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

function pdfPagesToHtml(pages: string[]): string {
  const blocks: string[] = [];
  pages.forEach((rawPageText, index) => {
    const trimmed = rawPageText.replace(/\r\n?/g, "\n").trim();
    if (!trimmed) {
      return;
    }
    if (pages.length > 1) {
      blocks.push(`<h2>Page ${index + 1}</h2>`);
    }
    const paragraphs = trimmed
      .split(/\n{2,}|\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    for (const para of paragraphs) {
      blocks.push(`<p>${escapeHtml(para)}</p>`);
    }
  });
  return blocks.join("") || "<p>PDF Document</p>";
}

function hasPdfHeader(buffer: Buffer): boolean {
  const head = buffer.subarray(0, 1024).toString("latin1");
  return head.includes("%PDF-");
}

/**
 * Parses an uploaded .txt, .md, .docx, or .pdf buffer into sanitized HTML
 * and (for PDFs) validates binary structure and page metadata.
 */
export async function parseImportedFileToHtml(params: {
  filename: string;
  size: number;
  buffer: Buffer | Uint8Array;
}): Promise<{
  title: string;
  content: string;
  extension: AllowedImportExtension;
  docType: "DOCUMENT" | "PDF";
  pdfBytes?: Buffer;
  pdfPageCount?: number;
}> {
  const validation = validateImportFile(params.filename, params.size);
  if (!validation.ok) {
    throw new ImportValidationError(validation.error, validation.status);
  }

  const nodeBuffer = Buffer.isBuffer(params.buffer)
    ? params.buffer
    : Buffer.from(params.buffer);

  if (validation.extension === ".pdf") {
    if (!hasPdfHeader(nodeBuffer)) {
      throw new ImportValidationError(
        "Invalid PDF file. Please upload an uncorrupted PDF document.",
        400,
      );
    }

    let pageCount = 1;
    try {
      const pdfDoc = await PDFDocument.load(nodeBuffer, {
        ignoreEncryption: false,
      });
      pageCount = Math.max(1, pdfDoc.getPageCount());
    } catch (error) {
      const message =
        error instanceof Error && error.message.toLowerCase().includes("encrypt")
          ? "Password-protected or encrypted PDFs cannot be imported yet."
          : "Could not read this PDF file. Please check that it is valid.";
      throw new ImportValidationError(message, 400);
    }

    let extractedPages: string[] = [];
    try {
      const extracted = await extractText(new Uint8Array(nodeBuffer), {
        mergePages: false,
      });
      extractedPages = Array.isArray(extracted.text)
        ? extracted.text
        : [String(extracted.text ?? "")];
    } catch {
      extractedPages = [];
    }

    return {
      title: extractDocumentTitle(params.filename),
      content: pdfPagesToHtml(extractedPages),
      extension: ".pdf",
      docType: "PDF",
      pdfBytes: nodeBuffer,
      pdfPageCount: pageCount,
    };
  }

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
    docType: "DOCUMENT",
  };
}
