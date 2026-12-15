import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { AppError, errorResponse } from "@/lib/http";
import { enforceRateLimit, importDocumentRateLimiter } from "@/lib/rate-limit";
import { importDocumentForUser } from "@/services/import.service";

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await enforceRateLimit(importDocumentRateLimiter, user.id);

    const formData = await request.formData().catch(() => null);
    if (!formData) {
      throw new AppError("Expected multipart/form-data upload", 400);
    }

    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new AppError(
        "Please attach a .txt, .md, .docx, or .pdf file",
        400,
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const document = await importDocumentForUser(user.id, {
      filename: file.name,
      size: file.size,
      buffer: new Uint8Array(arrayBuffer),
    });

    return NextResponse.json({ document }, { status: 201 });
  } catch (error) {
    return errorResponse(
      error,
      "Failed to import file. Please check the file format.",
    );
  }
}
