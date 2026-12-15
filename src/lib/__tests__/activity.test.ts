import { describe, expect, it } from "vitest";
import { buildActivityFeed } from "../activity-feed";

describe("smart catch-up activity feed", () => {
  it("merges comments, suggestions, replies, and shares sorted newest first with accurate unread counts", () => {
    const t1 = new Date("2026-12-10T10:00:00.000Z");
    const t2 = new Date("2026-12-10T12:00:00.000Z");
    const t3 = new Date("2026-12-10T14:00:00.000Z");
    const lastSeen = new Date("2026-12-10T11:00:00.000Z");

    const { items, unreadCount } = buildActivityFeed({
      lastSeenActivityAt: lastSeen,
      comments: [
        {
          id: "c1",
          documentId: "d1",
          documentTitle: "Roadmap",
          authorName: "Bob",
          kind: "SUGGESTION",
          status: "OPEN",
          body: "Tighten Q1 scope",
          quote: "Scope",
          createdAt: t3,
        },
      ],
      replies: [
        {
          id: "r1",
          documentId: "d1",
          documentTitle: "Roadmap",
          authorName: "Charlie",
          body: "Looks sharp",
          createdAt: t1,
        },
      ],
      shares: [
        {
          id: "s1",
          documentId: "d2",
          documentTitle: "Design Brief",
          ownerName: "Alice",
          role: "EDITOR",
          createdAt: t2,
        },
      ],
    });

    expect(items.map((item) => item.kind)).toEqual([
      "suggestion",
      "share",
      "reply",
    ]);
    expect(items.map((item) => item.unread)).toEqual([true, true, false]);
    expect(unreadCount).toBe(2);
  });
});
