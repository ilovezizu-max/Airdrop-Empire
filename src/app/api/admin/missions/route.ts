import { NextResponse } from "next/server";
import { db } from "@/db";
import { missions } from "@/db/schema";
import { getAuthenticatedUser, hasAdminAccess } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUser();
    if (!(await hasAdminAccess(user))) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 403 });
    }

    const body = (await request.json()) as {
      title?: string;
      titleFa?: string;
      description?: string;
      descriptionFa?: string;
      type?: string;
      rewardPoints?: number;
      targetCount?: number;
      actionUrl?: string | null;
    };

    if (!body.title || !body.titleFa) {
      return NextResponse.json(
        { ok: false, error: "Mission title (EN & FA) is required" },
        { status: 400 }
      );
    }

    const [created] = await db
      .insert(missions)
      .values({
        title: body.title.trim(),
        titleFa: body.titleFa.trim(),
        description: body.description?.trim() || body.title.trim(),
        descriptionFa: body.descriptionFa?.trim() || body.titleFa.trim(),
        type: body.type || "daily",
        rewardPoints: Math.max(50, Number(body.rewardPoints || 500)),
        targetCount: Math.max(1, Number(body.targetCount || 1)),
        actionUrl: body.actionUrl?.trim() || null,
        isActive: true,
      })
      .returning();

    return NextResponse.json({ ok: true, mission: created });
  } catch (err) {
    console.error("POST /api/admin/missions error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to create mission" },
      { status: 500 }
    );
  }
}
