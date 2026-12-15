const COLLABORATOR_PALETTE = [
  "#625efd",
  "#0284c7",
  "#059669",
  "#d97706",
  "#db2777",
  "#7c3aed",
  "#0d9488",
  "#ea580c",
] as const;

/**
 * Returns a consistent, accessible accent color for a collaborator ID.
 */
export function getCollaboratorColor(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i += 1) {
    hash = (hash * 31 + userId.charCodeAt(i)) >>> 0;
  }
  return COLLABORATOR_PALETTE[hash % COLLABORATOR_PALETTE.length];
}
