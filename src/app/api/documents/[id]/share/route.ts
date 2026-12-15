import { NextRequest, NextResponse } from "next/server";
import { getActiveUser } from "@/lib/active-user";
import { canManageShares } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { shareDocumentSchema } from "@/lib/validation";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const activeUser = await getActiveUser(request);
    if (!activeUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const document = await prisma.document.findUnique({
      where: { id },
      include: {
        shares: {
          select: { userId: true, role: true },
        },
      },
    });

    if (!document) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    if (!canManageShares(document, activeUser.id)) {
      return NextResponse.json(
        { error: "Only the document owner can share this document" },
        { status: 403 },
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = shareDocumentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid share payload" },
        { status: 400 },
      );
    }

    if (parsed.data.userId === document.ownerId) {
      return NextResponse.json(
        { error: "Cannot share a document with its owner" },
        { status: 400 },
      );
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: parsed.data.userId },
      select: { id: true, name: true, email: true },
    });
    if (!targetUser) {
      return NextResponse.json(
        { error: "Collaborator user not found" },
        { status: 404 },
      );
    }

    const share = await prisma.documentShare.upsert({
      where: {
        documentId_userId: {
          documentId: document.id,
          userId: targetUser.id,
        },
      },
      update: {
        role: parsed.data.role,
      },
      create: {
        documentId: document.id,
        userId: targetUser.id,
        role: parsed.data.role,
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json({ share });
  } catch (error) {
    console.error("Failed to share document:", error);
    return NextResponse.json(
      { error: "Failed to share document" },
      { status: 500 },
    );
  }
}
