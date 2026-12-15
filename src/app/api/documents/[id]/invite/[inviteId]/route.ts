import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { errorResponse } from "@/lib/http";
import { revokeInviteForOwner } from "@/services/share.service";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string; inviteId: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, inviteId } = await context.params;
    const result = await revokeInviteForOwner(id, inviteId, user.id);

    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error, "Failed to revoke invitation");
  }
}
