import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { errorResponse, zodErrorResponse } from "@/lib/http";
import { enforceRateLimit, shareInviteRateLimiter } from "@/lib/rate-limit";
import { shareDocumentSchema } from "@/lib/validation";
import { shareDocumentForOwner } from "@/services/share.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await enforceRateLimit(shareInviteRateLimiter, `share:${user.id}`);

    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = shareDocumentSchema.safeParse(body);
    if (!parsed.success) {
      return zodErrorResponse(parsed.error);
    }

    const result = await shareDocumentForOwner(id, user.id, {
      ...parsed.data,
      appBaseUrl: request.nextUrl.origin,
    });
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error, "Failed to share document");
  }
}
