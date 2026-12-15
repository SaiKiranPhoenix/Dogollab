export type ShareRole = "VIEWER" | "EDITOR";
export type DocumentAccessLevel = "OWNER" | ShareRole | "NONE";

export interface PermissionShare {
  userId: string;
  role: ShareRole;
}

export interface PermissionDocument {
  ownerId: string;
  shares: PermissionShare[];
}

/**
 * Resolves the effective access level a user has on a document.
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
  return share ? share.role : "NONE";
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
 * Returns true if the user can manage shares on the document (owner only).
 */
export function canManageShares(
  doc: PermissionDocument,
  userId: string | null | undefined,
): boolean {
  return getUserDocumentAccess(doc, userId) === "OWNER";
}
