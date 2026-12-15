import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import {
  ImportValidationError,
  MAX_IMPORT_FILE_SIZE_BYTES,
  MAX_PDF_IMPORT_FILE_SIZE_BYTES,
  extractDocumentTitle,
  parseImportedFileToHtml,
  plainTextToHtml,
  validateImportFile,
} from "../import-parser";

describe("import-parser", () => {
  it("extracts a clean document title from filenames", () => {
    expect(extractDocumentTitle("Meeting Notes.md")).toBe("Meeting Notes");
    expect(extractDocumentTitle("folder/project-spec.v2.docx")).toBe(
      "project-spec.v2",
    );
    expect(extractDocumentTitle(".txt")).toBe(".txt");
  });

  it("parses .txt files into escaped paragraph HTML", async () => {
    const rawText = "Hello Dogollab\r\n\r\n<script>alert(1)</script> & notes";
    const result = await parseImportedFileToHtml({
      filename: "notes.txt",
      size: Buffer.byteLength(rawText),
      buffer: Buffer.from(rawText, "utf-8"),
    });

    expect(result.title).toBe("notes");
    expect(result.extension).toBe(".txt");
    expect(result.docType).toBe("DOCUMENT");
    expect(result.content).toBe(
      "<p>Hello Dogollab</p><p></p><p>&lt;script&gt;alert(1)&lt;/script&gt; &amp; notes</p>",
    );
    expect(plainTextToHtml("")).toBe("<p></p>");
  });

  it("parses .md files into semantic HTML", async () => {
    const markdown = "# Welcome\n\nThis is **bold** and a list:\n\n- Item 1\n- Item 2\n";
    const result = await parseImportedFileToHtml({
      filename: "README.MD",
      size: Buffer.byteLength(markdown),
      buffer: Buffer.from(markdown, "utf-8"),
    });

    expect(result.title).toBe("README");
    expect(result.extension).toBe(".md");
    expect(result.docType).toBe("DOCUMENT");
    expect(result.content).toContain("<h1>Welcome</h1>");
    expect(result.content).toContain("<strong>bold</strong>");
    expect(result.content).toContain("<li>Item 1</li>");
  });

  it("parses .pdf files preserving binary pages and extracting text cleanly", async () => {
    const pdfDoc = await PDFDocument.create();
    pdfDoc.addPage().drawText("First Page Contract");
    pdfDoc.addPage().drawText("Second Page Terms");
    const pdfBytes = await pdfDoc.save();

    const result = await parseImportedFileToHtml({
      filename: "vendor-contract.pdf",
      size: pdfBytes.byteLength,
      buffer: pdfBytes,
    });

    expect(result.title).toBe("vendor-contract");
    expect(result.extension).toBe(".pdf");
    expect(result.docType).toBe("PDF");
    expect(result.pdfPageCount).toBe(2);
    expect(result.pdfBytes?.byteLength).toBe(pdfBytes.byteLength);
    expect(result.content).toContain("First Page Contract");
    expect(result.content).toContain("Second Page Terms");
  });

  it("rejects unsupported file extensions, corrupt PDFs, and oversized files", async () => {
    expect(validateImportFile("report.pdf", 1024).ok).toBe(true);
    expect(validateImportFile("report.exe", 1024).ok).toBe(false);
    expect(validateImportFile("noextension", 1024).ok).toBe(false);
    expect(
      validateImportFile("huge.txt", MAX_IMPORT_FILE_SIZE_BYTES + 1).ok,
    ).toBe(false);
    expect(
      validateImportFile("huge.pdf", MAX_PDF_IMPORT_FILE_SIZE_BYTES + 1).ok,
    ).toBe(false);

    await expect(
      parseImportedFileToHtml({
        filename: "payload.exe",
        size: 16,
        buffer: Buffer.from("binary"),
      }),
    ).rejects.toBeInstanceOf(ImportValidationError);

    await expect(
      parseImportedFileToHtml({
        filename: "fake.pdf",
        size: 16,
        buffer: Buffer.from("not-really-a-pdf"),
      }),
    ).rejects.toBeInstanceOf(ImportValidationError);
  });
});
