import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = {
  user: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  document: {
    findMany: vi.fn(),
  },
  documentShare: {
    findMany: vi.fn(),
  },
  documentInvite: {
    findMany: vi.fn(),
  },
};

vi.mock("@/lib/prisma", () => ({
  prisma: prismaMock,
}));

describe("profile service overview, update, and export", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("aggregates owned/shared stats, words, collaborators, and recent documents", async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: "user-alice",
      name: "Alice",
      email: "alice@company.com",
      createdAt: new Date("2026-01-15T10:00:00.000Z"),
    });
    prismaMock.document.findMany.mockResolvedValue([
      {
        id: "doc-1",
        title: "Architecture Spec",
        content: "<p>Hello distributed world</p>",
        updatedAt: new Date("2026-12-15T10:00:00.000Z"),
        shares: [
          {
            user: {
              id: "user-bob",
              name: "Bob",
              email: "bob@company.com",
            },
          },
        ],
      },
    ]);
    prismaMock.documentShare.findMany.mockResolvedValue([
      {
        role: "EDITOR",
        document: {
          id: "doc-2",
          title: "Launch Plan",
          content: "<p>Shared notes</p>",
          updatedAt: new Date("2026-12-15T11:00:00.000Z"),
          owner: {
            id: "user-bob",
            name: "Bob",
            email: "bob@company.com",
          },
        },
      },
    ]);
    prismaMock.documentInvite.findMany.mockResolvedValue([
      {
        id: "inv-1",
        documentId: "doc-1",
        email: "maya@company.com",
        role: "VIEWER",
        token: "tok-1",
        createdAt: new Date("2026-12-15T09:00:00.000Z"),
        document: { title: "Architecture Spec" },
      },
    ]);

    const { getUserProfileOverview } = await import("@/services/user.service");
    const overview = await getUserProfileOverview("user-alice");

    expect(overview.stats).toEqual({
      ownedCount: 1,
      sharedCount: 1,
      collaboratorsCount: 1,
      pendingInvitesCount: 1,
      totalWords: 3,
    });
    expect(overview.collaborators[0]).toMatchObject({
      id: "user-bob",
      sharedDocCount: 2,
    });
    expect(overview.recentDocuments[0].id).toBe("doc-2");
    expect(overview.outgoingInvites[0].documentTitle).toBe("Architecture Spec");
  });

  it("updates display name and rejects empty names", async () => {
    prismaMock.user.update.mockResolvedValue({
      id: "user-alice",
      name: "Alice Johnson",
      email: "alice@company.com",
    });

    const { updateUserProfile } = await import("@/services/user.service");

    await expect(
      updateUserProfile("user-alice", { name: "   " }),
    ).rejects.toMatchObject({ status: 400 });

    const updated = await updateUserProfile("user-alice", {
      name: "  Alice Johnson  ",
    });
    expect(updated.name).toBe("Alice Johnson");
  });
});
