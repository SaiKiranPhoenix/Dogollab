import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { revokeShareForOwner } from "@/lib/documents";
import { errorResponse } from "@/lib/http";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string; shareId: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, shareId } = await context.params;
    const result = await revokeShareForOwner(id, shareId, user.id);

    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error, "Failed to revoke access");
  }
}
