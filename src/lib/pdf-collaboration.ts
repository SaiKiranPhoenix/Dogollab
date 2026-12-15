import { z } from "zod";
import * as Y from "yjs";

export const PDF_ANNOTATION_TYPES = [
  "text",
  "highlight",
  "rect",
  "whiteout",
  "ink",
  "stamp",
] as const;

export type PdfAnnotationType = (typeof PDF_ANNOTATION_TYPES)[number];

export interface PdfPoint {
  x: number;
  y: number;
}

export interface PdfAnnotation {
  id: string;
  type: PdfAnnotationType;
  pageIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
  text?: string;
  fontSize?: number;
  color: string;
  strokeWidth?: number;
  points?: PdfPoint[];
  authorId: string;
  authorName: string;
  updatedAt: number;
}

export const pdfAnnotationSchema = z.object({
  id: z.string().min(1).max(64),
  type: z.enum(PDF_ANNOTATION_TYPES),
  pageIndex: z.number().int().min(0).max(500),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  width: z.number().min(0).max(1),
  height: z.number().min(0).max(1),
  text: z.string().max(4000).optional(),
  fontSize: z.number().min(8).max(72).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#0e152b"),
  strokeWidth: z.number().min(1).max(20).optional(),
  points: z
    .array(z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }))
    .max(2000)
    .optional(),
  authorId: z.string().min(1).max(128),
  authorName: z.string().min(1).max(128),
  updatedAt: z.number().int().nonnegative(),
});

export const PDF_YMAP_NAME = "pdfAnnotations";

export function clampNormalized(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(1, value));
}

export function getPdfAnnotationMap(doc: Y.Doc): Y.Map<PdfAnnotation> {
  return doc.getMap<PdfAnnotation>(PDF_YMAP_NAME);
}

export function readPdfAnnotationsFromYDoc(doc: Y.Doc): PdfAnnotation[] {
  const map = getPdfAnnotationMap(doc);
  const items: PdfAnnotation[] = [];
  map.forEach((value) => {
    if (value && typeof value.id === "string" && typeof value.pageIndex === "number") {
      items.push(value);
    }
  });
  return items.sort(
    (a, b) => a.pageIndex - b.pageIndex || a.updatedAt - b.updatedAt,
  );
}

export function upsertPdfAnnotationInYDoc(
  doc: Y.Doc,
  annotation: PdfAnnotation,
  origin: unknown = "pdf-local",
): void {
  const map = getPdfAnnotationMap(doc);
  doc.transact(() => {
    map.set(annotation.id, annotation);
  }, origin);
}

export function deletePdfAnnotationInYDoc(
  doc: Y.Doc,
  annotationId: string,
  origin: unknown = "pdf-local",
): void {
  const map = getPdfAnnotationMap(doc);
  doc.transact(() => {
    map.delete(annotationId);
  }, origin);
}
