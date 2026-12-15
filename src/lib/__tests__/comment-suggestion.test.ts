import { beforeEach, describe, expect, it, vi } from "vitest";
import { realtimeBroker } from "../realtime-broker";

const getDocumentPermissionsOrThrowMock = vi.fn();

const prismaMock = {
  documentComment: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  documentCommentReply: {
    create: vi.fn(),
  },
  $transaction: vi.fn(),
};

vi.mock("@/lib/prisma", () => ({
  prisma: prismaMock,
}));

vi.mock("@/services/document.service", () => ({
  getDocumentPermissionsOrThrow: getDocumentPermissionsOrThrowMock,
}));

describe("comment and suggestion service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.$transaction.mockImplementation(async (ops: unknown) => ops);
  });

  it("allows viewers to post comments and broadcasts comments-changed in realtime", async () => {
    getDocumentPermissionsOrThrowMock.mockResolvedValue({
      id: "doc-1",
      ownerId: "user-alice",
      shares: [{ id: "sh-1", userId: "user-viewer", role: "VIEWER" }],
      shareLink: null,
    });

    const now = new Date("2026-12-16T03:00:00.000Z");
    prismaMock.documentComment.create.mockResolvedValue({
      id: "com-1",
      documentId: "doc-1",
      authorId: "user-viewer",
      kind: "COMMENT",
      status: "OPEN",
      quote: "Quarterly goals",
      body: "Can we clarify Q2 targets?",
      suggestionId: null,
      insertedText: null,
      deletedText: null,
      resolution: null,
      resolvedById: null,
      resolvedAt: null,
      createdAt: now,
      updatedAt: now,
      author: {
        id: "user-viewer",
        name: "Charlie",
        email: "charlie@company.com",
      },
      resolvedBy: null,
      replies: [],
    });

    const events: string[] = [];
    const unsubscribe = realtimeBroker.subscribe("doc-1", (ev) => {
      events.push(ev.type);
    });

    const { createDocumentComment } = await import("@/services/comment.service");
    const created = await createDocumentComment("doc-1", "user-viewer", {
      kind: "COMMENT",
      quote: "Quarterly goals",
      body: "Can we clarify Q2 targets?",
    });

    unsubscribe();

    expect(created.id).toBe("com-1");
    expect(events).toContain("comments-changed");
  });

  it("blocks viewers from creating inline suggestions or accepting/rejecting suggestions", async () => {
    getDocumentPermissionsOrThrowMock.mockResolvedValue({
      id: "doc-1",
      ownerId: "user-alice",
      shares: [{ id: "sh-1", userId: "user-viewer", role: "VIEWER" }],
      shareLink: null,
    });

    prismaMock.documentComment.findUnique.mockResolvedValue({
      id: "sug-com-1",
      documentId: "doc-1",
      authorId: "user-alice",
      kind: "SUGGESTION",
    });

    const { createDocumentComment, updateDocumentComment } = await import(
      "@/services/comment.service"
    );

    await expect(
      createDocumentComment("doc-1", "user-viewer", {
        kind: "SUGGESTION",
        quote: "Hello",
        body: "Insert edit",
        suggestionId: "sug_1",
      }),
    ).rejects.toMatchObject({ status: 403 });

    await expect(
      updateDocumentComment("doc-1", "sug-com-1", "user-viewer", {
        status: "RESOLVED",
        resolution: "ACCEPTED",
      }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("upserts active suggestion threads rather than creating duplicates per keystroke", async () => {
    getDocumentPermissionsOrThrowMock.mockResolvedValue({
      id: "doc-1",
      ownerId: "user-alice",
      shares: [{ id: "sh-1", userId: "user-bob", role: "EDITOR" }],
      shareLink: null,
    });

    const now = new Date("2026-12-16T03:05:00.000Z");
    prismaMock.documentComment.findFirst.mockResolvedValue({ id: "sug-thread-1" });
    prismaMock.documentComment.update.mockResolvedValue({
      id: "sug-thread-1",
      documentId: "doc-1",
      authorId: "user-bob",
      kind: "SUGGESTION",
      status: "OPEN",
      quote: "Updated phrasing",
      body: 'Insert "Updated phrasing"',
      suggestionId: "sug_abc",
      insertedText: "Updated phrasing",
      deletedText: null,
      resolution: null,
      resolvedById: null,
      resolvedAt: null,
      createdAt: now,
      updatedAt: now,
      author: { id: "user-bob", name: "Bob", email: "bob@company.com" },
      resolvedBy: null,
      replies: [],
    });

    const { createDocumentComment } = await import("@/services/comment.service");
    const updated = await createDocumentComment("doc-1", "user-bob", {
      kind: "SUGGESTION",
      quote: "Updated phrasing",
      body: 'Insert "Updated phrasing"',
      suggestionId: "sug_abc",
      insertedText: "Updated phrasing",
    });

    expect(prismaMock.documentComment.update).toHaveBeenCalledTimes(1);
    expect(prismaMock.documentComment.create).not.toHaveBeenCalled();
    expect(updated.insertedText).toBe("Updated phrasing");
  });
});
