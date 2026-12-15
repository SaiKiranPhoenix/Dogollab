import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { createDocumentForUser } from "@/lib/documents";
import { AppError, errorResponse } from "@/lib/http";
import { parseImportedFileToHtml } from "@/lib/import-parser";

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData().catch(() => null);
    if (!formData) {
      throw new AppError("Expected multipart/form-data upload", 400);
    }

    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new AppError("Please attach a .txt, .md, or .docx file", 400);
    }

    const arrayBuffer = await file.arrayBuffer();
    const parsed = await parseImportedFileToHtml({
      filename: file.name,
      size: file.size,
      buffer: new Uint8Array(arrayBuffer),
    });

    const document = await createDocumentForUser(user.id, {
      title: parsed.title,
      content: parsed.content,
    });

    return NextResponse.json({ document }, { status: 201 });
  } catch (error) {
    return errorResponse(
      error,
      "Failed to import file. Please check the file format.",
    );
  }
}
