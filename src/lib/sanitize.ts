import sanitizeHtml from "sanitize-html";

const ALLOWED_TAGS = [
  "p",
  "h1",
  "h2",
  "strong",
  "em",
  "u",
  "ul",
  "ol",
  "li",
  "br",
  "a",
  "mark",
  "ins",
  "del",
];

/**
 * Sanitizes document HTML to allow only safe Tiptap formatting tags,
 * comment highlights, and suggestion diff tags.
 */
export function sanitizeDocumentHtml(html: string): string {
  const cleaned = sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      a: ["href", "target", "rel"],
      mark: ["data-comment-id"],
      ins: ["data-suggestion-id", "data-author-id", "data-author-name"],
      del: ["data-suggestion-id", "data-author-id", "data-author-name"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    disallowedTagsMode: "discard",
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs: {
          ...attribs,
          rel: "noopener noreferrer",
        },
      }),
    },
  }).trim();

  return cleaned || "<p></p>";
}
