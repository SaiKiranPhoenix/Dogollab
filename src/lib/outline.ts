export interface DocumentHeading {
  id: string;
  level: 1 | 2;
  text: string;
  pos?: number;
}

const ENTITY_MAP: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": " ",
};

function decodeBasicEntities(value: string): string {
  return value.replace(
    /&(amp|lt|gt|quot|nbsp|#39);/g,
    (match) => ENTITY_MAP[match] ?? match
  );
}

/**
 * Extracts ordered H1/H2 headings from serialized HTML so the outline can
 * hydrate deterministically and be unit-tested outside the DOM.
 */
export function extractHeadingsFromHtml(html: string): DocumentHeading[] {
  if (!html) {
    return [];
  }

  const headings: DocumentHeading[] = [];
  const pattern = /<h([12])(?:\s[^>]*)?>([\s\S]*?)<\/h\1>/gi;
  let match: RegExpExecArray | null = pattern.exec(html);
  let index = 0;

  while (match !== null) {
    const level = match[1] === "1" ? 1 : 2;
    const rawInner = match[2] ?? "";
    const text = decodeBasicEntities(rawInner.replace(/<[^>]+>/g, " "))
      .replace(/\s+/g, " ")
      .trim();

    if (text) {
      headings.push({
        id: `heading-html-${index}`,
        level,
        text,
      });
      index += 1;
    }

    match = pattern.exec(html);
  }

  return headings;
}

export function estimateReadingMinutes(wordCount: number): number {
  if (!Number.isFinite(wordCount) || wordCount <= 0) {
    return 0;
  }
  return Math.max(1, Math.ceil(wordCount / 225));
}

export function formatReadingTime(wordCount: number): string {
  const minutes = estimateReadingMinutes(wordCount);
  if (minutes === 0) {
    return "< 1 min read";
  }
  return `${minutes} min read`;
}
