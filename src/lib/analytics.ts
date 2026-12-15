import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import {
  sanitizeAnalyticsMetadata,
  type TrackAnalyticsInput,
} from "@/lib/analytics-schema";

export {
  ENGAGEMENT_EVENTS,
  FEATURE_NAMES,
  sanitizeAnalyticsMetadata,
  trackAnalyticsSchema,
  type EngagementEventName,
  type TrackAnalyticsInput,
} from "@/lib/analytics-schema";

export async function recordAnalyticsEvent(
  input: TrackAnalyticsInput & { userId?: string | null }
): Promise<void> {
  const safeMeta = sanitizeAnalyticsMetadata(input.metadata) as
    | Prisma.InputJsonObject
    | undefined;
  try {
    if (typeof prisma?.analyticsEvent?.create !== "function") {
      return;
    }
    await prisma.analyticsEvent.create({
      data: {
        event: input.event,
        feature: input.feature,
        userId: input.userId ?? null,
        documentId: input.documentId ?? null,
        ...(safeMeta ? { metadata: safeMeta } : {}),
      },
    });
  } catch (error) {
    console.warn(
      "Analytics write skipped:",
      error instanceof Error ? error.message : error
    );
  }
}

export async function getUserAnalyticsSummary(userId: string) {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const grouped = await prisma.analyticsEvent.groupBy({
    by: ["feature", "event"],
    where: {
      userId,
      createdAt: { gte: since },
    },
    _count: { _all: true },
  });

  const byFeature: Record<string, number> = {};
  const byEvent: Record<string, number> = {};
  let totalEvents = 0;

  for (const row of grouped) {
    const count = row._count._all;
    totalEvents += count;
    byFeature[row.feature] = (byFeature[row.feature] ?? 0) + count;
    byEvent[row.event] = (byEvent[row.event] ?? 0) + count;
  }

  return {
    windowDays: 30,
    totalEvents,
    byFeature,
    byEvent,
  };
}
