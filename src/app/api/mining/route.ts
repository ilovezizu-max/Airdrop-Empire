import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  botSettings,
  miningHistory,
  miningUpgrades,
  userUpgrades,
  users,
} from "@/db/schema";
import { and, desc, eq, gt, sql } from "drizzle-orm";
import { ensureSeeded } from "@/lib/seed";
import { getOrCreateSessionUser } from "@/lib/auth";
import {
  computeMiningSnapshot,
  computeUpgradeCost,
  DAILY_CHECKIN_REWARDS,
  getLevelMeta,
  getNextLevelMeta,
  MINING_SESSION_DURATION_MS,
  serializeUser,
} from "@/lib/game-logic";

export const dynamic = "force-dynamic";

async function buildMiningResponse(userId: number) {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const now = new Date();

  // Persist regenerated energy smoothly if needed
  const snapBefore = computeMiningSnapshot(user, now);
  let effectiveUser = user;
  if (snapBefore.currentEnergy > user.energy) {
    const [saved] = await db
      .update(users)
      .set({
        energy: snapBefore.currentEnergy,
        lastEnergyUpdate: now,
        updatedAt: now,
      })
      .where(eq(users.id, user.id))
      .returning();
    effectiveUser = saved;
  }

  const [allUpgrades, purchasedRows, historyRows, [{ higherCount }]] =
    await Promise.all([
      db.select().from(miningUpgrades).orderBy(miningUpgrades.baseCost),
      db.select().from(userUpgrades).where(eq(userUpgrades.userId, user.id)),
      db
        .select()
        .from(miningHistory)
        .where(eq(miningHistory.userId, user.id))
        .orderBy(desc(miningHistory.createdAt))
        .limit(30),
      db
        .select({ higherCount: sql<number>`count(*)::int` })
        .from(users)
        .where(gt(users.totalEarned, effectiveUser.totalEarned)),
    ]);

  const purchasedMap = new Map(purchasedRows.map((p) => [p.upgradeId, p.level]));

  const upgrades = allUpgrades.map((u) => {
    const currentLevel = purchasedMap.get(u.id) ?? 0;
    const nextCost = computeUpgradeCost(u.baseCost, currentLevel);
    return {
      ...u,
      currentLevel,
      nextCost,
      isMaxed: currentLevel >= u.maxLevel,
      lockedByLevel: effectiveUser.miningLevel < u.levelRequired,
    };
  });

  return {
    ok: true,
    user: serializeUser(effectiveUser, (higherCount ?? 0) + 1, now),
    upgrades,
    dailyRewards: DAILY_CHECKIN_REWARDS,
    history: historyRows,
  };
}

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    const user = await getOrCreateSessionUser(request);
    const payload = await buildMiningResponse(user.id);
    return NextResponse.json(payload);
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
    const user = await getOrCreateSessionUser(request);
    const body = (await request.json()) as {
      action?: string;
      upgradeId?: number;
    };

    const now = new Date();
    const snap = computeMiningSnapshot(user, now);

    if (user.isBanned) {
      return NextResponse.json(
        { ok: false, error: "Account is suspended" },
        { status: 403 }
      );
    }

    // 1. START 6-HOUR MINING SESSION
    if (body.action === "start") {
      if (snap.activeSession) {
        return NextResponse.json(
          { ok: false, error: "Mining reactor is already running / استخراج در حال حاضر فعال است" },
          { status: 400 }
        );
      }
      const energyCost = 100;
      if (snap.currentEnergy < energyCost) {
        return NextResponse.json(
          { ok: false, error: "Not enough energy (100 required) / انرژی کافی نیست (حداقل ۱۰۰)" },
          { status: 400 }
        );
      }

      const settingsRow = await db
        .select()
        .from(botSettings)
        .where(eq(botSettings.key, "mining_session_hours"))
        .limit(1);
      const hours = Math.max(1, Math.min(12, Number(settingsRow[0]?.value || 6)));
      const endsAt = new Date(now.getTime() + hours * 60 * 60 * 1000);
      void MINING_SESSION_DURATION_MS;

      await db
        .update(users)
        .set({
          energy: snap.currentEnergy - energyCost,
          lastEnergyUpdate: now,
          miningSessionStartedAt: now,
          miningSessionEndsAt: endsAt,
          updatedAt: now,
        })
        .where(eq(users.id, user.id));

      await db.insert(miningHistory).values({
        userId: user.id,
        type: "mining_start",
        amount: 0,
        description: `Activated ${hours}h Mining Reactor (${user.miningRatePerHour} PTS/hr)`,
        descriptionFa: `فعال‌سازی چرخه ${hours} ساعته استخراج (${user.miningRatePerHour} امتیاز/ساعت)`,
      });

      const payload = await buildMiningResponse(user.id);
      return NextResponse.json({
        ...payload,
        messageEn: `Mining reactor activated for ${hours} hours!`,
        messageFa: `راکتور استخراج به مدت ${hours} ساعت فعال شد!`,
      });
    }

    // 2. CLAIM MINED POINTS
    if (body.action === "claim") {
      if (snap.unclaimedTotal <= 0) {
        return NextResponse.json(
          { ok: false, error: "No mined points to claim yet / امتیازی برای برداشت وجود ندارد" },
          { status: 400 }
        );
      }

      const claimed = snap.unclaimedTotal;
      const keepRunning = snap.activeSession;

      await db
        .update(users)
        .set({
          points: user.points + claimed,
          totalEarned: user.totalEarned + claimed,
          miningBalance: 0,
          // If session is still active, restart the clock from now so already-claimed yield isn't double-counted!
          miningSessionStartedAt: keepRunning ? now : null,
          miningSessionEndsAt: keepRunning ? user.miningSessionEndsAt : null,
          updatedAt: now,
        })
        .where(eq(users.id, user.id));

      await db.insert(miningHistory).values({
        userId: user.id,
        type: "mining_claim",
        amount: claimed,
        description: `Claimed ${claimed.toLocaleString()} mined Empire points`,
        descriptionFa: `برداشت ${claimed.toLocaleString()} امتیاز استخراج‌شده به موجودی اصلی`,
      });

      const payload = await buildMiningResponse(user.id);
      return NextResponse.json({
        ...payload,
        claimedAmount: claimed,
        messageEn: `Claimed +${claimed.toLocaleString()} PTS!`,
        messageFa: `+${claimed.toLocaleString()} امتیاز با موفقیت به موجودی اضافه شد!`,
      });
    }

    // 3. TURBO TAP PULSE (ACTIVE MINING INSIDE SITE USING ENERGY)
    if (body.action === "tap") {
      const energyCost = 12;
      if (snap.currentEnergy < energyCost) {
        return NextResponse.json(
          {
            ok: false,
            error: "Energy depleted — wait for recharge / انرژی تمام شده است — منتظر شارژ بمانید",
          },
          { status: 400 }
        );
      }

      const tapYield = Math.max(18, Math.round(user.miningRatePerHour / 12));
      const newBalance = user.miningBalance + tapYield;

      await db
        .update(users)
        .set({
          energy: snap.currentEnergy - energyCost,
          lastEnergyUpdate: now,
          miningBalance: newBalance,
          updatedAt: now,
        })
        .where(eq(users.id, user.id));

      // Log periodically or concisely in history
      await db.insert(miningHistory).values({
        userId: user.id,
        type: "mining_claim",
        amount: tapYield,
        description: `Turbo Pulse active mining (+${tapYield} PTS)`,
        descriptionFa: `استخراج سریع توربو (+${tapYield} امتیاز)`,
      });

      const payload = await buildMiningResponse(user.id);
      return NextResponse.json({
        ...payload,
        tapYield,
      });
    }

    // 4. DAILY CHECK-IN REWARD
    if (body.action === "daily") {
      if (!snap.canClaimDaily) {
        return NextResponse.json(
          { ok: false, error: "Daily check-in already claimed today / پاداش ورود امروز قبلاً دریافت شده است" },
          { status: 400 }
        );
      }

      const settingsRow = await db
        .select()
        .from(botSettings)
        .where(eq(botSettings.key, "daily_base_reward"))
        .limit(1);
      const baseBonus = Math.max(0, Number(settingsRow[0]?.value || 0) - 500);
      const reward = snap.nextDailyReward + baseBonus;
      const newStreak = (user.dailyStreak % 7) + 1;

      await db
        .update(users)
        .set({
          points: user.points + reward,
          totalEarned: user.totalEarned + reward,
          dailyStreak: newStreak,
          lastDailyClaimAt: now,
          energy: user.maxEnergy,
          lastEnergyUpdate: now,
          updatedAt: now,
        })
        .where(eq(users.id, user.id));

      await db.insert(miningHistory).values({
        userId: user.id,
        type: "daily_reward",
        amount: reward,
        description: `Day ${newStreak} Daily Login Bonus (+Full Energy Refill)`,
        descriptionFa: `پاداش ورود روزانه روز ${newStreak} (+شارژ کامل انرژی)`,
      });

      const payload = await buildMiningResponse(user.id);
      return NextResponse.json({
        ...payload,
        dailyReward: reward,
        messageEn: `Day ${newStreak} check-in claimed: +${reward.toLocaleString()} PTS & full energy!`,
        messageFa: `پاداش روز ${newStreak} دریافت شد: +${reward.toLocaleString()} امتیاز و شارژ کامل انرژی!`,
      });
    }

    // 5. PURCHASE / UPGRADE MINING ACCELERATOR
    if (body.action === "upgrade") {
      const upgradeId = Number(body.upgradeId);
      const [upgrade] = await db
        .select()
        .from(miningUpgrades)
        .where(eq(miningUpgrades.id, upgradeId))
        .limit(1);

      if (!upgrade) {
        return NextResponse.json(
          { ok: false, error: "Upgrade not found" },
          { status: 404 }
        );
      }

      if (user.miningLevel < upgrade.levelRequired) {
        return NextResponse.json(
          {
            ok: false,
            error: `Requires Mining Level ${upgrade.levelRequired} / نیازمند سطح استخراج ${upgrade.levelRequired}`,
          },
          { status: 400 }
        );
      }

      const [existing] = await db
        .select()
        .from(userUpgrades)
        .where(
          and(
            eq(userUpgrades.userId, user.id),
            eq(userUpgrades.upgradeId, upgrade.id)
          )
        )
        .limit(1);

      const currentLevel = existing?.level ?? 0;
      if (currentLevel >= upgrade.maxLevel) {
        return NextResponse.json(
          { ok: false, error: "Upgrade is already at maximum level" },
          { status: 400 }
        );
      }

      const cost = computeUpgradeCost(upgrade.baseCost, currentLevel);
      if (user.points < cost) {
        return NextResponse.json(
          {
            ok: false,
            error: "Insufficient points balance / موجودی امتیاز شما کافی نیست",
          },
          { status: 400 }
        );
      }

      if (existing) {
        await db
          .update(userUpgrades)
          .set({ level: currentLevel + 1, purchasedAt: now })
          .where(eq(userUpgrades.id, existing.id));
      } else {
        await db.insert(userUpgrades).values({
          userId: user.id,
          upgradeId: upgrade.id,
          level: 1,
        });
      }

      await db
        .update(users)
        .set({
          points: user.points - cost,
          miningRatePerHour: user.miningRatePerHour + upgrade.rateBonus,
          maxEnergy: user.maxEnergy + upgrade.energyBonus,
          energy: Math.min(user.maxEnergy + upgrade.energyBonus, snap.currentEnergy + upgrade.energyBonus),
          lastEnergyUpdate: now,
          updatedAt: now,
        })
        .where(eq(users.id, user.id));

      await db.insert(miningHistory).values({
        userId: user.id,
        type: "upgrade",
        amount: -cost,
        description: `Upgraded ${upgrade.name} to Lv.${currentLevel + 1}`,
        descriptionFa: `ارتقای ${upgrade.nameFa} به سطح ${currentLevel + 1}`,
      });

      const payload = await buildMiningResponse(user.id);
      return NextResponse.json({
        ...payload,
        messageEn: `${upgrade.name} upgraded to Level ${currentLevel + 1}!`,
        messageFa: `${upgrade.nameFa} به سطح ${currentLevel + 1} ارتقا یافت!`,
      });
    }

    // 6. LEVEL UP MINING RANK
    if (body.action === "level_up") {
      const nextMeta = getNextLevelMeta(user.miningLevel);
      if (!nextMeta) {
        return NextResponse.json(
          { ok: false, error: "You have reached the maximum Imperial level!" },
          { status: 400 }
        );
      }

      if (
        user.points < nextMeta.levelUpPointCost ||
        user.totalEarned < nextMeta.minTotalEarned
      ) {
        return NextResponse.json(
          {
            ok: false,
            error: `Need ${nextMeta.levelUpPointCost.toLocaleString()} PTS & ${nextMeta.minTotalEarned.toLocaleString()} total earned to level up`,
          },
          { status: 400 }
        );
      }

      await db
        .update(users)
        .set({
          points: user.points - nextMeta.levelUpPointCost,
          miningLevel: nextMeta.level,
          miningRatePerHour: user.miningRatePerHour + nextMeta.baseRateBonus,
          maxEnergy: user.maxEnergy + nextMeta.baseEnergyBonus,
          energy: user.maxEnergy + nextMeta.baseEnergyBonus,
          lastEnergyUpdate: now,
          updatedAt: now,
        })
        .where(eq(users.id, user.id));

      await db.insert(miningHistory).values({
        userId: user.id,
        type: "upgrade",
        amount: -nextMeta.levelUpPointCost,
        description: `Promoted to Mining Level ${nextMeta.level}: ${nextMeta.nameEn}`,
        descriptionFa: `ارتقای سطح استخراج به سطح ${nextMeta.level}: ${nextMeta.nameFa}`,
      });

      void getLevelMeta;
      const payload = await buildMiningResponse(user.id);
      return NextResponse.json({
        ...payload,
        messageEn: `Promoted to Level ${nextMeta.level} (${nextMeta.nameEn})!`,
        messageFa: `تبریک! به سطح ${nextMeta.level} (${nextMeta.nameFa}) ارتقا یافتید!`,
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
