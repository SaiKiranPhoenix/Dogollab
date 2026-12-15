import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { errorResponse, zodErrorResponse } from "@/lib/http";
import { createDocumentRateLimiter, enforceRateLimit } from "@/lib/rate-limit";
import { createDocumentSchema, paginationQuerySchema } from "@/lib/validation";
import {
  createDocumentForUser,
  listDocumentsForUser,
} from "@/services/document.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const parsedQuery = paginationQuerySchema.safeParse({
      cursor: searchParams.get("cursor") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });
    if (!parsedQuery.success) {
      return zodErrorResponse(parsedQuery.error);
    }

    const { owned, shared, nextCursor } = await listDocumentsForUser(
      user.id,
      parsedQuery.data,
    );
    return NextResponse.json({ activeUser: user, owned, shared, nextCursor });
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

    await enforceRateLimit(createDocumentRateLimiter, user.id);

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
