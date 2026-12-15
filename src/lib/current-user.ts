import { auth } from "@/auth";
import { findUserByEmail, findUserById } from "@/services/user.service";
import { AppError } from "./http";

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  image?: string | null;
}

/**
 * Resolves the authenticated user strictly from the Auth.js session.
 * Returns null if there is no active authenticated session.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await auth().catch(() => null);
  if (!session?.user) {
    return null;
  }

  const dbUser = session.user.id
    ? await findUserById(session.user.id)
    : session.user.email
      ? await findUserByEmail(session.user.email.toLowerCase())
      : null;

  if (!dbUser) {
    return null;
  }

  return {
    ...dbUser,
    image: session.user.image ?? null,
  };
}

/**
 * Resolves the authenticated user or throws a 401 AppError.
 */
export async function requireCurrentUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AppError("Unauthorized", 401);
  }
  return user;
}
