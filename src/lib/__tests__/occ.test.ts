import { beforeEach, describe, expect, it, vi } from "vitest";

const findUniqueMock = vi.fn();
const updateManyMock = vi.fn();
const emitDomainEventMock = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    document: {
      findUnique: findUniqueMock,
      updateMany: updateManyMock,
    },
  },
}));

vi.mock("@/lib/events", () => ({
  emitDomainEvent: emitDomainEventMock,
}));

describe("document.service optimistic concurrency", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("throws 409 VERSION_CONFLICT when expectedVersion is stale", async () => {
    findUniqueMock.mockResolvedValueOnce({
      id: "doc-1",
      ownerId: "user-1",
      shares: [],
    });
    updateManyMock.mockResolvedValueOnce({ count: 0 });

    const { updateDocumentForUser } = await import(
      "@/services/document.service"
    );

    await expect(
      updateDocumentForUser("doc-1", "user-1", {
        title: "Stale Edit",
        expectedVersion: 1,
      }),
    ).rejects.toMatchObject({
      status: 409,
      code: "VERSION_CONFLICT",
    });
  });

  it("updates atomically and increments version when expectedVersion matches", async () => {
    findUniqueMock
      .mockResolvedValueOnce({
        id: "doc-1",
        ownerId: "user-1",
        shares: [],
      })
      .mockResolvedValueOnce({
        id: "doc-1",
        title: "Fresh Edit",
        content: "<p>Safe</p>",
        version: 2,
        ownerId: "user-1",
        owner: { id: "user-1", name: "Alice", email: "alice@example.com" },
        shares: [],
        createdAt: new Date("2026-01-01T00:00:00Z"),
        updatedAt: new Date("2026-01-01T00:01:00Z"),
      });
    updateManyMock.mockResolvedValueOnce({ count: 1 });

    const { updateDocumentForUser } = await import(
      "@/services/document.service"
    );

    const result = await updateDocumentForUser("doc-1", "user-1", {
      title: "Fresh Edit",
      content: '<p>Safe</p><script>alert("xss")</script>',
      expectedVersion: 1,
    });

    expect(updateManyMock).toHaveBeenCalledWith({
      where: { id: "doc-1", version: 1 },
      data: {
        title: "Fresh Edit",
        content: "<p>Safe</p>",
        version: { increment: 1 },
      },
    });
    expect(result.document.version).toBe(2);
    expect(emitDomainEventMock).toHaveBeenCalledWith(
      expect.objectContaining({
        event: "document.updated",
        actorId: "user-1",
        documentId: "doc-1",
      }),
    );
  });
});
