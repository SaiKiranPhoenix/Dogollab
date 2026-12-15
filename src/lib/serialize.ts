import { getDocumentExcerpt } from "@/lib/format";
import type {
  DocumentInviteRecord,
  DocumentKind,
  DocumentLinkRecord,
  DocumentRecord,
  DocumentShareRecord,
  DocumentSummaryRecord,
  LinkAccess,
  ShareRole,
  SharedDocumentRecord,
  UserSummary,
} from "@/types/dogollab";

interface RawShare {
  id: string;
  documentId: string;
  userId: string;
  role: ShareRole;
  allowExport: boolean;
  expiresAt: Date | null;
  createdAt: Date;
  user: UserSummary;
}

interface RawInvite {
  id: string;
  documentId: string;
  email: string;
  role: ShareRole;
  allowExport: boolean;
  expiresAt: Date | null;
  token: string;
  createdAt: Date;
}

interface RawShareLink {
  access: LinkAccess;
  token: string;
}

interface RawDocumentSummary {
  id: string;
  title: string;
  docType?: DocumentKind;
  pdfPageCount?: number | null;
  content?: string;
  excerpt?: string;
  pinned?: boolean;
  version: number;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
  owner: UserSummary;
  shares: RawShare[];
  shareLink?: RawShareLink | null;
}

interface RawDocumentDetail extends RawDocumentSummary {
  content: string;
  invites?: RawInvite[];
}

function serializeShare(share: RawShare): DocumentShareRecord {
  return {
    ...share,
    expiresAt: share.expiresAt ? share.expiresAt.toISOString() : null,
    createdAt: share.createdAt.toISOString(),
  };
}

function serializeInvite(invite: RawInvite): DocumentInviteRecord {
  return {
    ...invite,
    expiresAt: invite.expiresAt ? invite.expiresAt.toISOString() : null,
    createdAt: invite.createdAt.toISOString(),
  };
}

function serializeShareLink(
  shareLink?: RawShareLink | null,
): DocumentLinkRecord | null {
  if (!shareLink) {
    return null;
  }
  return {
    access: shareLink.access,
    token: shareLink.token,
  };
}

export function serializeDocumentSummary(
  doc: RawDocumentSummary,
): DocumentSummaryRecord {
  return {
    id: doc.id,
    title: doc.title,
    ...(doc.docType !== undefined ? { docType: doc.docType } : {}),
    ...(doc.pdfPageCount !== undefined ? { pdfPageCount: doc.pdfPageCount } : {}),
    version: doc.version,
    ownerId: doc.ownerId,
    owner: doc.owner,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
    shares: doc.shares.map(serializeShare),
    shareLink: serializeShareLink(doc.shareLink),
    ...(doc.excerpt !== undefined
      ? { excerpt: doc.excerpt }
      : doc.content !== undefined
        ? { excerpt: getDocumentExcerpt(doc.content) }
        : {}),
    ...(doc.pinned !== undefined ? { pinned: doc.pinned } : {}),
  };
}

export function serializeSharedDocument(
  doc: RawDocumentSummary & { role: ShareRole },
): SharedDocumentRecord {
  return {
    ...serializeDocumentSummary(doc),
    role: doc.role,
  };
}

export function serializeDocumentDetail(
  doc: RawDocumentDetail,
): DocumentRecord {
  return {
    ...serializeDocumentSummary(doc),
    content: doc.content,
    ...(doc.invites ? { invites: doc.invites.map(serializeInvite) } : {}),
  };
}
