import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { errorResponse } from "@/lib/http";
import { restoreDocumentVersion } from "@/services/version.service";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string; versionId: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, versionId } = await context.params;
    const result = await restoreDocumentVersion(id, versionId, user.id);
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error, "Failed to restore document version");
  }
}
