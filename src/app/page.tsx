import { DashboardClient } from "@/components/DashboardClient";
import { getActiveUser } from "@/lib/active-user";
import { prisma } from "@/lib/prisma";
import type { DocumentRecord, SharedDocumentRecord } from "@/types/dogollab";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [users, activeUser] = await Promise.all([
    prisma.user.findMany({
      orderBy: { email: "asc" },
      select: { id: true, name: true, email: true },
    }),
    getActiveUser(),
  ]);

  let owned: DocumentRecord[] = [];
  let shared: SharedDocumentRecord[] = [];

  if (activeUser) {
    const [ownedRows, sharedRows] = await Promise.all([
      prisma.document.findMany({
        where: { ownerId: activeUser.id },
        orderBy: { updatedAt: "desc" },
        include: {
          owner: { select: { id: true, name: true, email: true } },
          shares: {
            include: {
              user: { select: { id: true, name: true, email: true } },
            },
          },
        },
      }),
      prisma.document.findMany({
        where: {
          shares: {
            some: { userId: activeUser.id },
          },
        },
        orderBy: { updatedAt: "desc" },
        include: {
          owner: { select: { id: true, name: true, email: true } },
          shares: {
            where: { userId: activeUser.id },
            include: {
              user: { select: { id: true, name: true, email: true } },
            },
          },
        },
      }),
    ]);

    owned = ownedRows.map((doc) => ({
      ...doc,
      createdAt: doc.createdAt.toISOString(),
      updatedAt: doc.updatedAt.toISOString(),
      shares: doc.shares.map((share) => ({
        ...share,
        createdAt: share.createdAt.toISOString(),
      })),
    }));

    shared = sharedRows.map((doc) => ({
      ...doc,
      createdAt: doc.createdAt.toISOString(),
      updatedAt: doc.updatedAt.toISOString(),
      shares: doc.shares.map((share) => ({
        ...share,
        createdAt: share.createdAt.toISOString(),
      })),
      role: doc.shares[0]?.role ?? "VIEWER",
    }));
  }

  return (
    <DashboardClient
      initialUsers={users}
      initialActiveUser={activeUser}
      initialOwned={owned}
      initialShared={shared}
    />
  );
}
