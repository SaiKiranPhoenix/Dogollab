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
    where: { email },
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

  return prisma.user.upsert({
    where: { email: normalizedEmail },
    update: input.name?.trim() ? { name: displayName } : {},
    create: {
      email: normalizedEmail,
      name: displayName,
    },
    select: userSelect,
  });
}
