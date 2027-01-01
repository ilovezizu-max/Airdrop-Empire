import { NextResponse } from "next/server";
import { db } from "@/db";
import { miningHistory, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getAuthenticatedUser, hasAdminAccess } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request) {
  try {
    const adminUser = await getAuthenticatedUser();
    if (!(await hasAdminAccess(adminUser))) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 403 });
    }

    const body = (await request.json()) as {
      userId?: number;
      pointsDelta?: number;
      isBanned?: boolean;
      isAdmin?: boolean;
      reason?: string;
    };

    if (!body.userId) {
      return NextResponse.json({ ok: false, error: "userId is required" }, { status: 400 });
    }

    const [target] = await db
      .select()
      .from(users)
      .where(eq(users.id, body.userId))
      .limit(1);

    if (!target) {
      return NextResponse.json({ ok: false, error: "User not found" }, { status: 404 });
    }

    const updates: Partial<typeof users.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (typeof body.isBanned === "boolean") updates.isBanned = body.isBanned;
    if (typeof body.isAdmin === "boolean") updates.isAdmin = body.isAdmin;

    if (typeof body.pointsDelta === "number" && body.pointsDelta !== 0) {
      const delta = Math.round(body.pointsDelta);
      updates.points = Math.max(0, target.points + delta);
      if (delta > 0) {
        updates.totalEarned = target.totalEarned + delta;
      }

      await db.insert(miningHistory).values({
        userId: target.id,
        type: "admin_adjust",
        amount: delta,
        description:
          body.reason?.trim() || `Admin balance adjustment (${delta > 0 ? "+" : ""}${delta} PTS)`,
        descriptionFa:
          body.reason?.trim() || `تعدیل امتیاز توسط مدیریت (${delta > 0 ? "+" : ""}${delta} امتیاز)`,
      });
    }

    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, target.id))
      .returning();

    return NextResponse.json({ ok: true, user: updated });
  } catch (err) {
    console.error("PATCH /api/admin/users error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to update user" },
      { status: 500 }
    );
  }
}
