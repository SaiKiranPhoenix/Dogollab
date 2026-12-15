import { NextRequest, NextResponse } from "next/server";
import { getActiveUser } from "@/lib/active-user";
import { prisma } from "@/lib/prisma";
import { createDocumentSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const activeUser = await getActiveUser(request);
    if (!activeUser) {
      return NextResponse.json(
        { error: "No active user available. Run database seed first." },
        { status: 401 },
      );
    }

    const [owned, sharedDocs] = await Promise.all([
      prisma.document.findMany({
        where: { ownerId: activeUser.id },
        orderBy: { updatedAt: "desc" },
        include: {
          owner: { select: { id: true, name: true, email: true } },
          shares: {
            include: {
              user: { select: { id: true, name: true, email: true } },
            },
          },
        },
      }),
      prisma.document.findMany({
        where: {
          shares: {
            some: { userId: activeUser.id },
          },
        },
        orderBy: { updatedAt: "desc" },
        include: {
          owner: { select: { id: true, name: true, email: true } },
          shares: {
            where: { userId: activeUser.id },
            select: { id: true, role: true, userId: true },
          },
        },
      }),
    ]);

    const shared = sharedDocs.map((doc) => ({
      ...doc,
      role: doc.shares[0]?.role ?? "VIEWER",
    }));

    return NextResponse.json({
      activeUser,
      owned,
      shared,
    });
  } catch (error) {
    console.error("Failed to fetch documents:", error);
    return NextResponse.json(
      { error: "Failed to fetch documents" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const activeUser = await getActiveUser(request);
    if (!activeUser) {
      return NextResponse.json(
        { error: "No active user available" },
        { status: 401 },
      );
    }

    const body = await request.json().catch(() => ({}));
    const parsed = createDocumentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid document payload" },
        { status: 400 },
      );
    }

    const document = await prisma.document.create({
      data: {
        title: parsed.data.title ?? "Untitled Document",
        content: parsed.data.content ?? "<p></p>",
        ownerId: activeUser.id,
      },
      include: {
        owner: { select: { id: true, name: true, email: true } },
        shares: {
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });

    return NextResponse.json({ document }, { status: 201 });
  } catch (error) {
    console.error("Failed to create document:", error);
    return NextResponse.json(
      { error: "Failed to create document" },
      { status: 500 },
    );
  }
}
