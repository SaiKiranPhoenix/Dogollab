import { buildActivityFeed } from "@/lib/activity-feed";
import { recordAnalyticsEvent } from "@/lib/analytics";
import { prisma } from "@/lib/prisma";

export async function getUserActivityInbox(userId: string) {
  const now = new Date();

  const [userRecord, comments, replies, shares] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { lastSeenActivityAt: true },
    }),
    prisma.documentComment.findMany({
      where: {
        authorId: { not: userId },
        document: {
          OR: [
            { ownerId: userId },
            {
              shares: {
                some: {
                  userId,
                  OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
                },
              },
            },
          ],
        },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        documentId: true,
        kind: true,
        status: true,
        body: true,
        quote: true,
        createdAt: true,
        document: { select: { title: true } },
        author: { select: { name: true } },
      },
    }),
    prisma.documentCommentReply.findMany({
      where: {
        authorId: { not: userId },
        comment: {
          document: {
            OR: [
              { ownerId: userId },
              {
                shares: {
                  some: {
                    userId,
                    OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
                  },
                },
              },
            ],
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        body: true,
        createdAt: true,
        author: { select: { name: true } },
        comment: {
          select: {
            documentId: true,
            document: { select: { title: true } },
          },
        },
      },
    }),
    prisma.documentShare.findMany({
      where: {
        userId,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        document: { ownerId: { not: userId } },
      },
      orderBy: { createdAt: "desc" },
      take: 15,
      select: {
        id: true,
        documentId: true,
        role: true,
        createdAt: true,
        document: {
          select: {
            title: true,
            owner: { select: { name: true } },
          },
        },
      },
    }),
  ]);

  const feed = buildActivityFeed({
    lastSeenActivityAt: userRecord?.lastSeenActivityAt ?? null,
    comments: comments.map((row) => ({
      id: row.id,
      documentId: row.documentId,
      documentTitle: row.document.title,
      authorName: row.author.name,
      kind: row.kind,
      status: row.status,
      body: row.body,
      quote: row.quote,
      createdAt: row.createdAt,
    })),
    replies: replies.map((row) => ({
      id: row.id,
      documentId: row.comment.documentId,
      documentTitle: row.comment.document.title,
      authorName: row.author.name,
      body: row.body,
      createdAt: row.createdAt,
    })),
    shares: shares.map((row) => ({
      id: row.id,
      documentId: row.documentId,
      documentTitle: row.document.title,
      ownerName: row.document.owner.name,
      role: row.role,
      createdAt: row.createdAt,
    })),
  });

  return {
    ...feed,
    lastSeenActivityAt: userRecord?.lastSeenActivityAt?.toISOString() ?? null,
  };
}

export async function markUserActivitySeen(userId: string) {
  const seenAt = new Date();
  await prisma.user.update({
    where: { id: userId },
    data: { lastSeenActivityAt: seenAt },
    select: { id: true },
  });

  void recordAnalyticsEvent({
    event: "activity_marked_seen",
    feature: "activityInbox",
    userId,
  });

  return { lastSeenActivityAt: seenAt.toISOString() };
}
