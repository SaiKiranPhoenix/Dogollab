import { prisma } from "@/lib/prisma";

export const userSelect = {
  id: true,
  name: true,
  email: true,
} as const;

export async function checkDatabaseHealth(): Promise<{ userCount: number }> {
  await prisma.$queryRaw`SELECT 1`;
  const userCount = await prisma.user.count();
  return { userCount };
}

export async function listAllUsers() {
  return prisma.user.findMany({
    orderBy: { email: "asc" },
    select: userSelect,
  });
}

export async function findUserById(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: userSelect,
  });
}

export async function findUserByEmail(email: string) {
  return prisma.user.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: userSelect,
  });
}

export async function upsertOAuthUser(input: {
  email: string;
  name?: string | null;
}) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const displayName =
    input.name?.trim() || normalizedEmail.split("@")[0] || "Google User";

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.upsert({
      where: { email: normalizedEmail },
      update: input.name?.trim() ? { name: displayName } : {},
      create: {
        email: normalizedEmail,
        name: displayName,
      },
      select: userSelect,
    });

    const pendingInvites = await tx.documentInvite.findMany({
      where: { email: normalizedEmail },
      select: {
        id: true,
        documentId: true,
        role: true,
        document: { select: { ownerId: true } },
      },
    });

    for (const invite of pendingInvites) {
      if (invite.document.ownerId !== user.id) {
        await tx.documentShare.upsert({
          where: {
            documentId_userId: {
              documentId: invite.documentId,
              userId: user.id,
            },
          },
          update: { role: invite.role },
          create: {
            documentId: invite.documentId,
            userId: user.id,
            role: invite.role,
          },
        });
      }
    }

    if (pendingInvites.length > 0) {
      await tx.documentInvite.deleteMany({
        where: { id: { in: pendingInvites.map((invite) => invite.id) } },
      });
    }

    return user;
  });
}
