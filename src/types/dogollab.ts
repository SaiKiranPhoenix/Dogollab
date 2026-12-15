export type ShareRole = "VIEWER" | "EDITOR";
export type DocumentAccessLevel = "OWNER" | ShareRole | "NONE";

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
  createdAt?: string;
  user: UserSummary;
}

export interface DocumentSummaryRecord {
  id: string;
  title: string;
  version: number;
  ownerId: string;
  owner: UserSummary;
  shares: DocumentShareRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface DocumentRecord extends DocumentSummaryRecord {
  content: string;
}

export interface SharedDocumentRecord extends DocumentSummaryRecord {
  role: ShareRole;
}
