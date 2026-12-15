import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { errorResponse } from "@/lib/http";
import { canReadDocument } from "@/lib/permissions";
import { getDocumentPdfDataForUser } from "@/services/document.service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const document = await getDocumentPdfDataForUser(id);

    if (!canReadDocument(document, user.id)) {
      return NextResponse.json(
        { error: "Forbidden: you do not have access to this document" },
        { status: 403 },
      );
    }

    if (!document.pdfData) {
      return NextResponse.json(
        { error: "This document does not have an attached PDF binary" },
        { status: 404 },
      );
    }

    return new NextResponse(new Uint8Array(document.pdfData), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return errorResponse(error, "Failed to stream PDF binary");
  }
}
