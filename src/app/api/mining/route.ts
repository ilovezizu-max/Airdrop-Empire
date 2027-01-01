import { NextResponse } from "next/server";
import { db } from "@/db";
import { miningHistory, users } from "@/db/schema";
import { desc, eq, gt, sql } from "drizzle-orm";
import { ensureSeeded } from "@/lib/seed";
import { getOrCreateSessionUser } from "@/lib/auth";
import { isMaintenanceBlocking } from "@/lib/maintenance";
import {
  computeMiningSnapshot,
  DAILY_REWARDS,
  getMiningDurationMs,
  getSettingsCache,
  refreshSettings,
  serializeUser,
} from "@/lib/game-logic";

export const dynamic = "force-dynamic";

async function buildMiningResponse(userId: number) {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const now = new Date();
  const [historyRows, [{ higherCount }]] = await Promise.all([
    db
      .select()
      .from(miningHistory)
      .where(eq(miningHistory.userId, user.id))
      .orderBy(desc(miningHistory.createdAt))
      .limit(30),
    db
      .select({ higherCount: sql<number>`count(*)::int` })
      .from(users)
      .where(gt(users.totalEarned, user.totalEarned)),
  ]);
  return {
    ok: true,
    user: serializeUser(user, (higherCount ?? 0) + 1, now),
    dailyRewards: DAILY_REWARDS,
    history: historyRows,
  };
}

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    await refreshSettings();
    const user = await getOrCreateSessionUser(request);
    return NextResponse.json(await buildMiningResponse(user.id));
  } catch (err) {
    console.error("GET /api/mining error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load mining state" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    await refreshSettings();
    const user = await getOrCreateSessionUser(request);
    const body = (await request.json()) as { action?: string };
    const now = new Date();
    const snap = computeMiningSnapshot(user, now);

    if (await isMaintenanceBlocking(user)) {
      return NextResponse.json(
        { ok: false, error: "System under maintenance / سیستم در حال به‌روزرسانی است" },
        { status: 503 }
      );
    }

    if (user.isBanned) {
      return NextResponse.json(
        { ok: false, error: "Account is suspended" },
        { status: 403 }
      );
    }

    // 1. START MINING SESSION (server-timed, survives refresh/exit)
    if (body.action === "start") {
      if (!getSettingsCache().miningEnabled) {
        return NextResponse.json(
          { ok: false, error: "Mining is temporarily disabled / استخراج موقتاً غیرفعال است" },
          { status: 403 }
        );
      }
      // A session (running OR finished-but-unclaimed) blocks a new one
      if (snap.activeSession || snap.completedSession) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "ابتدا امتیازات استخراج‌شده خود را برداشت کنید. / First claim your mined points.",
          },
          { status: 400 }
        );
      }
      const sessionId = `ms_${user.id}_${now.getTime()}_${Math.random()
        .toString(36)
        .slice(2, 8)}`;
      const endsAt = new Date(now.getTime() + getMiningDurationMs());
      await db
        .update(users)
        .set({
          miningSessionStartedAt: now,
          miningSessionEndsAt: endsAt,
          miningSessionId: sessionId,
          updatedAt: now,
        })
        .where(eq(users.id, user.id));

      await db.insert(miningHistory).values({
        userId: user.id,
        type: "mining_start",
        amount: 0,
        description: `Started mining session ${sessionId} (reward ${snap.reward} TED)`,
        descriptionFa: `شروع استخراج (پاداش ${snap.reward} توکن)`,
      });

      const payload = await buildMiningResponse(user.id);
      return NextResponse.json({
        ...payload,
        messageEn: "Mining started! Points accumulate in real time.",
        messageFa: "استخراج شروع شد! امتیازها به‌صورت زنده جمع می‌شوند.",
      });
    }

    // 2. CLAIM ACCUMULATED POINTS (anytime during/after session, atomic)
    if (body.action === "claim") {
      const hasSession = Boolean(
        user.miningSessionStartedAt && user.miningSessionEndsAt
      );
      if (!hasSession || snap.claimableReward <= 0) {
        return NextResponse.json(
          { ok: false, error: "No mined points to claim yet / امتیازی برای برداشت نیست" },
          { status: 400 }
        );
      }
      const claimed = snap.claimableReward;
      const sessionId = user.miningSessionId || "unknown";

      // Atomic: credit balance + stop/clear session in ONE statement so the
      // same session can never be paid twice, even on double-click.
      await db
        .update(users)
        .set({
          points: user.points + claimed,
          totalEarned: user.totalEarned + claimed,
          miningBalance: 0,
          miningSessionStartedAt: null,
          miningSessionEndsAt: null,
          miningSessionId: null,
          updatedAt: now,
        })
        .where(eq(users.id, user.id));

      await db.insert(miningHistory).values({
        userId: user.id,
        type: "mining_claim",
        amount: claimed,
        description: `Claimed mining session ${sessionId} (${claimed.toLocaleString()} TED)`,
        descriptionFa: `برداشت امتیاز استخراج (${claimed.toLocaleString()} توکن)`,
      });

      const payload = await buildMiningResponse(user.id);
      return NextResponse.json({
        ...payload,
        claimedAmount: claimed,
        messageEn: `Claimed +${claimed.toLocaleString()} TED! Mining stopped.`,
        messageFa: `+${claimed.toLocaleString()} توکن TED دریافت شد! استخراج متوقف شد.`,
      });
    }

    // 3. DAILY CHECK-IN (consecutive streak, resets if a day is missed)
    if (body.action === "daily") {
      if (!getSettingsCache().dailyEnabled) {
        return NextResponse.json(
          { ok: false, error: "Daily reward is temporarily disabled / پاداش روزانه موقتاً غیرفعال است" },
          { status: 403 }
        );
      }
      if (!snap.canClaimDaily) {
        return NextResponse.json(
          { ok: false, error: "Daily reward already claimed / پاداش امروز قبلاً گرفته شده" },
          { status: 400 }
        );
      }
      const reward = snap.nextDailyReward;
      const newStreak = snap.nextStreakDay;

      await db
        .update(users)
        .set({
          points: user.points + reward,
          totalEarned: user.totalEarned + reward,
          dailyStreak: newStreak,
          lastDailyClaimAt: now,
          updatedAt: now,
        })
        .where(eq(users.id, user.id));

      await db.insert(miningHistory).values({
        userId: user.id,
        type: "daily_reward",
        amount: reward,
        description: `Day ${newStreak} daily login bonus`,
        descriptionFa: `پاداش ورود روزانه روز ${newStreak}`,
      });

      const payload = await buildMiningResponse(user.id);
      return NextResponse.json({
        ...payload,
        dailyReward: reward,
        messageEn: `Day ${newStreak} claimed: +${reward.toLocaleString()} TED!`,
        messageFa: `روز ${newStreak} دریافت شد: +${reward.toLocaleString()} توکن TED!`,
      });
    }

    return NextResponse.json(
      { ok: false, error: "Unknown mining action" },
      { status: 400 }
    );
  } catch (err) {
    console.error("POST /api/mining error:", err);
    return NextResponse.json(
      { ok: false, error: "Mining action failed" },
      { status: 500 }
    );
  }
}
