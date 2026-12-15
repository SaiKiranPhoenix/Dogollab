import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { errorResponse, zodErrorResponse } from "@/lib/http";
import { updateCommentSchema } from "@/lib/validation";
import {
  deleteDocumentComment,
  updateDocumentComment,
} from "@/services/comment.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string; commentId: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, commentId } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = updateCommentSchema.safeParse(body);
    if (!parsed.success) {
      return zodErrorResponse(parsed.error);
    }

    const comment = await updateDocumentComment(
      id,
      commentId,
      user.id,
      parsed.data,
    );
    return NextResponse.json({ comment });
  } catch (error) {
    return errorResponse(error, "Failed to update comment");
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string; commentId: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, commentId } = await context.params;
    const result = await deleteDocumentComment(id, commentId, user.id);
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error, "Failed to delete comment");
  }
}
