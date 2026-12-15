import type { EngagementEventName } from "@/lib/analytics-schema";
import type { FeatureFlagName } from "@/lib/feature-flags";

export interface ClientAnalyticsPayload {
  event: EngagementEventName;
  feature: FeatureFlagName;
  documentId?: string;
  metadata?: Record<string, string | number | boolean>;
}

/**
 * Lightweight, privacy-safe fire-and-forget engagement event emitter.
 * Never throws or blocks UI interactions.
 */
export function trackEngagementEvent(payload: ClientAnalyticsPayload): void {
  if (typeof window === "undefined") {
    return;
  }

  const body = JSON.stringify(payload);

  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon("/api/analytics", blob)) {
        return;
      }
    }

    void fetch("/api/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Ignore network / beacon failures cleanly.
  }
}
