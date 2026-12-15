import { beforeEach, describe, expect, it, vi } from "vitest";

const getDocumentPermissionsOrThrowMock = vi.fn();
const findUserByEmailMock = vi.fn();
const findUserByIdMock = vi.fn();

const prismaMock = {
  documentLink: {
    upsert: vi.fn(),
    findUnique: vi.fn(),
  },
  documentShare: {
    upsert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  documentInvite: {
    upsert: vi.fn(),
    deleteMany: vi.fn(),
    findUnique: vi.fn(),
    delete: vi.fn(),
  },
  $transaction: vi.fn(),
};

vi.mock("@/lib/prisma", () => ({
  prisma: prismaMock,
}));

vi.mock("@/services/document.service", () => ({
  getDocumentPermissionsOrThrow: getDocumentPermissionsOrThrowMock,
  shareSelect: {},
  inviteSelect: {},
  shareLinkSelect: {},
}));

vi.mock("@/services/user.service", () => ({
  findUserByEmail: findUserByEmailMock,
  findUserById: findUserByIdMock,
}));

describe("share.service email sharing, pending invites, and link resolution", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.$transaction.mockImplementation(
      async (callback: (tx: typeof prismaMock) => Promise<unknown>) =>
        callback(prismaMock),
    );
  });

  it("creates a pending invite when sharing by email with a user who has not signed up yet", async () => {
    getDocumentPermissionsOrThrowMock.mockResolvedValue({
      id: "doc-1",
      ownerId: "owner-1",
      shares: [],
      shareLink: null,
    });
    findUserByEmailMock.mockResolvedValue(null);
    findUserByIdMock.mockResolvedValue({
      id: "owner-1",
      name: "Alice",
      email: "alice@example.com",
    });
    prismaMock.documentLink.upsert.mockResolvedValue({
      access: "RESTRICTED",
      token: "link-tok",
    });
    prismaMock.documentInvite.upsert.mockResolvedValue({
      id: "inv-1",
      documentId: "doc-1",
      email: "newuser@company.com",
      role: "EDITOR",
      token: "inv-tok-123",
      createdAt: new Date(),
    });

    const { shareDocumentForOwner } = await import("@/services/share.service");
    const res = await shareDocumentForOwner("doc-1", "owner-1", {
      email: "  NewUser@Company.com ",
      role: "EDITOR",
    });

    expect(res.kind).toBe("invite");
    expect(prismaMock.documentInvite.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          documentId_email: {
            documentId: "doc-1",
            email: "newuser@company.com",
          },
        },
      }),
    );
  });

  it("rejects claiming a targeted email invite when signed in with a different email", async () => {
    prismaMock.documentInvite.findUnique.mockResolvedValue({
      id: "inv-1",
      documentId: "doc-1",
      email: "bob@company.com",
      role: "EDITOR",
      document: { ownerId: "owner-1" },
    });

    const { resolveShareTokenForUser } = await import(
      "@/services/share.service"
    );

    await expect(
      resolveShareTokenForUser("inv-tok-123", {
        id: "user-other",
        email: "charlie@company.com",
      }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("allows any signed-in user to open a LINK_EDIT share link", async () => {
    prismaMock.documentInvite.findUnique.mockResolvedValue(null);
    prismaMock.documentLink.findUnique.mockResolvedValue({
      access: "LINK_EDIT",
      documentId: "doc-1",
      document: { ownerId: "owner-1", shares: [] },
    });

    const { resolveShareTokenForUser } = await import(
      "@/services/share.service"
    );

    const resolved = await resolveShareTokenForUser("link-tok", {
      id: "user-charlie",
      email: "charlie@company.com",
    });

    expect(resolved).toEqual({ documentId: "doc-1", claimed: false });
  });
});
