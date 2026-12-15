import { NextResponse } from "next/server";
import { checkDatabaseHealth } from "@/services/user.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { userCount } = await checkDatabaseHealth();
    return NextResponse.json({
      status: "ok",
      db: "connected",
      userCount,
    });
  } catch (error) {
    console.error("Health check failed:", error);
    return NextResponse.json(
      {
        status: "error",
        db: "disconnected",
        error: "Database connection failed",
      },
      { status: 500 },
    );
  }
}
