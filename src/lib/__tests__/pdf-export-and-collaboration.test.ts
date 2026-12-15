import { PDFDocument } from "pdf-lib";
import { extractText } from "unpdf";
import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import {
  deletePdfAnnotationInYDoc,
  readPdfAnnotationsFromYDoc,
  upsertPdfAnnotationInYDoc,
} from "../pdf-collaboration";
import {
  buildPdfFromHtml,
  createBlankPdfBytes,
  flattenAnnotationsOntoPdf,
} from "../pdf-export";

describe("binary PDF export & collaborative annotation flattening", () => {
  it("generates a readable multi-section PDF binary from rich HTML", async () => {
    const bytes = await buildPdfFromHtml(
      "Q1 Strategy",
      "<h1>Executive Summary</h1><p>Ship faster with Dogollab.</p><ul><li>Item one</li></ul>",
    );

    const parsed = await PDFDocument.load(bytes);
    expect(parsed.getPageCount()).toBe(1);

    const extracted = await extractText(new Uint8Array(bytes), {
      mergePages: true,
    });
    expect(extracted.text).toContain("Q1 Strategy");
    expect(extracted.text).toContain("Executive Summary");
    expect(extracted.text).toContain("Ship faster with Dogollab");
  });

  it("flattens text, whiteout, highlight, rect, ink, and stamp overlays onto a PDF", async () => {
    const baseBytes = await createBlankPdfBytes();
    const flattened = await flattenAnnotationsOntoPdf(baseBytes, [
      {
        id: "w1",
        type: "whiteout",
        pageIndex: 0,
        x: 0.1,
        y: 0.1,
        width: 0.25,
        height: 0.05,
        color: "#ffffff",
        authorId: "u1",
        authorName: "Alice",
        updatedAt: 100,
      },
      {
        id: "t1",
        type: "text",
        pageIndex: 0,
        x: 0.12,
        y: 0.2,
        width: 0.4,
        height: 0.06,
        text: "Signed by Alice",
        fontSize: 14,
        color: "#0e152b",
        authorId: "u1",
        authorName: "Alice",
        updatedAt: 200,
      },
      {
        id: "h1",
        type: "highlight",
        pageIndex: 0,
        x: 0.12,
        y: 0.3,
        width: 0.3,
        height: 0.03,
        color: "#eab308",
        authorId: "u2",
        authorName: "Bob",
        updatedAt: 300,
      },
      {
        id: "r1",
        type: "rect",
        pageIndex: 0,
        x: 0.1,
        y: 0.4,
        width: 0.3,
        height: 0.1,
        color: "#625efd",
        strokeWidth: 2,
        authorId: "u2",
        authorName: "Bob",
        updatedAt: 400,
      },
      {
        id: "i1",
        type: "ink",
        pageIndex: 0,
        x: 0.1,
        y: 0.55,
        width: 0.2,
        height: 0.08,
        points: [
          { x: 0.1, y: 0.55 },
          { x: 0.2, y: 0.6 },
          { x: 0.3, y: 0.57 },
        ],
        color: "#ef4444",
        strokeWidth: 2.5,
        authorId: "u1",
        authorName: "Alice",
        updatedAt: 500,
      },
      {
        id: "s1",
        type: "stamp",
        pageIndex: 0,
        x: 0.5,
        y: 0.15,
        width: 0.22,
        height: 0.05,
        text: "APPROVED",
        color: "#10b981",
        authorId: "u2",
        authorName: "Bob",
        updatedAt: 600,
      },
    ]);

    const extracted = await extractText(new Uint8Array(flattened), {
      mergePages: true,
    });
    expect(extracted.text).toContain("Signed by Alice");
    expect(extracted.text).toContain("APPROVED");
  });

  it("merges concurrent PDF annotations cleanly across Yjs CRDT collaborators", () => {
    const docA = new Y.Doc();
    const docB = new Y.Doc();

    upsertPdfAnnotationInYDoc(docA, {
      id: "ann-a",
      type: "text",
      pageIndex: 0,
      x: 0.2,
      y: 0.2,
      width: 0.25,
      height: 0.05,
      text: "Alice edit",
      color: "#0e152b",
      authorId: "alice",
      authorName: "Alice",
      updatedAt: 1000,
    });

    upsertPdfAnnotationInYDoc(docB, {
      id: "ann-b",
      type: "highlight",
      pageIndex: 0,
      x: 0.1,
      y: 0.5,
      width: 0.4,
      height: 0.03,
      color: "#eab308",
      authorId: "bob",
      authorName: "Bob",
      updatedAt: 1001,
    });

    Y.applyUpdate(docA, Y.encodeStateAsUpdate(docB));
    Y.applyUpdate(docB, Y.encodeStateAsUpdate(docA));

    expect(readPdfAnnotationsFromYDoc(docA).map((x) => x.id)).toEqual([
      "ann-a",
      "ann-b",
    ]);
    expect(readPdfAnnotationsFromYDoc(docB).map((x) => x.id)).toEqual([
      "ann-a",
      "ann-b",
    ]);

    deletePdfAnnotationInYDoc(docB, "ann-a");
    Y.applyUpdate(docA, Y.encodeStateAsUpdate(docB));
    expect(readPdfAnnotationsFromYDoc(docA).map((x) => x.id)).toEqual(["ann-b"]);

    docA.destroy();
    docB.destroy();
  });
});
