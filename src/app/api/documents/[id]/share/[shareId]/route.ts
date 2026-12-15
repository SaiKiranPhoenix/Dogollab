import { NextRequest, NextResponse } from "next/server";
import { getActiveUser } from "@/lib/active-user";
import { canManageShares } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string; shareId: string }> },
) {
  try {
    const activeUser = await getActiveUser(request);
    if (!activeUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, shareId } = await context.params;
    const document = await prisma.document.findUnique({
      where: { id },
      include: {
        shares: {
          select: { id: true, userId: true, role: true },
        },
      },
    });

    if (!document) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    if (!canManageShares(document, activeUser.id)) {
      return NextResponse.json(
        { error: "Only the document owner can revoke access" },
        { status: 403 },
      );
    }

    const shareExists = document.shares.some((entry) => entry.id === shareId);
    if (!shareExists) {
      return NextResponse.json({ error: "Share not found" }, { status: 404 });
    }

    await prisma.documentShare.delete({
      where: { id: shareId },
    });

    return NextResponse.json({ revoked: true, id: shareId });
  } catch (error) {
    console.error("Failed to revoke share:", error);
    return NextResponse.json(
      { error: "Failed to revoke access" },
      { status: 500 },
    );
  }
}
