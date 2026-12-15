import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { errorResponse } from "@/lib/http";
import { enforceRateLimit, shareInviteRateLimiter } from "@/lib/rate-limit";
import { resendInviteEmailForOwner } from "@/services/share.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string; inviteId: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await enforceRateLimit(shareInviteRateLimiter, `share:${user.id}`);

    const { id, inviteId } = await context.params;
    const result = await resendInviteEmailForOwner(
      id,
      inviteId,
      user.id,
      request.nextUrl.origin,
    );

    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error, "Failed to resend invitation email");
  }
}
