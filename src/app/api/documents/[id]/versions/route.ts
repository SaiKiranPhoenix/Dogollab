import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { errorResponse, zodErrorResponse } from "@/lib/http";
import { createVersionSchema } from "@/lib/validation";
import {
  createDocumentVersion,
  listDocumentVersions,
} from "@/services/version.service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const versions = await listDocumentVersions(id, user.id);
    return NextResponse.json({ versions });
  } catch (error) {
    return errorResponse(error, "Failed to load version history");
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = createVersionSchema.safeParse(body);
    if (!parsed.success) {
      return zodErrorResponse(parsed.error);
    }

    const version = await createDocumentVersion(id, user.id, parsed.data);
    return NextResponse.json({ version }, { status: 201 });
  } catch (error) {
    return errorResponse(error, "Failed to save version snapshot");
  }
}
