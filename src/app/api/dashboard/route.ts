import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  botSettings,
  miningHistory,
  missions,
  notifications,
  userMissions,
  userNotifications,
  users,
} from "@/db/schema";
import { count, desc, eq, gt, isNull, or, sql } from "drizzle-orm";
import { ensureSeeded } from "@/lib/seed";
import { getOrCreateSessionUser, hasAdminAccess } from "@/lib/auth";
import { getLevelFromEarned, refreshSettings, serializeUser } from "@/lib/game-logic";
import { getMaintenanceConfig, isMaintenanceBlocking } from "@/lib/maintenance";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    await refreshSettings();
    const user = await getOrCreateSessionUser(request);
    const isAdmin = await hasAdminAccess(user);
    const level = getLevelFromEarned(user.totalEarned).current.level;
    const maintenance = await getMaintenanceConfig();
    const maintenanceBlocking = await isMaintenanceBlocking(user);

    const [{ higherCount }] = await db
      .select({ higherCount: sql<number>`count(*)::int` })
      .from(users)
      .where(gt(users.totalEarned, user.totalEarned));
    const rank = (higherCount ?? 0) + 1;

    const [
      [{ totalUsersCount }],
      allMissions,
      userMissionRows,
      recentHistory,
      topReferrers,
      userSettings,
    ] = await Promise.all([
      db.select({ totalUsersCount: count() }).from(users),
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
        })
        .from(users)
        .where(eq(users.isBanned, false))
        .orderBy(desc(users.referralCount), desc(users.totalEarned))
        .limit(100),
      db.select().from(botSettings),
    ]);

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

    const missionStatusMap = new Map(userMissionRows.map((m) => [m.missionId, m]));
    const settingsMap = Object.fromEntries(userSettings.map((s) => [s.key, s.value]));

    const visibleMissions = allMissions.filter(
      (m) => missionStatusMap.get(m.id)?.status !== "claimed"
    );

    const enrichedMissions = visibleMissions.map((m) => {
      const um = missionStatusMap.get(m.id);
      let computedProgress = um?.progress ?? 0;
      if (m.type === "invite_friends") computedProgress = user.referralCount;
      if (m.type === "special") computedProgress = level;
      if (m.type === "telegram_channel" || m.type === "telegram_group") {
        computedProgress = um?.status === "claimed" ? m.targetCount : 0;
      }

      const status =
        um?.status === "claimed"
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

    return NextResponse.json({
      ok: true,
      user: serializeUser(user, rank),
      isAdmin,
      maintenance,
      maintenanceBlocking,
      stats: {
        totalUsersCount,
        completedMissionsCount: enrichedMissions.filter((m) => m.status === "claimed").length,
        totalMissionsCount: enrichedMissions.length,
      },
      missions: enrichedMissions,
      recentHistory,
      topReferrers,
      notifications: notifRows.map((n) => ({
        ...n,
        isRead: readSet.has(n.id),
      })),
      unreadNotificationsCount: notifRows.filter((n) => !readSet.has(n.id)).length,
      settings: {
        referralRewardPoints: Number(settingsMap.referral_reward_points || 5000),
        channelUrl: settingsMap.channel_url || "https://t.me/Ted_Ecosystem",
        groupUrl: settingsMap.group_url || "https://t.me/Ter_Guo",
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
