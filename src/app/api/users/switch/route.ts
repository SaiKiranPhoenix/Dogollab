import { NextRequest, NextResponse } from "next/server";
import { ACTIVE_USER_COOKIE } from "@/lib/active-user";
import { prisma } from "@/lib/prisma";
import { switchUserSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = switchUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid user selection" },
        { status: 400 },
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: parsed.data.userId },
      select: { id: true, name: true, email: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const response = NextResponse.json({ activeUser: user });
    response.cookies.set(ACTIVE_USER_COOKIE, user.id, {
      path: "/",
      sameSite: "lax",
      httpOnly: false,
      maxAge: 60 * 60 * 24 * 30,
    });

    return response;
  } catch (error) {
    console.error("Failed to switch user:", error);
    return NextResponse.json(
      { error: "Failed to switch user" },
      { status: 500 },
    );
  }
}
