import { z } from "zod";
import type { FeatureFlagName } from "@/lib/feature-flags";

export const ENGAGEMENT_EVENTS = [
  "template_used",
  "outline_jumped",
  "focus_mode_toggled",
  "command_palette_used",
  "slash_command_used",
  "activity_inbox_opened",
  "activity_marked_seen",
  "document_pinned",
  "document_unpinned",
] as const;

export type EngagementEventName = (typeof ENGAGEMENT_EVENTS)[number];

export const FEATURE_NAMES = [
  "templates",
  "outlineAndFocus",
  "commandMenu",
  "activityInbox",
  "pinnedDocs",
] as const satisfies readonly FeatureFlagName[];

const metadataValueSchema = z.union([z.string().max(64), z.number(), z.boolean()]);

export const trackAnalyticsSchema = z.object({
  event: z.enum(ENGAGEMENT_EVENTS),
  feature: z.enum(FEATURE_NAMES),
  documentId: z.string().cuid().optional(),
  metadata: z.record(z.string().max(32), metadataValueSchema).optional(),
});

export type TrackAnalyticsInput = z.infer<typeof trackAnalyticsSchema>;

const ALLOWED_METADATA_KEYS = new Set([
  "templateId",
  "action",
  "command",
  "enabled",
  "headingLevel",
  "source",
  "unreadCount",
  "pinned",
]);

/**
 * Strips unexpected metadata keys or overly long values so analytics stay
 * strictly pseudonymous and free of document content or PII.
 */
export function sanitizeAnalyticsMetadata(
  metadata?: Record<string, string | number | boolean>
): Record<string, string | number | boolean> | undefined {
  if (!metadata) {
    return undefined;
  }

  const cleaned: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (!ALLOWED_METADATA_KEYS.has(key)) {
      continue;
    }
    if (typeof value === "string") {
      cleaned[key] = value.slice(0, 64);
    } else if (typeof value === "number" && Number.isFinite(value)) {
      cleaned[key] = value;
    } else if (typeof value === "boolean") {
      cleaned[key] = value;
    }
  }

  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}
