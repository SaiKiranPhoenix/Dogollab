import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import {
  getUserAnalyticsSummary,
  recordAnalyticsEvent,
  trackAnalyticsSchema,
} from "@/lib/analytics";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const summary = await getUserAnalyticsSummary(user.id);
    return NextResponse.json(summary);
  } catch (error) {
    console.error("Failed to fetch analytics summary:", error);
    return NextResponse.json(
      { error: "Failed to load analytics summary" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = trackAnalyticsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid analytics payload" },
      { status: 400 }
    );
  }

  await recordAnalyticsEvent({
    ...parsed.data,
    userId: user.id,
  });

  return NextResponse.json({ recorded: true }, { status: 202 });
}
