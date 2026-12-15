import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import { type PdfAnnotation } from "./pdf-collaboration";
import { sanitizeDocumentHtml } from "./sanitize";

function decodeEntities(input: string): string {
  return input
    .replaceAll("&nbsp;", " ")
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'");
}

/**
 * Normalizes characters outside WinAnsi so pdf-lib's StandardFonts never throw
 * when rendering arbitrary UTF-8 prose or annotations.
 */
function toWinAnsiSafe(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u2022/g, "*")
    .replace(/\u00a0/g, " ")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "");
}

function stripTagsClean(html: string): string {
  const withoutDeleted = html.replace(/<del\b[^>]*>[\s\S]*?<\/del>/gi, "");
  const withoutMarkup = withoutDeleted.replace(/<[^>]+>/g, " ");
  return toWinAnsiSafe(decodeEntities(withoutMarkup))
    .replace(/\s+/g, " ")
    .trim();
}

function parseHexRgb(hex: string | undefined) {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex ?? "") ? (hex as string) : "#0e152b";
  const r = Number.parseInt(clean.slice(1, 3), 16) / 255;
  const g = Number.parseInt(clean.slice(3, 5), 16) / 255;
  const b = Number.parseInt(clean.slice(5, 7), 16) / 255;
  return rgb(r, g, b);
}

function wrapTextToLines(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number,
): string[] {
  const paragraphs = toWinAnsiSafe(text).split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }

    let current = words[0];
    for (let i = 1; i < words.length; i += 1) {
      const candidate = `${current} ${words[i]}`;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }

  return lines.length > 0 ? lines : [""];
}

export async function createBlankPdfBytes(): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.addPage([612, 792]);
  return pdfDoc.save();
}

interface TextBlockSpec {
  kind: "title" | "h1" | "h2" | "p" | "li" | "quote";
  text: string;
}

function extractHtmlBlocks(title: string, html: string): TextBlockSpec[] {
  const safeHtml = sanitizeDocumentHtml(html);
  const blocks: TextBlockSpec[] = [];
  const trimmedTitle = toWinAnsiSafe(title.trim() || "Untitled Document");
  blocks.push({ kind: "title", text: trimmedTitle });

  const blockRegex =
    /<(h1|h2|h3|p|ul|ol|blockquote)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let match: RegExpExecArray | null = blockRegex.exec(safeHtml);

  while (match !== null) {
    const tag = match[1].toLowerCase();
    const inner = match[2];

    if (tag === "h1") {
      const text = stripTagsClean(inner);
      if (text && text.toLowerCase() !== trimmedTitle.toLowerCase()) {
        blocks.push({ kind: "h1", text });
      }
    } else if (tag === "h2" || tag === "h3") {
      const text = stripTagsClean(inner);
      if (text) blocks.push({ kind: "h2", text });
    } else if (tag === "blockquote") {
      const text = stripTagsClean(inner);
      if (text) blocks.push({ kind: "quote", text });
    } else if (tag === "ul" || tag === "ol") {
      const liRegex = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;
      let liMatch: RegExpExecArray | null = liRegex.exec(inner);
      let idx = 1;
      while (liMatch !== null) {
        const text = stripTagsClean(liMatch[1]);
        if (text) {
          blocks.push({
            kind: "li",
            text: tag === "ol" ? `${idx}. ${text}` : `* ${text}`,
          });
          idx += 1;
        }
        liMatch = liRegex.exec(inner);
      }
    } else {
      const text = stripTagsClean(inner);
      if (text) blocks.push({ kind: "p", text });
    }

    match = blockRegex.exec(safeHtml);
  }

  return blocks;
}

/**
 * Generates a paginated Letter-sized PDF from structured Dogollab document HTML.
 */
export async function buildPdfFromHtml(
  title: string,
  html: string,
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 612;
  const pageHeight = 792;
  const marginX = 54;
  const marginTop = 58;
  const marginBottom = 54;
  const contentWidth = pageWidth - marginX * 2;

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let cursorY = pageHeight - marginTop;

  const blocks = extractHtmlBlocks(title, html);

  const ensureSpace = (needed: number) => {
    if (cursorY - needed < marginBottom) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      cursorY = pageHeight - marginTop;
    }
  };

  for (const block of blocks) {
    const isTitle = block.kind === "title";
    const isH1 = block.kind === "h1";
    const isH2 = block.kind === "h2";
    const fontSize = isTitle ? 20 : isH1 ? 15 : isH2 ? 12.5 : 10.5;
    const lineHeight = Math.round(fontSize * 1.48);
    const font = isTitle || isH1 || isH2 ? boldFont : regularFont;
    const indent = block.kind === "li" || block.kind === "quote" ? 14 : 0;

    if (isH1 || isH2) {
      cursorY -= 8;
    }

    const lines = wrapTextToLines(
      block.text,
      font,
      fontSize,
      contentWidth - indent,
    );

    for (const line of lines) {
      ensureSpace(lineHeight);
      if (line) {
        page.drawText(line, {
          x: marginX + indent,
          y: cursorY - fontSize,
          size: fontSize,
          font,
          color:
            block.kind === "quote"
              ? rgb(0.35, 0.39, 0.46)
              : rgb(0.055, 0.082, 0.169),
        });
      }
      cursorY -= lineHeight;
    }

    cursorY -= isTitle ? 12 : 6;
  }

  const allPages = pdfDoc.getPages();
  const totalPages = allPages.length;
  const footerLabel = toWinAnsiSafe(title.trim() || "Untitled Document");
  allPages.forEach((p, idx) => {
    p.drawText(`${footerLabel}  |  Page ${idx + 1} of ${totalPages}`, {
      x: marginX,
      y: 26,
      size: 8.5,
      font: regularFont,
      color: rgb(0.42, 0.45, 0.52),
    });
  });

  return pdfDoc.save();
}

/**
 * Flattens collaborative PDF annotations & edits (text, whiteout, highlights,
 * rectangles, freehand ink strokes, and stamps) directly onto the PDF pages.
 */
export async function flattenAnnotationsOntoPdf(
  basePdfBytes: Uint8Array,
  annotations: PdfAnnotation[],
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(basePdfBytes);
  const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const pages = pdfDoc.getPages();

  for (const item of annotations) {
    const page = pages[item.pageIndex];
    if (!page) {
      continue;
    }

    const { width: pageW, height: pageH } = page.getSize();
    const color = parseHexRgb(item.color);

    if (item.type === "whiteout") {
      const boxW = Math.max(4, item.width * pageW);
      const boxH = Math.max(4, item.height * pageH);
      const boxX = item.x * pageW;
      const boxY = pageH - item.y * pageH - boxH;

      page.drawRectangle({
        x: boxX,
        y: boxY,
        width: boxW,
        height: boxH,
        color,
        opacity: 1,
      });
      continue;
    }

    if (item.type === "highlight") {
      const boxW = Math.max(4, item.width * pageW);
      const boxH = Math.max(4, item.height * pageH);
      const boxX = item.x * pageW;
      const boxY = pageH - item.y * pageH - boxH;

      page.drawRectangle({
        x: boxX,
        y: boxY,
        width: boxW,
        height: boxH,
        color,
        opacity: 0.34,
      });
      continue;
    }

    if (item.type === "rect") {
      const boxW = Math.max(4, item.width * pageW);
      const boxH = Math.max(4, item.height * pageH);
      const boxX = item.x * pageW;
      const boxY = pageH - item.y * pageH - boxH;

      page.drawRectangle({
        x: boxX,
        y: boxY,
        width: boxW,
        height: boxH,
        borderColor: color,
        borderWidth: Math.max(1, item.strokeWidth ?? 2),
        opacity: 0,
      });
      continue;
    }

    if (item.type === "ink" && item.points && item.points.length >= 2) {
      const thickness = Math.max(1, item.strokeWidth ?? 2);
      for (let i = 1; i < item.points.length; i += 1) {
        const prev = item.points[i - 1];
        const curr = item.points[i];
        page.drawLine({
          start: { x: prev.x * pageW, y: pageH - prev.y * pageH },
          end: { x: curr.x * pageW, y: pageH - curr.y * pageH },
          thickness,
          color,
        });
      }
      continue;
    }

    if (item.type === "stamp") {
      const boxW = Math.max(72, item.width * pageW);
      const boxH = Math.max(24, item.height * pageH);
      const boxX = item.x * pageW;
      const boxY = pageH - item.y * pageH - boxH;
      const label = toWinAnsiSafe((item.text ?? "APPROVED").toUpperCase());
      const fontSize = Math.min(14, Math.max(9, Math.round(boxH * 0.45)));

      page.drawRectangle({
        x: boxX,
        y: boxY,
        width: boxW,
        height: boxH,
        borderColor: color,
        borderWidth: 2,
        color: rgb(1, 1, 1),
        opacity: 0.88,
      });
      const textWidth = boldFont.widthOfTextAtSize(label, fontSize);
      page.drawText(label, {
        x: boxX + Math.max(6, (boxW - textWidth) / 2),
        y: boxY + Math.max(5, (boxH - fontSize) / 2 + 1),
        size: fontSize,
        font: boldFont,
        color,
      });
      continue;
    }

    if (item.type === "text" && item.text) {
      const fontSize = Math.min(48, Math.max(9, item.fontSize ?? 13));
      const boxW = Math.max(80, item.width * pageW);
      const startX = item.x * pageW;
      let lineY = pageH - item.y * pageH - fontSize;
      const lines = wrapTextToLines(item.text, regularFont, fontSize, boxW);
      const lineStep = Math.round(fontSize * 1.3);

      for (const line of lines) {
        if (lineY < 10) {
          break;
        }
        if (line) {
          page.drawText(line, {
            x: startX,
            y: lineY,
            size: fontSize,
            font: regularFont,
            color,
          });
        }
        lineY -= lineStep;
      }
    }
  }

  return pdfDoc.save();
}
