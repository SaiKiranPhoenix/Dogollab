import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { errorResponse, zodErrorResponse } from "@/lib/http";
import { createReplySchema } from "@/lib/validation";
import { addCommentReply } from "@/services/comment.service";

export async function POST(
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
    const parsed = createReplySchema.safeParse(body);
    if (!parsed.success) {
      return zodErrorResponse(parsed.error);
    }

    const reply = await addCommentReply(id, commentId, user.id, parsed.data.body);
    return NextResponse.json({ reply }, { status: 201 });
  } catch (error) {
    return errorResponse(error, "Failed to post reply");
  }
}
