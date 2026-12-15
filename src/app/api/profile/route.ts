import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { errorResponse, zodErrorResponse } from "@/lib/http";
import { updateProfileSchema } from "@/lib/validation";
import {
  getUserProfileOverview,
  updateUserProfile,
} from "@/services/user.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const overview = await getUserProfileOverview(user.id);
    return NextResponse.json({
      ...overview,
      user: {
        ...overview.user,
        image: user.image ?? null,
      },
    });
  } catch (error) {
    return errorResponse(error, "Failed to load profile");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return zodErrorResponse(parsed.error);
    }

    const updated = await updateUserProfile(user.id, parsed.data);
    return NextResponse.json({ user: updated });
  } catch (error) {
    return errorResponse(error, "Failed to update profile");
  }
}
