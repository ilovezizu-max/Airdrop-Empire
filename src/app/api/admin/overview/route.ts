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
  users,
} from "@/db/schema";
import { count, desc } from "drizzle-orm";
import { ensureSeeded } from "@/lib/seed";
import { getAuthenticatedUser, hasAdminAccess } from "@/lib/auth";
import {
  getBotInfo,
  getMaskedBotToken,
  getWebhookInfo,
  isBotTokenConfigured,
} from "@/lib/telegram";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    const currentUser = await getAuthenticatedUser();
    const isAdmin = await hasAdminAccess(currentUser);

    if (!isAdmin) {
      return NextResponse.json(
        { ok: false, error: "Admin authentication required" },
        { status: 403 }
      );
    }

    const [
      allUsers,
      allAirdrops,
      allMissions,
      allNotifs,
      recentHistory,
      [{ totalParticipations }],
      [{ totalMissionCompletions }],
      settingsRows,
    ] = await Promise.all([
      db.select().from(users).orderBy(desc(users.totalEarned)).limit(100),
      db.select().from(airdrops).orderBy(desc(airdrops.createdAt)),
      db.select().from(missions).orderBy(desc(missions.createdAt)),
      db.select().from(notifications).orderBy(desc(notifications.createdAt)).limit(30),
      db.select().from(miningHistory).orderBy(desc(miningHistory.createdAt)).limit(150),
      db.select({ totalParticipations: count() }).from(userAirdrops),
      db.select({ totalMissionCompletions: count() }).from(userMissions),
      db.select().from(botSettings),
    ]);

    // Real 7-day activity aggregation from PostgreSQL miningHistory
    const days: { date: string; label: string; pointsAwarded: number; eventsCount: number }[] = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      days.push({
        date: key,
        label: key.slice(5),
        pointsAwarded: 0,
        eventsCount: 0,
      });
    }
    const dayMap = new Map(days.map((d) => [d.date, d]));
    for (const h of recentHistory) {
      const key = new Date(h.createdAt).toISOString().slice(0, 10);
      const bucket = dayMap.get(key);
      if (bucket) {
        bucket.eventsCount += 1;
        if (h.amount > 0) bucket.pointsAwarded += h.amount;
      }
    }

    // Category distribution across all 7 categories
    const categoryCounts: Record<string, number> = {
      free: 0,
      telegram_mining: 0,
      testnet: 0,
      web3: 0,
      confirmed: 0,
      potential: 0,
      claimable: 0,
    };
    for (const a of allAirdrops) {
      categoryCounts[a.category] = (categoryCounts[a.category] ?? 0) + 1;
    }

    // Live Telegram Bot diagnostics
    const [botMe, webhookInfo] = isBotTokenConfigured()
      ? await Promise.all([
          getBotInfo().catch(() => null),
          getWebhookInfo().catch(() => null),
        ])
      : [null, null];

    const settingsMap = Object.fromEntries(settingsRows.map((s) => [s.key, s.value]));

    const realTelegramUsersCount = allUsers.filter(
      (u) => u.authSource === "telegram_webapp" || /^\d{5,}$/.test(u.telegramId)
    ).length;

    const totalPointsCirculating = allUsers.reduce((sum, u) => sum + u.points, 0);
    const totalTokensCirculating = allUsers.reduce((sum, u) => sum + (u.tokens ?? 0), 0);
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const newUsersCount = allUsers.filter((u) => new Date(u.createdAt) > dayAgo).length;
    const activeMiningSessions = allUsers.filter(
      (u) =>
        u.miningSessionEndsAt &&
        new Date(u.miningSessionEndsAt) > now &&
        u.miningSessionStartedAt &&
        new Date(u.miningSessionStartedAt) < now
    ).length;
    const verifiedWallets = allUsers.filter((u) => u.walletVerified).length;

    return NextResponse.json({
      ok: true,
      kpis: {
        totalUsers: allUsers.length,
        realTelegramUsers: realTelegramUsersCount,
        newUsersCount,
        activeMiningSessions,
        verifiedWallets,
        totalTokensCirculating,
        activeAirdrops: allAirdrops.filter((a) => new Date(a.endAt) > now).length,
        totalMissions: allMissions.length,
        totalParticipations,
        totalMissionCompletions,
        totalPointsCirculating,
      },
      botStatus: {
        tokenConfigured: isBotTokenConfigured(),
        maskedToken: getMaskedBotToken(),
        connected: Boolean(botMe?.ok && botMe.result?.username),
        botInfo: botMe?.ok ? botMe.result : null,
        botError: botMe?.ok ? null : botMe?.description ?? "Unable to reach Telegram API",
        webhook: webhookInfo?.ok ? webhookInfo.result : null,
      },
      settings: {
        referralRewardPoints: Number(settingsMap.referral_reward_points || 2500),
        dailyBaseReward: Number(settingsMap.daily_base_reward || 500),
        channelUrl: settingsMap.channel_url || "https://t.me/telegram",
        webappUrl: settingsMap.webapp_url || "",
        miningSessionHours: Number(settingsMap.mining_session_hours || 6),
      },
      charts: {
        dailyActivity: days,
        categoryDistribution: Object.entries(categoryCounts).map(([category, total]) => ({
          category,
          count: total,
        })),
      },
      users: allUsers,
      airdrops: allAirdrops,
      missions: allMissions,
      notifications: allNotifs,
    });
  } catch (err) {
    console.error("GET /api/admin/overview error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load admin overview" },
      { status: 500 }
    );
  }
}
