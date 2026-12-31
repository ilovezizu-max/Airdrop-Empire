import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  miningHistory,
  userAirdrops,
  userMissions,
  users,
} from "@/db/schema";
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

    const [history, joinedAirdrops, userMissionsList, [{ higherCount }], [{ totalUsers }]] =
      await Promise.all([
        db
          .select()
          .from(miningHistory)
          .where(eq(miningHistory.userId, user.id))
          .orderBy(desc(miningHistory.createdAt))
          .limit(60),
        db.select().from(userAirdrops).where(eq(userAirdrops.userId, user.id)),
        db.select().from(userMissions).where(eq(userMissions.userId, user.id)),
        db
          .select({ higherCount: sql<number>`count(*)::int` })
          .from(users)
          .where(gt(users.totalEarned, user.totalEarned)),
        db.select({ totalUsers: sql<number>`count(*)::int` }).from(users),
      ]);

    // Aggregate real activity breakdown by type for profile visualization
    const breakdownMap: Record<string, number> = {
      mining_claim: 0,
      daily_reward: 0,
      airdrop: 0,
      mission: 0,
      referral: 0,
      signup: 0,
    };

    for (const h of history) {
      if (h.amount > 0) {
        breakdownMap[h.type] = (breakdownMap[h.type] ?? 0) + h.amount;
      }
    }

    return NextResponse.json({
      ok: true,
      user: serializeUser(user, (higherCount ?? 0) + 1),
      isAdmin,
      summary: {
        totalUsers,
        joinedAirdropsCount: joinedAirdrops.length,
        completedMissionsCount: userMissionsList.filter((m) => m.status === "claimed").length,
        historyCount: history.length,
      },
      breakdown: Object.entries(breakdownMap).map(([type, points]) => ({
        type,
        points,
      })),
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
