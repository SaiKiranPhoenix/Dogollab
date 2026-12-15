import { beforeEach, describe, expect, it, vi } from "vitest";
import * as Y from "yjs";
import { getCollaboratorColor } from "../colors";
import { realtimeBroker } from "../realtime-broker";

const getDocumentPermissionsOrThrowMock = vi.fn();

const prismaMock = {
  document: {
    updateMany: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  documentCrdtUpdate: {
    findMany: vi.fn(),
    create: vi.fn(),
  },
};

vi.mock("@/lib/prisma", () => ({
  prisma: prismaMock,
}));

vi.mock("@/services/document.service", () => ({
  getDocumentPermissionsOrThrow: getDocumentPermissionsOrThrowMock,
}));

describe("CRDT realtime convergence, CAS seeding, and room broker", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("merges concurrent offline/online edits from two collaborators without conflict", async () => {
    const { base64ToUint8Array, uint8ArrayToBase64 } = await import(
      "@/services/realtime.service"
    );

    const docA = new Y.Doc();
    const docB = new Y.Doc();

    const fragA = docA.getXmlFragment("default");
    const initialPara = new Y.XmlElement("paragraph");
    initialPara.insert(0, [new Y.XmlText("Start: ")]);
    fragA.insert(0, [initialPara]);

    const initB64 = uint8ArrayToBase64(Y.encodeStateAsUpdate(docA));
    Y.applyUpdate(docB, base64ToUint8Array(initB64));

    const updatesFromA: string[] = [];
    const updatesFromB: string[] = [];
    docA.on("update", (u) => updatesFromA.push(uint8ArrayToBase64(u)));
    docB.on("update", (u) => updatesFromB.push(uint8ArrayToBase64(u)));

    const paraA = fragA.get(0) as Y.XmlElement;
    (paraA.get(0) as Y.XmlText).insert(7, "Alice wrote this. ");

    const fragB = docB.getXmlFragment("default");
    const paraB = fragB.get(0) as Y.XmlElement;
    (paraB.get(0) as Y.XmlText).insert(7, "Bob edited on mobile. ");

    for (const u of updatesFromB) {
      Y.applyUpdate(docA, base64ToUint8Array(u));
    }
    for (const u of updatesFromA) {
      Y.applyUpdate(docB, base64ToUint8Array(u));
    }

    expect(docA.getXmlFragment("default").toString()).toBe(
      docB.getXmlFragment("default").toString(),
    );
    const mergedText = docA.getXmlFragment("default").toString();
    expect(mergedText).toContain("Alice wrote this.");
    expect(mergedText).toContain("Bob edited on mobile.");
  });

  it("resolves atomic seed races without duplicating document content", async () => {
    const { seedDocumentCrdtIfEmpty, uint8ArrayToBase64 } = await import(
      "@/services/realtime.service"
    );

    const seedDoc = new Y.Doc();
    seedDoc.getXmlFragment("default").insert(0, [new Y.XmlElement("paragraph")]);
    const seedB64 = uint8ArrayToBase64(Y.encodeStateAsUpdate(seedDoc));

    getDocumentPermissionsOrThrowMock.mockResolvedValue({
      id: "doc-1",
      ownerId: "user-alice",
      shares: [],
      shareLink: null,
    });
    prismaMock.document.updateMany.mockResolvedValue({ count: 0 });
    prismaMock.document.findUnique.mockResolvedValue({
      id: "doc-1",
      title: "Shared Notes",
      content: "<p></p>",
      version: 1,
      ownerId: "user-alice",
      yjsState: Y.encodeStateAsUpdate(seedDoc),
      yjsCompactedSeq: 0,
      shares: [],
      shareLink: null,
    });
    prismaMock.documentCrdtUpdate.findMany.mockResolvedValue([]);

    const result = await seedDocumentCrdtIfEmpty(
      "doc-1",
      "user-alice",
      123,
      seedB64,
    );

    expect(result.won).toBe(false);
    expect(result.stateBase64).toBe(seedB64);
  });

  it("isolates broadcasts by room and tracks active awareness lifecycle", () => {
    const receivedDoc1: string[] = [];
    const receivedDoc2: string[] = [];

    const unsub1 = realtimeBroker.subscribe("doc-room-1", (ev) => {
      receivedDoc1.push(ev.type);
    });
    const unsub2 = realtimeBroker.subscribe("doc-room-2", (ev) => {
      receivedDoc2.push(ev.type);
    });

    realtimeBroker.setAwareness("doc-room-1", 1001, "user-alice", "AQID");
    expect(realtimeBroker.getActiveAwareness("doc-room-1")).toHaveLength(1);
    expect(realtimeBroker.getActiveAwareness("doc-room-2")).toHaveLength(0);
    expect(receivedDoc1).toContain("awareness");
    expect(receivedDoc2).toHaveLength(0);

    realtimeBroker.removeAwareness("doc-room-1", 1001);
    expect(realtimeBroker.getActiveAwareness("doc-room-1")).toHaveLength(0);
    expect(receivedDoc1).toContain("presence-leave");

    unsub1();
    unsub2();
  });

  it("returns deterministic accessible colors for collaborators", () => {
    expect(getCollaboratorColor("user-alice")).toBe(
      getCollaboratorColor("user-alice"),
    );
    expect(getCollaboratorColor("user-alice")).toMatch(/^#[0-9a-f]{6}$/);
  });
});
