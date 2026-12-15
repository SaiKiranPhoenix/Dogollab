import { NextRequest, NextResponse } from "next/server";
import { recordAnalyticsEvent } from "@/lib/analytics";
import { getCurrentUser } from "@/lib/current-user";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { AppError, errorResponse } from "@/lib/http";
import { resolveDocumentCapabilities } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { getDocumentPermissionsOrThrow } from "@/services/document.service";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!isFeatureEnabled("pinnedDocs")) {
      return NextResponse.json({ pinned: false });
    }

    const { id } = await params;
    const doc = await getDocumentPermissionsOrThrow(id);
    const capabilities = resolveDocumentCapabilities(doc, user.id);
    if (!capabilities.canRead) {
      throw new AppError("Forbidden: you do not have access to this document", 403);
    }

    await prisma.documentPin.upsert({
      where: {
        documentId_userId: {
          documentId: id,
          userId: user.id,
        },
      },
      create: {
        documentId: id,
        userId: user.id,
      },
      update: {},
    });

    void recordAnalyticsEvent({
      event: "document_pinned",
      feature: "pinnedDocs",
      userId: user.id,
      documentId: id,
    });

    return NextResponse.json({ pinned: true });
  } catch (error) {
    return errorResponse(error, "Failed to pin document");
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!isFeatureEnabled("pinnedDocs")) {
      return NextResponse.json({ pinned: false });
    }

    const { id } = await params;
    await prisma.documentPin.deleteMany({
      where: {
        documentId: id,
        userId: user.id,
      },
    });

    void recordAnalyticsEvent({
      event: "document_unpinned",
      feature: "pinnedDocs",
      userId: user.id,
      documentId: id,
    });

    return NextResponse.json({ pinned: false });
  } catch (error) {
    return errorResponse(error, "Failed to unpin document");
  }
}
