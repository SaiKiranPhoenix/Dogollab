import { NextRequest, NextResponse } from "next/server";
import { getActiveUser } from "@/lib/active-user";
import {
  ImportValidationError,
  parseImportedFileToHtml,
} from "@/lib/import-parser";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  try {
    const activeUser = await getActiveUser(request);
    if (!activeUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData().catch(() => null);
    if (!formData) {
      return NextResponse.json(
        { error: "Expected multipart/form-data upload" },
        { status: 400 },
      );
    }

    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please attach a .txt, .md, or .docx file" },
        { status: 400 },
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const parsed = await parseImportedFileToHtml({
      filename: file.name,
      size: file.size,
      buffer: new Uint8Array(arrayBuffer),
    });

    const document = await prisma.document.create({
      data: {
        title: parsed.title,
        content: parsed.content,
        ownerId: activeUser.id,
      },
      include: {
        owner: { select: { id: true, name: true, email: true } },
        shares: {
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });

    return NextResponse.json({ document }, { status: 201 });
  } catch (error) {
    if (error instanceof ImportValidationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }

    console.error("Failed to import document:", error);
    return NextResponse.json(
      { error: "Failed to import file. Please check the file format." },
      { status: 500 },
    );
  }
}
