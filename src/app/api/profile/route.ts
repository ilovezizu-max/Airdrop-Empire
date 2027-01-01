import { NextResponse } from "next/server";
import { db } from "@/db";
import { miningHistory, userMissions, users } from "@/db/schema";
import { desc, eq, gt, sql } from "drizzle-orm";
import { ensureSeeded } from "@/lib/seed";
import { getOrCreateSessionUser, hasAdminAccess } from "@/lib/auth";
import { serializeUser } from "@/lib/game-logic";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    const user = await getOrCreateSessionUser(request);
    const isAdmin = await hasAdminAccess(user);

    const [history, userMissionsList, [{ higherCount }], [{ totalUsers }]] =
      await Promise.all([
        db
          .select()
          .from(miningHistory)
          .where(eq(miningHistory.userId, user.id))
          .orderBy(desc(miningHistory.createdAt))
          .limit(60),
        db.select().from(userMissions).where(eq(userMissions.userId, user.id)),
        db
          .select({ higherCount: sql<number>`count(*)::int` })
          .from(users)
          .where(gt(users.totalEarned, user.totalEarned)),
        db.select({ totalUsers: sql<number>`count(*)::int` }).from(users),
      ]);

    return NextResponse.json({
      ok: true,
      user: serializeUser(user, (higherCount ?? 0) + 1),
      isAdmin,
      summary: {
        totalUsers,
        completedMissionsCount: userMissionsList.filter((m) => m.status === "claimed").length,
        historyCount: history.length,
      },
      history,
    });
  } catch (err) {
    console.error("GET /api/profile error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load profile" },
      { status: 500 }
    );
  }
}
