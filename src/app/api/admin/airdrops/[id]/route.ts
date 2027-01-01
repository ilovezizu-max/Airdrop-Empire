import { NextResponse } from "next/server";
import { db } from "@/db";
import { airdrops } from "@/db/schema";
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
    const airdropId = Number(id);
    if (!airdropId || Number.isNaN(airdropId)) {
      return NextResponse.json({ ok: false, error: "Invalid ID" }, { status: 400 });
    }

    const body = (await request.json()) as Record<string, unknown>;
    const updates: Record<string, unknown> = { updatedAt: new Date() };

    const stringFields = [
      "name",
      "nameFa",
      "description",
      "descriptionFa",
      "category",
      "status",
      "estimatedReward",
      "requirements",
      "requirementsFa",
      "officialUrl",
      "logoColor",
      "logoAccent",
      "logoSymbol",
    ] as const;

    for (const key of stringFields) {
      if (typeof body[key] === "string" && (body[key] as string).trim() !== "") {
        updates[key] = (body[key] as string).trim();
      }
    }
    if (typeof body.rewardPoints === "number" && body.rewardPoints >= 0) {
      updates.rewardPoints = Math.round(body.rewardPoints);
    }
    if (typeof body.featured === "boolean") {
      updates.featured = body.featured;
    }
    if (typeof body.endAt === "string" && body.endAt) {
      updates.endAt = new Date(body.endAt);
    }

    const [updated] = await db
      .update(airdrops)
      .set(updates)
      .where(eq(airdrops.id, airdropId))
      .returning();

    if (!updated) {
      return NextResponse.json({ ok: false, error: "Airdrop not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, airdrop: updated });
  } catch (err) {
    console.error("PATCH /api/admin/airdrops/[id] error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to update airdrop" },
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
    const airdropId = Number(id);
    if (!airdropId || Number.isNaN(airdropId)) {
      return NextResponse.json({ ok: false, error: "Invalid ID" }, { status: 400 });
    }

    const [deleted] = await db
      .delete(airdrops)
      .where(eq(airdrops.id, airdropId))
      .returning();

    if (!deleted) {
      return NextResponse.json({ ok: false, error: "Airdrop not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, deletedId: airdropId });
  } catch (err) {
    console.error("DELETE /api/admin/airdrops/[id] error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to delete airdrop" },
      { status: 500 }
    );
  }
}
