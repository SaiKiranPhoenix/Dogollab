export type ShareRole = "VIEWER" | "EDITOR";
export type DocumentAccessLevel = "OWNER" | ShareRole | "NONE";

export interface UserSummary {
  id: string;
  name: string;
  email: string;
}

export interface DocumentShareRecord {
  id: string;
  documentId: string;
  userId: string;
  role: ShareRole;
  createdAt?: string;
  user: UserSummary;
}

export interface DocumentRecord {
  id: string;
  title: string;
  content: string;
  ownerId: string;
  owner: UserSummary;
  shares: DocumentShareRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface SharedDocumentRecord extends DocumentRecord {
  role: ShareRole;
}
