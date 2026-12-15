export type ShareRole = "VIEWER" | "EDITOR";
export type LinkAccess = "RESTRICTED" | "LINK_VIEW" | "LINK_EDIT";
export type DocumentAccessLevel = "OWNER" | ShareRole | "NONE";

export interface PermissionShare {
  userId: string;
  role: ShareRole;
}

export interface PermissionDocument {
  ownerId: string;
  shares: PermissionShare[];
  linkAccess?: LinkAccess | null;
  shareLink?: { access: LinkAccess } | null;
}

function resolveLinkAccess(doc: PermissionDocument): LinkAccess {
  return doc.linkAccess ?? doc.shareLink?.access ?? "RESTRICTED";
}

/**
 * Resolves the effective access level a user has on a document,
 * combining ownership, explicit collaborator shares, and document link policy.
 */
export function getUserDocumentAccess(
  doc: PermissionDocument,
  userId: string | null | undefined,
): DocumentAccessLevel {
  if (!userId) {
    return "NONE";
  }

  if (doc.ownerId === userId) {
    return "OWNER";
  }

  const share = doc.shares.find((entry) => entry.userId === userId);
  const linkAccess = resolveLinkAccess(doc);

  if (share?.role === "EDITOR" || linkAccess === "LINK_EDIT") {
    return "EDITOR";
  }

  if (share?.role === "VIEWER" || linkAccess === "LINK_VIEW") {
    return "VIEWER";
  }

  return "NONE";
}

/**
 * Returns true if the user can view the document (owner, editor, or viewer).
 */
export function canReadDocument(
  doc: PermissionDocument,
  userId: string | null | undefined,
): boolean {
  return getUserDocumentAccess(doc, userId) !== "NONE";
}

/**
 * Returns true if the user can edit the document (owner or editor).
 */
export function canEditDocument(
  doc: PermissionDocument,
  userId: string | null | undefined,
): boolean {
  const access = getUserDocumentAccess(doc, userId);
  return access === "OWNER" || access === "EDITOR";
}

/**
 * Returns true if the user can delete the document (owner only).
 */
export function canDeleteDocument(
  doc: PermissionDocument,
  userId: string | null | undefined,
): boolean {
  return getUserDocumentAccess(doc, userId) === "OWNER";
}

/**
 * Returns true if the user can manage shares and link access (owner only).
 */
export function canManageShares(
  doc: PermissionDocument,
  userId: string | null | undefined,
): boolean {
  return getUserDocumentAccess(doc, userId) === "OWNER";
}
