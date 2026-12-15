import { sanitizeDocumentHtml } from "./sanitize";

function decodeHtmlEntities(input: string): string {
  return input
    .replaceAll("&nbsp;", " ")
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'");
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ""));
}

function inlineHtmlToMarkdown(html: string): string {
  let out = html;

  // Omit unaccepted suggested deletions cleanly from exported Markdown
  out = out.replace(/<del\b[^>]*>[\s\S]*?<\/del>/gi, "");

  // Unwrap comment highlights and accepted/pending insertions
  out = out.replace(/<\/?(?:mark|ins)\b[^>]*>/gi, "");

  // Line breaks
  out = out.replace(/<br\s*\/?>/gi, "  \n");

  // Links
  out = out.replace(
    /<a\b[^>]*href=["']([^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi,
    (_m, href: string, text: string) =>
      `[${inlineHtmlToMarkdown(text).trim()}](${decodeHtmlEntities(href)})`,
  );

  // Code
  out = out.replace(
    /<code\b[^>]*>([\s\S]*?)<\/code>/gi,
    (_m, text: string) => `\`${stripTags(text)}\``,
  );

  // Bold & Italic
  out = out.replace(
    /<(?:strong|b)\b[^>]*>([\s\S]*?)<\/(?:strong|b)>/gi,
    (_m, text: string) => `**${inlineHtmlToMarkdown(text)}**`,
  );
  out = out.replace(
    /<(?:em|i)\b[^>]*>([\s\S]*?)<\/(?:em|i)>/gi,
    (_m, text: string) => `*${inlineHtmlToMarkdown(text)}*`,
  );

  // Clean remaining inline tags
  return stripTags(out).replace(/[ \t]+\n/g, "\n").trim();
}

function convertListItems(listHtml: string, ordered: boolean): string {
  const items: string[] = [];
  const itemRegex = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;
  let match: RegExpExecArray | null;
  let index = 1;

  while ((match = itemRegex.exec(listHtml)) !== null) {
    const inner = match[1].replace(/<\/?p\b[^>]*>/gi, "");
    const text = inlineHtmlToMarkdown(inner).replace(/\n+/g, " ");
    if (text) {
      items.push(ordered ? `${index}. ${text}` : `- ${text}`);
      index += 1;
    }
  }

  return items.join("\n");
}

/**
 * Converts sanitized Tiptap document HTML into clean GitHub-flavored Markdown.
 */
export function htmlToMarkdown(title: string, html: string): string {
  const safeHtml = sanitizeDocumentHtml(html);
  const blocks: string[] = [];

  const blockRegex =
    /<(h1|h2|h3|p|ul|ol|blockquote)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let match: RegExpExecArray | null;

  while ((match = blockRegex.exec(safeHtml)) !== null) {
    const tag = match[1].toLowerCase();
    const inner = match[2];

    if (tag === "h1") {
      const text = inlineHtmlToMarkdown(inner);
      if (text) blocks.push(`# ${text}`);
    } else if (tag === "h2") {
      const text = inlineHtmlToMarkdown(inner);
      if (text) blocks.push(`## ${text}`);
    } else if (tag === "h3") {
      const text = inlineHtmlToMarkdown(inner);
      if (text) blocks.push(`### ${text}`);
    } else if (tag === "blockquote") {
      const text = inlineHtmlToMarkdown(inner.replace(/<\/?p\b[^>]*>/gi, "\n"));
      if (text) {
        blocks.push(
          text
            .split("\n")
            .map((line) => `> ${line}`)
            .join("\n"),
        );
      }
    } else if (tag === "ul") {
      const listMd = convertListItems(inner, false);
      if (listMd) blocks.push(listMd);
    } else if (tag === "ol") {
      const listMd = convertListItems(inner, true);
      if (listMd) blocks.push(listMd);
    } else if (tag === "p") {
      const text = inlineHtmlToMarkdown(inner);
      if (text) blocks.push(text);
    }
  }

  const trimmedTitle = title.trim() || "Untitled Document";
  const firstBlock = blocks[0] ?? "";
  const hasMatchingTopHeading =
    firstBlock.toLowerCase() === `# ${trimmedTitle.toLowerCase()}`;

  const outputBlocks = hasMatchingTopHeading
    ? blocks
    : [`# ${trimmedTitle}`, ...blocks];

  return `${outputBlocks.join("\n\n").trim()}\n`;
}

/**
 * Builds a clean standalone HTML file for portable export.
 */
export function buildStandaloneHtml(title: string, html: string): string {
  const safeHtml = sanitizeDocumentHtml(html);
  const safeTitle = (title.trim() || "Untitled Document")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${safeTitle}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 740px; margin: 48px auto; padding: 0 24px; color: #0e152b; line-height: 1.7; }
    h1 { font-size: 2rem; line-height: 1.25; margin-bottom: 1rem; }
    h2 { font-size: 1.375rem; margin-top: 1.75rem; }
    ul, ol { padding-left: 1.5rem; }
    a { color: #625efd; }
    del { display: none; }
    ins { text-decoration: none; }
    mark { background: transparent; color: inherit; }
  </style>
</head>
<body>
  <h1>${safeTitle}</h1>
  ${safeHtml}
</body>
</html>
`;
}

export function sanitizeDownloadFilename(title: string, ext: string): string {
  const base = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);

  return `${base || "untitled-document"}.${ext}`;
}

export function triggerFileDownload(
  filename: string,
  content: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
