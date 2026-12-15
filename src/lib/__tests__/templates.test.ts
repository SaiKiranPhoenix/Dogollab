import { describe, expect, it } from "vitest";
import { DOCUMENT_TEMPLATES, getDocumentTemplateById } from "../templates";
import { sanitizeDocumentHtml } from "../sanitize";

describe("starter document templates", () => {
  it("provides curated starter templates with non-empty sanitized HTML", () => {
    expect(DOCUMENT_TEMPLATES.length).toBeGreaterThanOrEqual(4);

    for (const template of DOCUMENT_TEMPLATES) {
      expect(template.id).toBeTruthy();
      expect(template.defaultTitle.length).toBeGreaterThan(3);
      expect(template.content).toContain("<h1>");
      expect(sanitizeDocumentHtml(template.content)).toContain("<h1>");
    }
  });

  it("looks up templates cleanly and returns null for unknown IDs", () => {
    expect(getDocumentTemplateById("meeting-notes")?.name).toBe("Meeting Notes");
    expect(getDocumentTemplateById("does-not-exist")).toBeNull();
    expect(getDocumentTemplateById(undefined)).toBeNull();
  });
});
