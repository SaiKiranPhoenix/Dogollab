import { afterEach, describe, expect, it, vi } from "vitest";
import { getFeatureFlags, isFeatureEnabled } from "../feature-flags";
import { sanitizeAnalyticsMetadata, trackAnalyticsSchema } from "../analytics-schema";

describe("feature flags", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("enables all engagement features by default", () => {
    const flags = getFeatureFlags();
    expect(flags).toEqual({
      templates: true,
      outlineAndFocus: true,
      commandMenu: true,
      activityInbox: true,
      pinnedDocs: true,
    });
  });

  it("allows disabling individual features via FF_* or NEXT_PUBLIC_FF_*", () => {
    vi.stubEnv("FF_TEMPLATES", "false");
    vi.stubEnv("NEXT_PUBLIC_FF_COMMAND_MENU", "0");
    vi.stubEnv("FF_PINNED_DOCS", "off");

    expect(isFeatureEnabled("templates")).toBe(false);
    expect(isFeatureEnabled("commandMenu")).toBe(false);
    expect(isFeatureEnabled("pinnedDocs")).toBe(false);
    expect(isFeatureEnabled("outlineAndFocus")).toBe(true);
    expect(isFeatureEnabled("activityInbox")).toBe(true);
  });
});

describe("analytics payload & privacy sanitization", () => {
  it("keeps only allowlisted metadata keys and truncates long values", () => {
    const cleaned = sanitizeAnalyticsMetadata({
      templateId: "product-spec",
      command: "heading1",
      email: "secret@example.com",
      documentBody: "sensitive prose",
      unreadCount: 4,
    });

    expect(cleaned).toEqual({
      templateId: "product-spec",
      command: "heading1",
      unreadCount: 4,
    });
  });

  it("validates event names and feature names strictly with Zod", () => {
    const valid = trackAnalyticsSchema.safeParse({
      event: "template_used",
      feature: "templates",
      metadata: { templateId: "meeting-notes" },
    });
    expect(valid.success).toBe(true);

    const invalid = trackAnalyticsSchema.safeParse({
      event: "arbitrary_event",
      feature: "templates",
    });
    expect(invalid.success).toBe(false);
  });
});
