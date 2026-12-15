import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { errorResponse } from "@/lib/http";

export const dynamic = "force-dynamic";

/**
 * Returns only the authenticated active user profile rather than dumping
 * the entire global user directory.
 */
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json({ users: [], activeUser: user });
  } catch (error) {
    return errorResponse(error, "Failed to load user profile");
  }
}
