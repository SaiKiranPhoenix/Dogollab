import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import {
  buildStandaloneHtml,
  htmlToMarkdown,
  sanitizeDownloadFilename,
} from "@/lib/export";
import { errorResponse } from "@/lib/http";
import {
  buildPdfFromHtml,
  flattenAnnotationsOntoPdf,
} from "@/lib/pdf-export";
import { canExportDocument } from "@/lib/permissions";
import {
  getDocumentForUser,
  getDocumentPdfDataForUser,
} from "@/services/document.service";
import { loadPdfAnnotationsFromServer } from "@/services/realtime.service";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const rawFormat = request.nextUrl.searchParams.get("format");
    const format =
      rawFormat === "html" ? "html" : rawFormat === "pdf" ? "pdf" : "md";

    const { document } = await getDocumentForUser(id, user.id);
    if (!canExportDocument(document, user.id)) {
      return NextResponse.json(
        { error: "Exporting is disabled for your collaborator permissions" },
        { status: 403 },
      );
    }

    if (format === "pdf") {
      const pdfDoc = await getDocumentPdfDataForUser(id);
      let pdfBytes: Uint8Array;

      if (pdfDoc.docType === "PDF" && pdfDoc.pdfData) {
        const annotations = await loadPdfAnnotationsFromServer(id);
        pdfBytes = await flattenAnnotationsOntoPdf(
          new Uint8Array(pdfDoc.pdfData),
          annotations,
        );
      } else {
        pdfBytes = await buildPdfFromHtml(document.title, document.content);
      }

      const filename = sanitizeDownloadFilename(document.title, "pdf");
      return new NextResponse(Buffer.from(pdfBytes), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Cache-Control": "private, no-store",
        },
      });
    }

    if (format === "html") {
      const htmlContent = buildStandaloneHtml(document.title, document.content);
      const filename = sanitizeDownloadFilename(document.title, "html");
      return new NextResponse(htmlContent, {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filename}"`,
        },
      });
    }

    const markdown = htmlToMarkdown(document.title, document.content);
    const filename = sanitizeDownloadFilename(document.title, "md");
    return new NextResponse(markdown, {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    return errorResponse(error, "Failed to export document");
  }
}
