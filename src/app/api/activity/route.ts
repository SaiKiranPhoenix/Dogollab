import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/current-user";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { errorResponse, zodErrorResponse } from "@/lib/http";
import {
  getUserActivityInbox,
  markUserActivitySeen,
} from "@/services/activity.service";

const markSeenSchema = z.object({
  action: z.literal("mark_seen"),
});

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!isFeatureEnabled("activityInbox")) {
      return NextResponse.json({
        items: [],
        unreadCount: 0,
        lastSeenActivityAt: null,
      });
    }

    const inbox = await getUserActivityInbox(user.id);
    return NextResponse.json(inbox);
  } catch (error) {
    return errorResponse(error, "Failed to load activity inbox");
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!isFeatureEnabled("activityInbox")) {
      return NextResponse.json({ lastSeenActivityAt: null });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = markSeenSchema.safeParse(body);
    if (!parsed.success) {
      return zodErrorResponse(parsed.error);
    }

    const result = await markUserActivitySeen(user.id);
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error, "Failed to update activity status");
  }
}
