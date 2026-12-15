import { NextRequest, NextResponse } from "next/server";
import { getActiveUser } from "@/lib/active-user";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const [users, activeUser] = await Promise.all([
      prisma.user.findMany({
        orderBy: { email: "asc" },
        select: { id: true, name: true, email: true },
      }),
      getActiveUser(request),
    ]);

    return NextResponse.json({
      users,
      activeUser,
    });
  } catch (error) {
    console.error("Failed to load users:", error);
    return NextResponse.json(
      { error: "Failed to load users" },
      { status: 500 },
    );
  }
}
