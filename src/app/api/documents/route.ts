import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import {
  createDocumentForUser,
  listDocumentsForUser,
} from "@/lib/documents";
import { errorResponse, zodErrorResponse } from "@/lib/http";
import { createDocumentSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { owned, shared } = await listDocumentsForUser(user.id);
    return NextResponse.json({ activeUser: user, owned, shared });
  } catch (error) {
    return errorResponse(error, "Failed to fetch documents");
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = createDocumentSchema.safeParse(body);
    if (!parsed.success) {
      return zodErrorResponse(parsed.error);
    }

    const document = await createDocumentForUser(user.id, parsed.data);
    return NextResponse.json({ document }, { status: 201 });
  } catch (error) {
    return errorResponse(error, "Failed to create document");
  }
}
