import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { prisma } from "./prisma";

export const ACTIVE_USER_COOKIE = "x-user-id";
export const DEFAULT_USER_EMAIL = "alice@ajaia.dev";

export interface ActiveUser {
  id: string;
  name: string;
  email: string;
}

/**
 * Resolves the currently active demo user from the `x-user-id` header or cookie,
 * falling back to Alice (`alice@ajaia.dev`) or the first available user.
 */
export async function getActiveUser(
  request?: NextRequest | Request,
): Promise<ActiveUser | null> {
  const headerUserId = request?.headers.get(ACTIVE_USER_COOKIE)?.trim();
  const cookieStore = await cookies();
  const cookieUserId = cookieStore.get(ACTIVE_USER_COOKIE)?.value?.trim();

  const candidateId = headerUserId || cookieUserId;

  if (candidateId) {
    const matched = await prisma.user.findUnique({
      where: { id: candidateId },
      select: { id: true, name: true, email: true },
    });
    if (matched) {
      return matched;
    }
  }

  const defaultAlice = await prisma.user.findUnique({
    where: { email: DEFAULT_USER_EMAIL },
    select: { id: true, name: true, email: true },
  });
  if (defaultAlice) {
    return defaultAlice;
  }

  return prisma.user.findFirst({
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, email: true },
  });
}
