import { NextResponse } from "next/server";
import { db } from "@/db";
import { missions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getAuthenticatedUser, hasAdminAccess } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser();
    if (!(await hasAdminAccess(user))) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 403 });
    }

    const { id } = await context.params;
    const missionId = Number(id);
    const body = (await request.json()) as Record<string, unknown>;
    const updates: Record<string, unknown> = {};

    for (const key of ["title", "titleFa", "description", "descriptionFa", "type"] as const) {
      if (typeof body[key] === "string" && (body[key] as string).trim()) {
        updates[key] = (body[key] as string).trim();
      }
    }
    if (typeof body.rewardPoints === "number") updates.rewardPoints = Math.round(body.rewardPoints);
    if (typeof body.targetCount === "number") updates.targetCount = Math.max(1, Math.round(body.targetCount));
    if (typeof body.isActive === "boolean") updates.isActive = body.isActive;
    if (typeof body.actionUrl === "string") updates.actionUrl = body.actionUrl.trim() || null;

    const [updated] = await db
      .update(missions)
      .set(updates)
      .where(eq(missions.id, missionId))
      .returning();

    if (!updated) {
      return NextResponse.json({ ok: false, error: "Mission not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, mission: updated });
  } catch (err) {
    console.error("PATCH /api/admin/missions/[id] error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to update mission" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser();
    if (!(await hasAdminAccess(user))) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 403 });
    }

    const { id } = await context.params;
    const missionId = Number(id);
    const [deleted] = await db
      .delete(missions)
      .where(eq(missions.id, missionId))
      .returning();

    if (!deleted) {
      return NextResponse.json({ ok: false, error: "Mission not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, deletedId: missionId });
  } catch (err) {
    console.error("DELETE /api/admin/missions/[id] error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to delete mission" },
      { status: 500 }
    );
  }
}
