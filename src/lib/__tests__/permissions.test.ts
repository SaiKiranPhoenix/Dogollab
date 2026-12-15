import { describe, expect, it } from "vitest";
import {
  canDeleteDocument,
  canEditDocument,
  canManageShares,
  canReadDocument,
  getUserDocumentAccess,
  type PermissionDocument,
} from "../permissions";

const sampleDoc: PermissionDocument = {
  ownerId: "user-alice",
  shares: [
    { userId: "user-bob", role: "EDITOR" },
    { userId: "user-charlie", role: "VIEWER" },
  ],
};

describe("document permissions", () => {
  it("grants full permissions to the document owner", () => {
    expect(getUserDocumentAccess(sampleDoc, "user-alice")).toBe("OWNER");
    expect(canReadDocument(sampleDoc, "user-alice")).toBe(true);
    expect(canEditDocument(sampleDoc, "user-alice")).toBe(true);
    expect(canDeleteDocument(sampleDoc, "user-alice")).toBe(true);
    expect(canManageShares(sampleDoc, "user-alice")).toBe(true);
  });

  it("allows shared editors to read and edit, but not delete or manage shares", () => {
    expect(getUserDocumentAccess(sampleDoc, "user-bob")).toBe("EDITOR");
    expect(canReadDocument(sampleDoc, "user-bob")).toBe(true);
    expect(canEditDocument(sampleDoc, "user-bob")).toBe(true);
    expect(canDeleteDocument(sampleDoc, "user-bob")).toBe(false);
    expect(canManageShares(sampleDoc, "user-bob")).toBe(false);
  });

  it("allows shared viewers to read only", () => {
    expect(getUserDocumentAccess(sampleDoc, "user-charlie")).toBe("VIEWER");
    expect(canReadDocument(sampleDoc, "user-charlie")).toBe(true);
    expect(canEditDocument(sampleDoc, "user-charlie")).toBe(false);
    expect(canDeleteDocument(sampleDoc, "user-charlie")).toBe(false);
    expect(canManageShares(sampleDoc, "user-charlie")).toBe(false);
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

  it("applies LINK_VIEW and LINK_EDIT policies for signed-in users without granting ownership", () => {
    const viewLinkDoc: PermissionDocument = {
      ...sampleDoc,
      shareLink: { access: "LINK_VIEW" },
    };
    expect(getUserDocumentAccess(viewLinkDoc, "user-stranger")).toBe("VIEWER");
    expect(canReadDocument(viewLinkDoc, "user-stranger")).toBe(true);
    expect(canEditDocument(viewLinkDoc, "user-stranger")).toBe(false);
    expect(getUserDocumentAccess(viewLinkDoc, "user-bob")).toBe("EDITOR");
    expect(getUserDocumentAccess(viewLinkDoc, null)).toBe("NONE");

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
