import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import {
  buildStandaloneHtml,
  htmlToMarkdown,
  sanitizeDownloadFilename,
} from "@/lib/export";
import { errorResponse } from "@/lib/http";
import { canExportDocument } from "@/lib/permissions";
import { getDocumentForUser } from "@/services/document.service";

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
    const format =
      request.nextUrl.searchParams.get("format") === "html" ? "html" : "md";

    const { document } = await getDocumentForUser(id, user.id);
    if (!canExportDocument(document, user.id)) {
      return NextResponse.json(
        { error: "Exporting is disabled for your collaborator permissions" },
        { status: 403 },
      );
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
