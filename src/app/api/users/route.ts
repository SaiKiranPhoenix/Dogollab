import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { listAllUsers } from "@/lib/documents";
import { errorResponse } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const users = await listAllUsers();
    return NextResponse.json({ users, activeUser: user });
  } catch (error) {
    return errorResponse(error, "Failed to load users");
  }
}
