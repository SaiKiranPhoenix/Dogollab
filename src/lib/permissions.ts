export type ShareRole =
  | "VIEWER"
  | "COMMENTER"
  | "SUGGESTER"
  | "EDITOR"
  | "ADMIN";

export type LinkAccess =
  | "RESTRICTED"
  | "LINK_VIEW"
  | "LINK_COMMENT"
  | "LINK_SUGGEST"
  | "LINK_EDIT";

export type DocumentAccessLevel = "OWNER" | ShareRole | "NONE";

export interface DocumentCapabilities {
  accessLevel: DocumentAccessLevel;
  canRead: boolean;
  canExport: boolean;
  canComment: boolean;
  canSuggest: boolean;
  canEdit: boolean;
  canResolveComments: boolean;
  canDecideSuggestions: boolean;
  canManageVersions: boolean;
  canManageShares: boolean;
  canDelete: boolean;
}

export interface PermissionShare {
  userId: string;
  role: ShareRole;
  allowExport?: boolean;
  expiresAt?: Date | string | null;
}

export interface PermissionDocument {
  ownerId: string;
  shares: PermissionShare[];
  linkAccess?: LinkAccess | null;
  shareLink?: { access: LinkAccess } | null;
}

const ROLE_RANK: Record<DocumentAccessLevel, number> = {
  NONE: 0,
  VIEWER: 1,
  COMMENTER: 2,
  SUGGESTER: 3,
  EDITOR: 4,
  ADMIN: 5,
  OWNER: 6,
};

const LINK_ACCESS_TO_ROLE: Record<LinkAccess, DocumentAccessLevel> = {
  RESTRICTED: "NONE",
  LINK_VIEW: "VIEWER",
  LINK_COMMENT: "COMMENTER",
  LINK_SUGGEST: "SUGGESTER",
  LINK_EDIT: "EDITOR",
};

function resolveLinkAccess(doc: PermissionDocument): LinkAccess {
  return doc.linkAccess ?? doc.shareLink?.access ?? "RESTRICTED";
}

function isShareExpired(
  expiresAt: Date | string | null | undefined,
  nowMs: number,
): boolean {
  if (!expiresAt) {
    return false;
  }
  const time =
    expiresAt instanceof Date ? expiresAt.getTime() : Date.parse(expiresAt);
  if (Number.isNaN(time)) {
    return false;
  }
  return time <= nowMs;
}

function findActiveShare(
  doc: PermissionDocument,
  userId: string,
  nowMs: number,
): PermissionShare | undefined {
  const share = doc.shares.find((entry) => entry.userId === userId);
  if (!share) {
    return undefined;
  }
  if (isShareExpired(share.expiresAt, nowMs)) {
    return undefined;
  }
  return share;
}

/**
 * Resolves the effective access level a user has on a document,
 * honoring ownership, non-expired collaborator shares, and link access policy.
 */
export function getUserDocumentAccess(
  doc: PermissionDocument,
  userId: string | null | undefined,
  now: Date = new Date(),
): DocumentAccessLevel {
  if (!userId) {
    return "NONE";
  }

  if (doc.ownerId === userId) {
    return "OWNER";
  }

  const nowMs = now.getTime();
  const activeShare = findActiveShare(doc, userId, nowMs);
  const shareRole: DocumentAccessLevel = activeShare?.role ?? "NONE";
  const linkRole = LINK_ACCESS_TO_ROLE[resolveLinkAccess(doc)];

  return ROLE_RANK[shareRole] >= ROLE_RANK[linkRole] ? shareRole : linkRole;
}

/**
 * Resolves the full granular RBAC capability matrix for a user on a document.
 */
export function resolveDocumentCapabilities(
  doc: PermissionDocument,
  userId: string | null | undefined,
  now: Date = new Date(),
): DocumentCapabilities {
  const accessLevel = getUserDocumentAccess(doc, userId, now);
  const rank = ROLE_RANK[accessLevel];

  const activeShare = userId ? findActiveShare(doc, userId, now.getTime()) : undefined;
  const exportBlockedByShare =
    accessLevel !== "OWNER" && activeShare?.allowExport === false;

  const canRead = rank >= ROLE_RANK.VIEWER;
  const canEdit = rank >= ROLE_RANK.EDITOR;

  return {
    accessLevel,
    canRead,
    canExport: canRead && !exportBlockedByShare,
    canComment: rank >= ROLE_RANK.COMMENTER,
    canSuggest: rank >= ROLE_RANK.SUGGESTER,
    canEdit,
    canResolveComments: canEdit,
    canDecideSuggestions: canEdit,
    canManageVersions: canEdit,
    canManageShares: rank >= ROLE_RANK.ADMIN,
    canDelete: accessLevel === "OWNER",
  };
}

export function canReadDocument(
  doc: PermissionDocument,
  userId: string | null | undefined,
): boolean {
  return resolveDocumentCapabilities(doc, userId).canRead;
}

export function canExportDocument(
  doc: PermissionDocument,
  userId: string | null | undefined,
): boolean {
  return resolveDocumentCapabilities(doc, userId).canExport;
}

export function canCommentDocument(
  doc: PermissionDocument,
  userId: string | null | undefined,
): boolean {
  return resolveDocumentCapabilities(doc, userId).canComment;
}

export function canSuggestDocument(
  doc: PermissionDocument,
  userId: string | null | undefined,
): boolean {
  return resolveDocumentCapabilities(doc, userId).canSuggest;
}

export function canWriteCrdtDocument(
  doc: PermissionDocument,
  userId: string | null | undefined,
): boolean {
  const caps = resolveDocumentCapabilities(doc, userId);
  return caps.canEdit || caps.canSuggest;
}

export function canEditDocument(
  doc: PermissionDocument,
  userId: string | null | undefined,
): boolean {
  return resolveDocumentCapabilities(doc, userId).canEdit;
}

export function canDeleteDocument(
  doc: PermissionDocument,
  userId: string | null | undefined,
): boolean {
  return resolveDocumentCapabilities(doc, userId).canDelete;
}

export function canManageShares(
  doc: PermissionDocument,
  userId: string | null | undefined,
): boolean {
  return resolveDocumentCapabilities(doc, userId).canManageShares;
}

export function formatRoleLabel(role: DocumentAccessLevel): string {
  switch (role) {
    case "OWNER":
      return "Owner";
    case "ADMIN":
      return "Admin";
    case "EDITOR":
      return "Editor";
    case "SUGGESTER":
      return "Suggester";
    case "COMMENTER":
      return "Commenter";
    case "VIEWER":
      return "Viewer";
    default:
      return "None";
  }
}
