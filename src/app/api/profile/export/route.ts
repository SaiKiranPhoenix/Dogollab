import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { errorResponse } from "@/lib/http";
import { exportUserOwnedDocuments } from "@/services/user.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const bundle = await exportUserOwnedDocuments(user.id);
    const dateStamp = new Date().toISOString().slice(0, 10);

    return new NextResponse(JSON.stringify(bundle, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="dogollab-export-${dateStamp}.json"`,
      },
    });
  } catch (error) {
    return errorResponse(error, "Failed to export documents");
  }
}
