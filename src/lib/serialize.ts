import type {
  DocumentRecord,
  DocumentShareRecord,
  DocumentSummaryRecord,
  ShareRole,
  SharedDocumentRecord,
  UserSummary,
} from "@/types/dogollab";

interface RawShare {
  id: string;
  documentId: string;
  userId: string;
  role: ShareRole;
  createdAt: Date;
  user: UserSummary;
}

interface RawDocumentSummary {
  id: string;
  title: string;
  version: number;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
  owner: UserSummary;
  shares: RawShare[];
}

interface RawDocumentDetail extends RawDocumentSummary {
  content: string;
}

function serializeShare(share: RawShare): DocumentShareRecord {
  return {
    ...share,
    createdAt: share.createdAt.toISOString(),
  };
}

export function serializeDocumentSummary(
  doc: RawDocumentSummary,
): DocumentSummaryRecord {
  return {
    ...doc,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
    shares: doc.shares.map(serializeShare),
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
  };
}
