import { describe, expect, it } from "vitest";
import {
  canCommentDocument,
  canDeleteDocument,
  canEditDocument,
  canExportDocument,
  canManageShares,
  canReadDocument,
  canSuggestDocument,
  canWriteCrdtDocument,
  getUserDocumentAccess,
  resolveDocumentCapabilities,
  type PermissionDocument,
} from "../permissions";

const sampleDoc: PermissionDocument = {
  ownerId: "user-alice",
  shares: [
    { userId: "user-admin", role: "ADMIN" },
    { userId: "user-bob", role: "EDITOR" },
    { userId: "user-sug", role: "SUGGESTER" },
    { userId: "user-com", role: "COMMENTER", allowExport: false },
    { userId: "user-charlie", role: "VIEWER" },
    {
      userId: "user-expired",
      role: "EDITOR",
      expiresAt: new Date("2020-01-01T00:00:00.000Z"),
    },
  ],
};

describe("granular RBAC document permissions", () => {
  it("grants full permissions to the document owner", () => {
    expect(getUserDocumentAccess(sampleDoc, "user-alice")).toBe("OWNER");
    expect(canReadDocument(sampleDoc, "user-alice")).toBe(true);
    expect(canExportDocument(sampleDoc, "user-alice")).toBe(true);
    expect(canEditDocument(sampleDoc, "user-alice")).toBe(true);
    expect(canDeleteDocument(sampleDoc, "user-alice")).toBe(true);
    expect(canManageShares(sampleDoc, "user-alice")).toBe(true);
  });

  it("allows admins to manage shares and co-edit, without deleting the document", () => {
    const caps = resolveDocumentCapabilities(sampleDoc, "user-admin");
    expect(caps.accessLevel).toBe("ADMIN");
    expect(caps.canEdit).toBe(true);
    expect(caps.canManageShares).toBe(true);
    expect(caps.canDelete).toBe(false);
  });

  it("allows shared editors to read and edit, but not delete or manage shares", () => {
    expect(getUserDocumentAccess(sampleDoc, "user-bob")).toBe("EDITOR");
    expect(canReadDocument(sampleDoc, "user-bob")).toBe(true);
    expect(canEditDocument(sampleDoc, "user-bob")).toBe(true);
    expect(canDeleteDocument(sampleDoc, "user-bob")).toBe(false);
    expect(canManageShares(sampleDoc, "user-bob")).toBe(false);
  });

  it("allows suggesters to propose tracked CRDT suggestions without direct editing or accept rights", () => {
    const caps = resolveDocumentCapabilities(sampleDoc, "user-sug");
    expect(caps.accessLevel).toBe("SUGGESTER");
    expect(canReadDocument(sampleDoc, "user-sug")).toBe(true);
    expect(canCommentDocument(sampleDoc, "user-sug")).toBe(true);
    expect(canSuggestDocument(sampleDoc, "user-sug")).toBe(true);
    expect(canWriteCrdtDocument(sampleDoc, "user-sug")).toBe(true);
    expect(canEditDocument(sampleDoc, "user-sug")).toBe(false);
    expect(caps.canDecideSuggestions).toBe(false);
    expect(caps.canManageVersions).toBe(false);
  });

  it("allows commenters to comment without suggesting/editing, and enforces allowExport=false", () => {
    const caps = resolveDocumentCapabilities(sampleDoc, "user-com");
    expect(caps.accessLevel).toBe("COMMENTER");
    expect(caps.canRead).toBe(true);
    expect(caps.canComment).toBe(true);
    expect(caps.canSuggest).toBe(false);
    expect(caps.canEdit).toBe(false);
    expect(caps.canExport).toBe(false);
  });

  it("allows shared viewers to read only (no commenting or editing)", () => {
    expect(getUserDocumentAccess(sampleDoc, "user-charlie")).toBe("VIEWER");
    expect(canReadDocument(sampleDoc, "user-charlie")).toBe(true);
    expect(canCommentDocument(sampleDoc, "user-charlie")).toBe(false);
    expect(canEditDocument(sampleDoc, "user-charlie")).toBe(false);
    expect(canDeleteDocument(sampleDoc, "user-charlie")).toBe(false);
    expect(canManageShares(sampleDoc, "user-charlie")).toBe(false);
  });

  it("revokes expired collaborator shares automatically", () => {
    expect(getUserDocumentAccess(sampleDoc, "user-expired")).toBe("NONE");
    expect(canReadDocument(sampleDoc, "user-expired")).toBe(false);
    expect(canEditDocument(sampleDoc, "user-expired")).toBe(false);
  });

  it("denies all permissions to unauthorized or missing users", () => {
    for (const userId of ["user-stranger", "", null, undefined]) {
      expect(getUserDocumentAccess(sampleDoc, userId)).toBe("NONE");
      expect(canReadDocument(sampleDoc, userId)).toBe(false);
      expect(canEditDocument(sampleDoc, userId)).toBe(false);
      expect(canDeleteDocument(sampleDoc, userId)).toBe(false);
      expect(canManageShares(sampleDoc, userId)).toBe(false);
    }
  });

  it("applies LINK_VIEW, LINK_COMMENT, LINK_SUGGEST, and LINK_EDIT policies cleanly", () => {
    expect(
      getUserDocumentAccess(
        { ...sampleDoc, shareLink: { access: "LINK_VIEW" } },
        "user-stranger",
      ),
    ).toBe("VIEWER");

    expect(
      getUserDocumentAccess(
        { ...sampleDoc, shareLink: { access: "LINK_COMMENT" } },
        "user-stranger",
      ),
    ).toBe("COMMENTER");

    expect(
      getUserDocumentAccess(
        { ...sampleDoc, shareLink: { access: "LINK_SUGGEST" } },
        "user-stranger",
      ),
    ).toBe("SUGGESTER");

    const editLinkDoc: PermissionDocument = {
      ...sampleDoc,
      shareLink: { access: "LINK_EDIT" },
    };
    expect(getUserDocumentAccess(editLinkDoc, "user-stranger")).toBe("EDITOR");
    expect(canEditDocument(editLinkDoc, "user-stranger")).toBe(true);
    expect(canManageShares(editLinkDoc, "user-stranger")).toBe(false);
    expect(canDeleteDocument(editLinkDoc, "user-stranger")).toBe(false);
  });
});
