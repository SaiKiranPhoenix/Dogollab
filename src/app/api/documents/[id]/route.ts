import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { errorResponse, zodErrorResponse } from "@/lib/http";
import { updateDocumentSchema } from "@/lib/validation";
import {
  deleteDocumentForUser,
  getDocumentForUser,
  updateDocumentForUser,
} from "@/services/document.service";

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
    const result = await getDocumentForUser(id, user.id);

    return NextResponse.json({
      ...result,
      activeUser: user,
    });
  } catch (error) {
    return errorResponse(error, "Failed to fetch document");
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = updateDocumentSchema.safeParse(body);
    if (!parsed.success) {
      return zodErrorResponse(parsed.error);
    }

    const result = await updateDocumentForUser(id, user.id, parsed.data);
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error, "Failed to update document");
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const result = await deleteDocumentForUser(id, user.id);

    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error, "Failed to delete document");
  }
}
