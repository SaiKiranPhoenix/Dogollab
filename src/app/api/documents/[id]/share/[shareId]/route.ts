import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { errorResponse, zodErrorResponse } from "@/lib/http";
import { updateShareRoleSchema } from "@/lib/validation";
import {
  revokeShareForOwner,
  updateShareRoleForOwner,
} from "@/services/share.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string; shareId: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, shareId } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = updateShareRoleSchema.safeParse(body);
    if (!parsed.success) {
      return zodErrorResponse(parsed.error);
    }

    const result = await updateShareRoleForOwner(
      id,
      shareId,
      user.id,
      parsed.data.role,
    );
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error, "Failed to update collaborator role");
  }
}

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
