import { describe, expect, it } from "vitest";
import { sanitizeDocumentHtml } from "../sanitize";

describe("sanitizeDocumentHtml", () => {
  it("strips dangerous tags, event handlers, and javascript URLs", () => {
    const dirty =
      '<h1 onclick="alert(1)">Title</h1>' +
      '<script>alert("xss")</script>' +
      '<p><img src="x" onerror="alert(2)">Hello</p>' +
      '<p><a href="javascript:alert(3)">Bad link</a></p>';

    const clean = sanitizeDocumentHtml(dirty);

    expect(clean).not.toContain("<script");
    expect(clean).not.toContain("onclick");
    expect(clean).not.toContain("onerror");
    expect(clean).not.toContain("<img");
    expect(clean).not.toContain("javascript:");
    expect(clean).toContain("<h1>Title</h1>");
    expect(clean).toContain("<p>Hello</p>");
  });

  it("preserves safe Tiptap formatting tags and safe links", () => {
    const safe =
      '<h1>Heading</h1><h2>Subheading</h2><p><strong>Bold</strong> <em>Italic</em> <u>Underline</u> <a href="https://example.com">Link</a></p><ul><li>Item 1</li></ul><ol><li>First</li></ol>';

    const clean = sanitizeDocumentHtml(safe);

    expect(clean).toContain("<h1>Heading</h1>");
    expect(clean).toContain("<h2>Subheading</h2>");
    expect(clean).toContain("<strong>Bold</strong>");
    expect(clean).toContain("<em>Italic</em>");
    expect(clean).toContain("<u>Underline</u>");
    expect(clean).toContain('href="https://example.com"');
    expect(clean).toContain('rel="noopener noreferrer"');
    expect(clean).toContain("<ul><li>Item 1</li></ul>");
    expect(clean).toContain("<ol><li>First</li></ol>");
  });

  it("preserves comment and suggestion attributes while stripping injected handlers", () => {
    const html =
      '<p><mark data-comment-id="c-1" onclick="alert(1)">Note</mark> ' +
      '<ins data-suggestion-id="s-1" data-author-id="u-1" data-author-name="Alice">Added</ins> ' +
      '<del data-suggestion-id="s-1" onmouseover="alert(2)">Removed</del></p>';

    const clean = sanitizeDocumentHtml(html);

    expect(clean).toContain('<mark data-comment-id="c-1">Note</mark>');
    expect(clean).toContain('data-suggestion-id="s-1"');
    expect(clean).toContain("<ins ");
    expect(clean).toContain("<del ");
    expect(clean).not.toContain("onclick");
    expect(clean).not.toContain("onmouseover");
  });
});
