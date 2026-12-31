import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  airdrops,
  botSettings,
  miningHistory,
  missions,
  notifications,
  userAirdrops,
  userMissions,
  userNotifications,
  users,
} from "@/db/schema";
import { and, count, desc, eq, gt, isNull, or, sql } from "drizzle-orm";
import { ensureSeeded } from "@/lib/seed";
import { getOrCreateSessionUser, hasAdminAccess } from "@/lib/auth";
import { serializeUser } from "@/lib/game-logic";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    const user = await getOrCreateSessionUser(request);
    const isAdmin = await hasAdminAccess(user);

    const [{ higherCount }] = await db
      .select({ higherCount: sql<number>`count(*)::int` })
      .from(users)
      .where(gt(users.totalEarned, user.totalEarned));
    const rank = (higherCount ?? 0) + 1;

    const [
      [{ activeAirdropsCount }],
      [{ confirmedAirdropsCount }],
      [{ totalUsersCount }],
      allAirdrops,
      joinedRows,
      allMissions,
      userMissionRows,
      recentHistory,
      topReferrers,
      userSettings,
    ] = await Promise.all([
      db
        .select({ activeAirdropsCount: count() })
        .from(airdrops)
        .where(gt(airdrops.endAt, new Date())),
      db
        .select({ confirmedAirdropsCount: count() })
        .from(airdrops)
        .where(
          or(
            eq(airdrops.status, "confirmed"),
            eq(airdrops.status, "claim_open"),
            eq(airdrops.category, "confirmed")
          )
        ),
      db.select({ totalUsersCount: count() }).from(users),
      db
        .select()
        .from(airdrops)
        .orderBy(desc(airdrops.featured), desc(airdrops.createdAt))
        .limit(6),
      db.select().from(userAirdrops).where(eq(userAirdrops.userId, user.id)),
      db
        .select()
        .from(missions)
        .where(eq(missions.isActive, true))
        .orderBy(missions.id),
      db.select().from(userMissions).where(eq(userMissions.userId, user.id)),
      db
        .select()
        .from(miningHistory)
        .where(eq(miningHistory.userId, user.id))
        .orderBy(desc(miningHistory.createdAt))
        .limit(10),
      db
        .select({
          id: users.id,
          firstName: users.firstName,
          username: users.username,
          photoUrl: users.photoUrl,
          referralCount: users.referralCount,
          totalEarned: users.totalEarned,
          miningLevel: users.miningLevel,
        })
        .from(users)
        .where(eq(users.isBanned, false))
        .orderBy(desc(users.referralCount), desc(users.totalEarned))
        .limit(6),
      db.select().from(botSettings),
    ]);

    // Broadcast + user-targeted notifications
    const notifRows = await db
      .select()
      .from(notifications)
      .where(
        or(
          isNull(notifications.targetUserId),
          eq(notifications.targetUserId, user.id)
        )
      )
      .orderBy(desc(notifications.createdAt))
      .limit(15);

    const readRows = await db
      .select()
      .from(userNotifications)
      .where(eq(userNotifications.userId, user.id));
    const readSet = new Set(readRows.filter((r) => r.isRead).map((r) => r.notificationId));

    const joinedMap = new Map(joinedRows.map((j) => [j.airdropId, j]));
    const missionStatusMap = new Map(userMissionRows.map((m) => [m.missionId, m]));
    const settingsMap = Object.fromEntries(userSettings.map((s) => [s.key, s.value]));

    const enrichedAirdrops = allAirdrops.map((a) => {
      const joined = joinedMap.get(a.id);
      return {
        ...a,
        userJoined: Boolean(joined),
        userStatus: joined?.status ?? null,
      };
    });

    const enrichedMissions = allMissions.map((m) => {
      const um = missionStatusMap.get(m.id);
      let computedProgress = um?.progress ?? 0;
      if (m.type === "invite_friends") computedProgress = user.referralCount;
      if (m.type === "special" && m.title.toLowerCase().includes("level")) {
        computedProgress = user.miningLevel;
      }
      if (m.type === "special" && m.title.toLowerCase().includes("airdrop")) {
        computedProgress = joinedRows.length;
      }
      if (m.type === "visit_project") {
        computedProgress = Math.max(computedProgress, joinedRows.length);
      }
      if (m.type === "daily" && m.title.toLowerCase().includes("check-in")) {
        computedProgress = user.dailyStreak > 0 ? 1 : 0;
      }
      if (m.type === "daily" && m.title.toLowerCase().includes("reactor")) {
        computedProgress = user.miningSessionStartedAt ? 1 : 0;
      }

      const status = um?.status === "claimed"
        ? "claimed"
        : computedProgress >= m.targetCount || um?.status === "completed"
          ? "completed"
          : um?.status === "started"
            ? "started"
            : "available";

      return {
        ...m,
        progress: Math.min(m.targetCount, computedProgress),
        status,
      };
    });

    // Keep unused variable warning clean
    void and;

    return NextResponse.json({
      ok: true,
      user: serializeUser(user, rank),
      isAdmin,
      stats: {
        activeAirdropsCount,
        confirmedAirdropsCount,
        totalUsersCount,
        completedMissionsCount: enrichedMissions.filter((m) => m.status === "claimed").length,
        totalMissionsCount: enrichedMissions.length,
        joinedAirdropsCount: joinedRows.length,
      },
      featuredAirdrops: enrichedAirdrops,
      missions: enrichedMissions,
      recentHistory,
      topReferrers,
      notifications: notifRows.map((n) => ({
        ...n,
        isRead: readSet.has(n.id),
      })),
      unreadNotificationsCount: notifRows.filter((n) => !readSet.has(n.id)).length,
      settings: {
        referralRewardPoints: Number(settingsMap.referral_reward_points || 2500),
        dailyBaseReward: Number(settingsMap.daily_base_reward || 500),
        channelUrl: settingsMap.channel_url || "https://t.me/telegram",
      },
    });
  } catch (err) {
    console.error("GET /api/dashboard error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to fetch dashboard data" },
      { status: 500 }
    );
  }
}
