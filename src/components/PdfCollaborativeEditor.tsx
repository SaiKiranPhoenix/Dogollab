"use client";

import {
  Download,
  Eraser,
  Highlighter,
  Loader2,
  MousePointer2,
  PenTool,
  Square,
  Stamp,
  Trash2,
  Type,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import {
  clampNormalized,
  deletePdfAnnotationInYDoc,
  getPdfAnnotationMap,
  readPdfAnnotationsFromYDoc,
  upsertPdfAnnotationInYDoc,
  type PdfAnnotation,
  type PdfAnnotationType,
  type PdfPoint,
} from "@/lib/pdf-collaboration";
import type { DogollabRealtimeProvider } from "@/lib/realtime-client";
import type { RealtimePeer } from "@/types/dogollab";

type PdfTool = "select" | PdfAnnotationType;

interface PdfCollaborativeEditorProps {
  documentId: string;
  provider: DogollabRealtimeProvider;
  canWrite: boolean;
  canExport: boolean;
  peers: RealtimePeer[];
  onExportPdf: () => void;
}

const COLOR_SWATCHES = [
  { hex: "#0e152b", label: "Ink" },
  { hex: "#625efd", label: "Indigo" },
  { hex: "#eab308", label: "Yellow" },
  { hex: "#ef4444", label: "Red" },
  { hex: "#10b981", label: "Green" },
  { hex: "#ffffff", label: "White" },
] as const;

const STAMP_LABELS = ["APPROVED", "REVIEWED", "DRAFT", "CONFIDENTIAL"] as const;

function makeId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `pdf_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function pointsToSvgPath(points: PdfPoint[], width: number, height: number): string {
  if (points.length === 0) {
    return "";
  }
  return points
    .map(
      (pt, index) =>
        `${index === 0 ? "M" : "L"} ${(pt.x * width).toFixed(1)} ${(pt.y * height).toFixed(1)}`,
    )
    .join(" ");
}

interface PdfPageCanvasProps {
  pdfDoc: PDFDocumentProxy;
  pageIndex: number;
  zoom: number;
  tool: PdfTool;
  activeColor: string;
  fontSize: number;
  stampText: string;
  canWrite: boolean;
  annotations: PdfAnnotation[];
  selectedId: string | null;
  remotePeers: RealtimePeer[];
  onSelectAnnotation: (id: string | null) => void;
  onUpsertAnnotation: (annotation: PdfAnnotation) => void;
  onDeleteAnnotation: (id: string) => void;
  onCursorMove: (cursor: { pageIndex: number; x: number; y: number } | null) => void;
  author: { id: string; name: string };
}

function PdfPageCanvas({
  pdfDoc,
  pageIndex,
  zoom,
  tool,
  activeColor,
  fontSize,
  stampText,
  canWrite,
  annotations,
  selectedId,
  remotePeers,
  onSelectAnnotation,
  onUpsertAnnotation,
  onDeleteAnnotation,
  onCursorMove,
  author,
}: PdfPageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({
    width: Math.round(612 * zoom),
    height: Math.round(792 * zoom),
  });
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [draftShape, setDraftShape] = useState<{
    startX: number;
    startY: number;
    currX: number;
    currY: number;
    points: PdfPoint[];
  } | null>(null);
  const [dragMoveState, setDragMoveState] = useState<{
    id: string;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    let activeRenderTask: { cancel: () => void; promise: Promise<void> } | null =
      null;

    async function renderPage() {
      const page = await pdfDoc.getPage(pageIndex + 1);
      if (cancelled) {
        return;
      }

      const viewport = page.getViewport({ scale: zoom });
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const canvas = canvasRef.current;
      if (!canvas) {
        return;
      }

      const cssWidth = Math.round(viewport.width);
      const cssHeight = Math.round(viewport.height);
      setDimensions({ width: cssWidth, height: cssHeight });

      canvas.width = Math.round(cssWidth * dpr);
      canvas.height = Math.round(cssHeight * dpr);
      canvas.style.width = `${cssWidth}px`;
      canvas.style.height = `${cssHeight}px`;

      const context = canvas.getContext("2d");
      if (!context) {
        return;
      }

      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      const renderTask = page.render({
        canvasContext: context,
        canvas,
        viewport,
      });
      activeRenderTask = renderTask;

      try {
        await renderTask.promise;
      } catch (error) {
        if (
          error instanceof Error &&
          error.name !== "RenderingCancelledException"
        ) {
          console.error("PDF page render failed:", error);
        }
      }
    }

    void renderPage();

    return () => {
      cancelled = true;
      activeRenderTask?.cancel();
    };
  }, [pdfDoc, pageIndex, zoom]);

  const toNormalized = useCallback(
    (clientX: number, clientY: number): PdfPoint => {
      const rect = overlayRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0 || rect.height === 0) {
        return { x: 0, y: 0 };
      }
      return {
        x: clampNormalized((clientX - rect.left) / rect.width),
        y: clampNormalized((clientY - rect.top) / rect.height),
      };
    },
    [],
  );

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!canWrite) {
      return;
    }
    if ((event.target as HTMLElement).closest("[data-pdf-interactive='true']")) {
      return;
    }

    const pt = toNormalized(event.clientX, event.clientY);

    if (tool === "select") {
      onSelectAnnotation(null);
      setEditingTextId(null);
      return;
    }

    if (tool === "text") {
      const id = makeId();
      const boxW = clampNormalized(210 / Math.max(1, dimensions.width));
      const boxH = clampNormalized(38 / Math.max(1, dimensions.height));
      onUpsertAnnotation({
        id,
        type: "text",
        pageIndex,
        x: clampNormalized(Math.min(pt.x, 1 - boxW)),
        y: clampNormalized(Math.min(pt.y, 1 - boxH)),
        width: Math.max(0.18, boxW),
        height: Math.max(0.04, boxH),
        text: "Type text...",
        fontSize,
        color: activeColor === "#ffffff" ? "#0e152b" : activeColor,
        authorId: author.id,
        authorName: author.name,
        updatedAt: Date.now(),
      });
      onSelectAnnotation(id);
      setEditingTextId(id);
      return;
    }

    if (tool === "stamp") {
      const id = makeId();
      onUpsertAnnotation({
        id,
        type: "stamp",
        pageIndex,
        x: clampNormalized(Math.min(pt.x, 0.78)),
        y: clampNormalized(Math.min(pt.y, 0.92)),
        width: 0.22,
        height: 0.048,
        text: stampText,
        color: activeColor === "#ffffff" ? "#625efd" : activeColor,
        authorId: author.id,
        authorName: author.name,
        updatedAt: Date.now(),
      });
      onSelectAnnotation(id);
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    setDraftShape({
      startX: pt.x,
      startY: pt.y,
      currX: pt.x,
      currY: pt.y,
      points: [pt],
    });
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const pt = toNormalized(event.clientX, event.clientY);
    onCursorMove({ pageIndex, x: pt.x, y: pt.y });

    if (dragMoveState && canWrite) {
      const target = annotations.find((item) => item.id === dragMoveState.id);
      if (target) {
        onUpsertAnnotation({
          ...target,
          x: clampNormalized(pt.x - dragMoveState.offsetX),
          y: clampNormalized(pt.y - dragMoveState.offsetY),
          updatedAt: Date.now(),
        });
      }
      return;
    }

    if (!draftShape) {
      return;
    }

    setDraftShape((prev) =>
      prev
        ? {
            ...prev,
            currX: pt.x,
            currY: pt.y,
            points: tool === "ink" ? [...prev.points, pt] : prev.points,
          }
        : null,
    );
  }

  function handlePointerUp() {
    if (dragMoveState) {
      setDragMoveState(null);
      return;
    }

    if (!draftShape || !canWrite) {
      setDraftShape(null);
      return;
    }

    if (tool === "ink") {
      if (draftShape.points.length >= 2) {
        const xs = draftShape.points.map((p) => p.x);
        const ys = draftShape.points.map((p) => p.y);
        const minX = Math.min(...xs);
        const minY = Math.min(...ys);
        const maxX = Math.max(...xs);
        const maxY = Math.max(...ys);

        const id = makeId();
        onUpsertAnnotation({
          id,
          type: "ink",
          pageIndex,
          x: minX,
          y: minY,
          width: Math.max(0.01, maxX - minX),
          height: Math.max(0.01, maxY - minY),
          points: draftShape.points,
          color: activeColor === "#ffffff" ? "#0e152b" : activeColor,
          strokeWidth: 2.5,
          authorId: author.id,
          authorName: author.name,
          updatedAt: Date.now(),
        });
        onSelectAnnotation(id);
      }
      setDraftShape(null);
      return;
    }

    if (tool === "highlight" || tool === "rect" || tool === "whiteout") {
      const minX = Math.min(draftShape.startX, draftShape.currX);
      const minY = Math.min(draftShape.startY, draftShape.currY);
      const w = Math.abs(draftShape.currX - draftShape.startX);
      const h = Math.abs(draftShape.currY - draftShape.startY);

      if (w > 0.012 || h > 0.012) {
        const id = makeId();
        onUpsertAnnotation({
          id,
          type: tool,
          pageIndex,
          x: minX,
          y: minY,
          width: Math.max(0.02, w),
          height: Math.max(0.018, h),
          color:
            tool === "whiteout"
              ? "#ffffff"
              : tool === "highlight" && activeColor === "#0e152b"
                ? "#eab308"
                : activeColor,
          strokeWidth: 2,
          authorId: author.id,
          authorName: author.name,
          updatedAt: Date.now(),
        });
        onSelectAnnotation(id);
      }
    }

    setDraftShape(null);
  }

  return (
    <div className="relative mx-auto overflow-hidden rounded-xl border border-[#E3E6F0] bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-[#E3E6F0] bg-[#F7F8FC] px-3 py-1 text-[11px] font-medium text-[#5B6275]">
        <span>Page {pageIndex + 1}</span>
        <span>{annotations.length} edits</span>
      </div>

      <div
        ref={overlayRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => onCursorMove(null)}
        style={{
          width: dimensions.width,
          height: dimensions.height,
          cursor: canWrite && tool !== "select" ? "crosshair" : "default",
        }}
        className="relative touch-none select-none bg-white"
      >
        <canvas ref={canvasRef} className="block" />

        {/* Ink SVG layer */}
        <svg
          width={dimensions.width}
          height={dimensions.height}
          className="pointer-events-none absolute inset-0"
        >
          {annotations
            .filter((item) => item.type === "ink" && item.points?.length)
            .map((item) => (
              <path
                key={item.id}
                d={pointsToSvgPath(
                  item.points ?? [],
                  dimensions.width,
                  dimensions.height,
                )}
                fill="none"
                stroke={item.color}
                strokeWidth={(item.strokeWidth ?? 2.5) * zoom}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}

          {draftShape && tool === "ink" && draftShape.points.length > 1 && (
            <path
              d={pointsToSvgPath(
                draftShape.points,
                dimensions.width,
                dimensions.height,
              )}
              fill="none"
              stroke={activeColor === "#ffffff" ? "#0e152b" : activeColor}
              strokeWidth={2.5 * zoom}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </svg>

        {/* Box / Text / Highlight / Whiteout / Stamp annotations */}
        {annotations.map((item) => {
          const isSelected = selectedId === item.id;
          const left = `${(item.x * 100).toFixed(3)}%`;
          const top = `${(item.y * 100).toFixed(3)}%`;
          const width = `${(item.width * 100).toFixed(3)}%`;
          const height = `${(item.height * 100).toFixed(3)}%`;

          if (item.type === "ink") {
            return canWrite ? (
              <button
                key={item.id}
                type="button"
                data-pdf-interactive="true"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectAnnotation(item.id);
                }}
                aria-label={`Select ink stroke by ${item.authorName}`}
                style={{ left, top, width, height }}
                className={`absolute rounded ${
                  isSelected
                    ? "ring-2 ring-[#625efd] ring-offset-1"
                    : "hover:ring-1 hover:ring-[#625efd]/50"
                }`}
              />
            ) : null;
          }

          if (item.type === "whiteout") {
            return (
              <div
                key={item.id}
                data-pdf-interactive="true"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectAnnotation(item.id);
                }}
                style={{ left, top, width, height, backgroundColor: item.color }}
                className={`absolute ${
                  isSelected ? "ring-2 ring-[#625efd]" : "ring-1 ring-neutral-200/60"
                }`}
                title={`Whiteout by ${item.authorName}`}
              />
            );
          }

          if (item.type === "highlight") {
            return (
              <div
                key={item.id}
                data-pdf-interactive="true"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectAnnotation(item.id);
                }}
                style={{
                  left,
                  top,
                  width,
                  height,
                  backgroundColor: item.color,
                  opacity: 0.34,
                }}
                className={`absolute rounded-xs ${
                  isSelected ? "ring-2 ring-[#625efd]" : ""
                }`}
                title={`Highlight by ${item.authorName}`}
              />
            );
          }

          if (item.type === "rect") {
            return (
              <div
                key={item.id}
                data-pdf-interactive="true"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectAnnotation(item.id);
                }}
                style={{
                  left,
                  top,
                  width,
                  height,
                  borderColor: item.color,
                  borderWidth: `${Math.max(1.5, (item.strokeWidth ?? 2) * zoom)}px`,
                }}
                className={`absolute rounded-xs border ${
                  isSelected ? "ring-2 ring-[#625efd] ring-offset-1" : ""
                }`}
                title={`Box by ${item.authorName}`}
              />
            );
          }

          if (item.type === "stamp") {
            return (
              <div
                key={item.id}
                data-pdf-interactive="true"
                onPointerDown={(e) => {
                  if (!canWrite || tool !== "select") {
                    return;
                  }
                  e.stopPropagation();
                  const pt = toNormalized(e.clientX, e.clientY);
                  onSelectAnnotation(item.id);
                  setDragMoveState({
                    id: item.id,
                    offsetX: pt.x - item.x,
                    offsetY: pt.y - item.y,
                  });
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectAnnotation(item.id);
                }}
                style={{
                  left,
                  top,
                  width,
                  height,
                  borderColor: item.color,
                  color: item.color,
                }}
                className={`absolute flex cursor-move items-center justify-center rounded border-2 bg-white/90 px-2 font-mono text-[11px] font-bold tracking-wider ${
                  isSelected ? "ring-2 ring-[#625efd] ring-offset-1" : ""
                }`}
                title={`Stamp by ${item.authorName}`}
              >
                {item.text ?? "APPROVED"}
              </div>
            );
          }

          const isEditingThis = editingTextId === item.id && canWrite;
          return (
            <div
              key={item.id}
              data-pdf-interactive="true"
              onPointerDown={(e) => {
                if (!canWrite || tool !== "select" || isEditingThis) {
                  return;
                }
                e.stopPropagation();
                const pt = toNormalized(e.clientX, e.clientY);
                onSelectAnnotation(item.id);
                setDragMoveState({
                  id: item.id,
                  offsetX: pt.x - item.x,
                  offsetY: pt.y - item.y,
                });
              }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectAnnotation(item.id);
                if (canWrite) {
                  setEditingTextId(item.id);
                }
              }}
              style={{
                left,
                top,
                width,
                minHeight: height,
                color: item.color,
                fontSize: `${(item.fontSize ?? 13) * zoom}px`,
                lineHeight: 1.3,
              }}
              className={`group absolute rounded px-1.5 py-0.5 ${
                isSelected
                  ? "bg-white/90 ring-2 ring-[#625efd]"
                  : "hover:bg-white/75 hover:ring-1 hover:ring-[#625efd]/40"
              }`}
              title={`Text by ${item.authorName} · Click to edit`}
            >
              {isEditingThis ? (
                <textarea
                  autoFocus
                  value={item.text ?? ""}
                  onChange={(e) =>
                    onUpsertAnnotation({
                      ...item,
                      text: e.target.value,
                      updatedAt: Date.now(),
                    })
                  }
                  onBlur={() => setEditingTextId(null)}
                  rows={2}
                  className="w-full resize-none bg-transparent text-inherit outline-none"
                />
              ) : (
                <p className="whitespace-pre-wrap break-words">
                  {item.text || "Click to edit"}
                </p>
              )}

              {canWrite && isSelected && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteAnnotation(item.id);
                  }}
                  aria-label="Delete text annotation"
                  className="no-print absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-white shadow hover:bg-red-700"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>
          );
        })}

        {/* Active drag preview */}
        {draftShape &&
          (tool === "highlight" || tool === "rect" || tool === "whiteout") && (
            <div
              style={{
                left: `${(Math.min(draftShape.startX, draftShape.currX) * 100).toFixed(2)}%`,
                top: `${(Math.min(draftShape.startY, draftShape.currY) * 100).toFixed(2)}%`,
                width: `${(Math.abs(draftShape.currX - draftShape.startX) * 100).toFixed(2)}%`,
                height: `${(Math.abs(draftShape.currY - draftShape.startY) * 100).toFixed(2)}%`,
                backgroundColor:
                  tool === "whiteout"
                    ? "#ffffff"
                    : tool === "highlight"
                      ? activeColor === "#0e152b"
                        ? "#eab308"
                        : activeColor
                      : "transparent",
                opacity: tool === "highlight" ? 0.34 : 1,
                borderColor: tool === "rect" ? activeColor : "#625efd",
              }}
              className="pointer-events-none absolute border"
            />
          )}

        {/* Remote collaborator live cursors */}
        {remotePeers
          .filter((peer) => peer.pdfCursor?.pageIndex === pageIndex)
          .map((peer) => (
            <div
              key={peer.clientId}
              style={{
                left: `${((peer.pdfCursor?.x ?? 0) * 100).toFixed(2)}%`,
                top: `${((peer.pdfCursor?.y ?? 0) * 100).toFixed(2)}%`,
              }}
              className="pointer-events-none absolute z-30 -translate-x-1 -translate-y-1 transition-all duration-75"
            >
              <span
                style={{ backgroundColor: peer.color }}
                className="block h-2.5 w-2.5 rounded-full ring-2 ring-white"
              />
              <span
                style={{ backgroundColor: peer.color }}
                className="mt-0.5 inline-block whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-semibold text-white shadow"
              >
                {peer.name}
              </span>
            </div>
          ))}
      </div>
    </div>
  );
}

export function PdfCollaborativeEditor({
  documentId,
  provider,
  canWrite,
  canExport,
  peers,
  onExportPdf,
}: PdfCollaborativeEditorProps) {
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1.0);
  const [tool, setTool] = useState<PdfTool>(canWrite ? "text" : "select");
  const [activeColor, setActiveColor] = useState<string>("#0e152b");
  const [fontSize, setFontSize] = useState<number>(13);
  const [stampText, setStampText] = useState<string>("APPROVED");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [annotations, setAnnotations] = useState<PdfAnnotation[]>(() =>
    readPdfAnnotationsFromYDoc(provider.doc),
  );
  const cursorThrottleRef = useRef<number>(0);

  useEffect(() => {
    let cancelled = false;
    let loadedDoc: PDFDocumentProxy | null = null;

    async function loadPdf() {
      try {
        setLoadError(null);
        const response = await fetch(`/api/documents/${documentId}/pdf`, {
          cache: "no-store",
        });
        if (!response.ok) {
          throw new Error("Could not load PDF binary for viewing.");
        }
        const buffer = await response.arrayBuffer();
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

        const loadingTask = pdfjs.getDocument({ data: buffer });
        const doc = await loadingTask.promise;
        if (cancelled) {
          await loadingTask.destroy();
          return;
        }
        loadedDoc = doc;
        setPdfDoc(doc);
        setPageCount(doc.numPages);
      } catch (error) {
        if (!cancelled) {
          setLoadError(
            error instanceof Error ? error.message : "Failed to render PDF.",
          );
        }
      }
    }

    void loadPdf();

    return () => {
      cancelled = true;
      if (loadedDoc) {
        void loadedDoc.cleanup();
      }
    };
  }, [documentId]);

  useEffect(() => {
    const map = getPdfAnnotationMap(provider.doc);
    const syncFromDoc = () => {
      setAnnotations(readPdfAnnotationsFromYDoc(provider.doc));
    };
    syncFromDoc();
    map.observeDeep(syncFromDoc);
    return () => {
      map.unobserveDeep(syncFromDoc);
    };
  }, [provider]);

  const handleUpsert = useCallback(
    (annotation: PdfAnnotation) => {
      if (!canWrite) {
        return;
      }
      upsertPdfAnnotationInYDoc(provider.doc, annotation, "pdf-local");
    },
    [canWrite, provider],
  );

  const handleDelete = useCallback(
    (id: string) => {
      if (!canWrite) {
        return;
      }
      deletePdfAnnotationInYDoc(provider.doc, id, "pdf-local");
      setSelectedId((prev) => (prev === id ? null : prev));
    },
    [canWrite, provider],
  );

  useEffect(() => {
    if (!canWrite || !selectedId) {
      return;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (
        (event.key === "Delete" || event.key === "Backspace") &&
        document.activeElement?.tagName !== "TEXTAREA" &&
        document.activeElement?.tagName !== "INPUT"
      ) {
        event.preventDefault();
        if (selectedId) {
          handleDelete(selectedId);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canWrite, selectedId, handleDelete]);

  const handleCursorMove = useCallback(
    (cursor: { pageIndex: number; x: number; y: number } | null) => {
      const now = Date.now();
      if (cursor !== null && now - cursorThrottleRef.current < 80) {
        return;
      }
      cursorThrottleRef.current = now;
      provider.setPdfCursor(cursor);
    },
    [provider],
  );

  const remotePeers = useMemo(
    () => peers.filter((p) => !p.isSelf && Boolean(p.pdfCursor)),
    [peers],
  );

  const tools: Array<{
    id: PdfTool;
    label: string;
    icon: typeof MousePointer2;
  }> = [
    { id: "select", label: "Select", icon: MousePointer2 },
    { id: "text", label: "Text", icon: Type },
    { id: "highlight", label: "Highlight", icon: Highlighter },
    { id: "rect", label: "Box", icon: Square },
    { id: "whiteout", label: "Whiteout", icon: Eraser },
    { id: "ink", label: "Draw", icon: PenTool },
    { id: "stamp", label: "Stamp", icon: Stamp },
  ];

  return (
    <div className="space-y-4">
      <div
        role="toolbar"
        aria-label="Collaborative PDF editing toolbar"
        className="no-print flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E3E6F0] bg-white px-3 py-2 shadow-xs"
      >
        <div className="flex flex-wrap items-center gap-1">
          {canWrite ? (
            tools.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTool(id)}
                aria-pressed={tool === id}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  tool === id
                    ? "bg-[#625efd] text-white shadow-2xs"
                    : "text-[#5B6275] hover:bg-[#F7F8FC] hover:text-[#0E152B]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))
          ) : (
            <span className="px-2 text-xs font-medium text-[#5B6275]">
              View-only PDF canvas ({pageCount || 1}{" "}
              {pageCount === 1 ? "page" : "pages"})
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canWrite && (
            <>
              <div className="flex items-center gap-1 rounded-lg border border-[#E3E6F0] bg-[#F7F8FC] px-2 py-1">
                {COLOR_SWATCHES.map((swatch) => (
                  <button
                    key={swatch.hex}
                    type="button"
                    aria-label={`Select color ${swatch.label}`}
                    onClick={() => setActiveColor(swatch.hex)}
                    style={{ backgroundColor: swatch.hex }}
                    className={`h-4 w-4 rounded-full border transition-transform ${
                      activeColor === swatch.hex
                        ? "scale-115 ring-2 ring-[#625efd] ring-offset-1"
                        : "border-neutral-300"
                    }`}
                  />
                ))}
              </div>

              {tool === "text" && (
                <select
                  aria-label="PDF text size"
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value))}
                  className="rounded-lg border border-[#E3E6F0] bg-white px-2 py-1 text-xs text-[#0E152B]"
                >
                  {[11, 13, 16, 20, 26].map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}px
                    </option>
                  ))}
                </select>
              )}

              {tool === "stamp" && (
                <select
                  aria-label="Stamp label"
                  value={stampText}
                  onChange={(e) => setStampText(e.target.value)}
                  className="rounded-lg border border-[#E3E6F0] bg-white px-2 py-1 text-xs font-medium text-[#0E152B]"
                >
                  {STAMP_LABELS.map((label) => (
                    <option key={label} value={label}>
                      {label}
                    </option>
                  ))}
                </select>
              )}

              {selectedId && (
                <button
                  type="button"
                  onClick={() => handleDelete(selectedId)}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              )}
            </>
          )}

          <div className="flex items-center gap-1 rounded-lg border border-[#E3E6F0] bg-[#F7F8FC] px-1.5 py-0.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
              aria-label="Zoom out"
              className="rounded p-1 text-[#5B6275] hover:bg-white hover:text-[#0E152B]"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[3rem] text-center font-mono text-[11px] font-medium text-[#0E152B]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.0, Number((z + 0.15).toFixed(2))))}
              aria-label="Zoom in"
              className="rounded p-1 text-[#5B6275] hover:bg-white hover:text-[#0E152B]"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>

          {canExport && (
            <button
              type="button"
              onClick={onExportPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#625efd] px-2.5 py-1.5 text-xs font-medium text-white shadow-2xs hover:bg-[#514ce8]"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Download PDF</span>
            </button>
          )}
        </div>
      </div>

      {loadError ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700">
          {loadError}
        </div>
      ) : !pdfDoc ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E3E6F0] bg-white py-20 text-sm text-[#5B6275]">
          <Loader2 className="h-6 w-6 animate-spin text-[#625efd]" />
          <p className="mt-3">Rendering collaborative PDF pages...</p>
        </div>
      ) : (
        <div
          data-lenis-prevent
          className="space-y-6 overflow-x-auto pb-4"
        >
          {Array.from({ length: pageCount }, (_, pageIndex) => (
            <PdfPageCanvas
              key={`page-${pageIndex}`}
              pdfDoc={pdfDoc}
              pageIndex={pageIndex}
              zoom={zoom}
              tool={tool}
              activeColor={activeColor}
              fontSize={fontSize}
              stampText={stampText}
              canWrite={canWrite}
              annotations={annotations.filter((a) => a.pageIndex === pageIndex)}
              selectedId={selectedId}
              remotePeers={remotePeers}
              onSelectAnnotation={setSelectedId}
              onUpsertAnnotation={handleUpsert}
              onDeleteAnnotation={handleDelete}
              onCursorMove={handleCursorMove}
              author={{ id: provider.user.id, name: provider.user.name }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
