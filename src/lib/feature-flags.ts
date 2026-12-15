export type FeatureFlagName =
  | "templates"
  | "outlineAndFocus"
  | "commandMenu"
  | "activityInbox"
  | "pinnedDocs";

export type FeatureFlags = Record<FeatureFlagName, boolean>;

function parseBooleanFlag(
  publicValue: string | undefined,
  serverValue?: string
): boolean {
  const raw = serverValue ?? publicValue;
  if (raw === undefined || raw.trim() === "") {
    return true;
  }

  const normalized = raw.trim().toLowerCase();
  return !["false", "0", "off", "disabled", "no"].includes(normalized);
}

/**
 * Returns the resolved engagement feature flags.
 * Each flag defaults to enabled (`true`) and can be switched off via
 * `NEXT_PUBLIC_FF_*` (browser + server) or `FF_*` (server override).
 */
export function getFeatureFlags(): FeatureFlags {
  const isServer = typeof window === "undefined";

  return {
    templates: parseBooleanFlag(
      process.env.NEXT_PUBLIC_FF_TEMPLATES,
      isServer ? process.env.FF_TEMPLATES : undefined
    ),
    outlineAndFocus: parseBooleanFlag(
      process.env.NEXT_PUBLIC_FF_OUTLINE_FOCUS,
      isServer ? process.env.FF_OUTLINE_FOCUS : undefined
    ),
    commandMenu: parseBooleanFlag(
      process.env.NEXT_PUBLIC_FF_COMMAND_MENU,
      isServer ? process.env.FF_COMMAND_MENU : undefined
    ),
    activityInbox: parseBooleanFlag(
      process.env.NEXT_PUBLIC_FF_ACTIVITY_INBOX,
      isServer ? process.env.FF_ACTIVITY_INBOX : undefined
    ),
    pinnedDocs: parseBooleanFlag(
      process.env.NEXT_PUBLIC_FF_PINNED_DOCS,
      isServer ? process.env.FF_PINNED_DOCS : undefined
    ),
  };
}

export function isFeatureEnabled(flag: FeatureFlagName): boolean {
  return getFeatureFlags()[flag];
}
