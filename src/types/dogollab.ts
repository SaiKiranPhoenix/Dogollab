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

export type DocumentKind = "DOCUMENT" | "PDF";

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

export type ConnectionStatus =
  | "connecting"
  | "synced"
  | "syncing"
  | "offline"
  | "revoked"
  | "error";

export interface UserSummary {
  id: string;
  name: string;
  email: string;
  image?: string | null;
}

export interface DocumentShareRecord {
  id: string;
  documentId: string;
  userId: string;
  role: ShareRole;
  allowExport: boolean;
  expiresAt: string | null;
  createdAt?: string;
  user: UserSummary;
}

export interface DocumentInviteRecord {
  id: string;
  documentId: string;
  email: string;
  role: ShareRole;
  allowExport: boolean;
  expiresAt: string | null;
  token: string;
  createdAt?: string;
}

export interface DocumentLinkRecord {
  access: LinkAccess;
  token: string;
}

export interface DocumentSummaryRecord {
  id: string;
  title: string;
  docType?: DocumentKind;
  pdfPageCount?: number | null;
  version: number;
  ownerId: string;
  owner: UserSummary;
  shares: DocumentShareRecord[];
  shareLink?: DocumentLinkRecord | null;
  excerpt?: string;
  pinned?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentRecord extends DocumentSummaryRecord {
  content: string;
  invites?: DocumentInviteRecord[];
}

export interface SharedDocumentRecord extends DocumentSummaryRecord {
  role: ShareRole;
}

export interface RealtimePeer {
  clientId: number;
  userId: string;
  name: string;
  email: string;
  color: string;
  isSelf?: boolean;
  pdfCursor?: { pageIndex: number; x: number; y: number } | null;
}

export interface EmailDeliveryResult {
  status: "sent" | "skipped" | "failed";
  provider?: "resend" | "smtp";
  reason?: string;
}

export type CommentStatus = "OPEN" | "RESOLVED";
export type CommentKind = "COMMENT" | "SUGGESTION";
export type SuggestionResolution = "ACCEPTED" | "REJECTED";
export type EditorMode = "editing" | "suggesting";

export interface DocumentCommentReplyRecord {
  id: string;
  commentId: string;
  authorId: string;
  body: string;
  createdAt: string;
  author: UserSummary;
}

export interface DocumentCommentRecord {
  id: string;
  documentId: string;
  authorId: string;
  kind: CommentKind;
  status: CommentStatus;
  quote: string;
  body: string;
  suggestionId: string | null;
  insertedText: string | null;
  deletedText: string | null;
  resolution: string | null;
  resolvedById: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  author: UserSummary;
  resolvedBy: UserSummary | null;
  replies: DocumentCommentReplyRecord[];
}

export interface DocumentVersionRecord {
  id: string;
  documentId: string;
  versionNumber: number;
  label: string | null;
  title: string;
  content: string;
  wordCount: number;
  createdById: string;
  createdBy: UserSummary;
  createdAt: string;
}
