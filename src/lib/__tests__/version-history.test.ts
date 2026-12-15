import { beforeEach, describe, expect, it, vi } from "vitest";

const getDocumentPermissionsOrThrowMock = vi.fn();

const prismaMock = {
  document: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  documentCrdtUpdate: {
    findMany: vi.fn(),
    deleteMany: vi.fn(),
  },
  documentVersion: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    aggregate: vi.fn(),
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

describe("version.service snapshots and non-destructive restore", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.$transaction.mockImplementation(
      async (callback: (tx: typeof prismaMock) => Promise<unknown>) =>
        callback(prismaMock),
    );
  });

  it("blocks viewers from saving or restoring document versions", async () => {
    getDocumentPermissionsOrThrowMock.mockResolvedValue({
      id: "doc-1",
      ownerId: "user-alice",
      shares: [{ id: "sh-1", userId: "user-viewer", role: "VIEWER" }],
      shareLink: null,
    });

    const { createDocumentVersion, restoreDocumentVersion } = await import(
      "@/services/version.service"
    );

    await expect(
      createDocumentVersion("doc-1", "user-viewer", { label: "v1" }),
    ).rejects.toMatchObject({ status: 403 });

    await expect(
      restoreDocumentVersion("doc-1", "ver-1", "user-viewer"),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("creates an automatic pre-restore checkpoint before restoring an older version", async () => {
    getDocumentPermissionsOrThrowMock.mockResolvedValue({
      id: "doc-1",
      ownerId: "user-alice",
      shares: [],
      shareLink: null,
    });

    prismaMock.documentVersion.findUnique.mockResolvedValue({
      id: "ver-1",
      documentId: "doc-1",
      versionNumber: 1,
      title: "Original Draft",
      content: "<p>Original text</p>",
      yjsState: null,
    });

    prismaMock.document.findUnique.mockResolvedValue({
      id: "doc-1",
      title: "Edited Draft",
      content: "<p>Newer text</p>",
      yjsState: null,
      yjsCompactedSeq: 0,
    });

    prismaMock.documentCrdtUpdate.findMany.mockResolvedValue([]);
    prismaMock.documentVersion.aggregate.mockResolvedValue({
      _max: { versionNumber: 2 },
    });

    const { restoreDocumentVersion } = await import(
      "@/services/version.service"
    );
    const result = await restoreDocumentVersion("doc-1", "ver-1", "user-alice");

    expect(result).toEqual({
      restoredVersionNumber: 1,
      title: "Original Draft",
      content: "<p>Original text</p>",
    });
    expect(prismaMock.documentVersion.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          versionNumber: 3,
          label: "Before restoring v1",
          title: "Edited Draft",
        }),
      }),
    );
    expect(prismaMock.document.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "doc-1" },
        data: expect.objectContaining({
          title: "Original Draft",
          content: "<p>Original text</p>",
        }),
      }),
    );
  });
});
