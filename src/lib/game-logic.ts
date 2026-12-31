import type { UserRow } from "@/db/schema";

export interface MiningLevelMeta {
  level: number;
  nameEn: string;
  nameFa: string;
  minTotalEarned: number;
  baseRateBonus: number;
  baseEnergyBonus: number;
  levelUpPointCost: number;
}

export const MINING_LEVELS: MiningLevelMeta[] = [
  {
    level: 1,
    nameEn: "Initiate Miner",
    nameFa: "استخراج‌گر تازه‌کار",
    minTotalEarned: 0,
    baseRateBonus: 0,
    baseEnergyBonus: 0,
    levelUpPointCost: 0,
  },
  {
    level: 2,
    nameEn: "Amethyst Validator",
    nameFa: "اعتبارسنج آمتیست",
    minTotalEarned: 3000,
    baseRateBonus: 120,
    baseEnergyBonus: 250,
    levelUpPointCost: 1500,
  },
  {
    level: 3,
    nameEn: "Obsidian Node",
    nameFa: "گره ابسیدین",
    minTotalEarned: 12000,
    baseRateBonus: 320,
    baseEnergyBonus: 600,
    levelUpPointCost: 4500,
  },
  {
    level: 4,
    nameEn: "Gold Syndicate",
    nameFa: "سندیکای طلایی",
    minTotalEarned: 35000,
    baseRateBonus: 680,
    baseEnergyBonus: 1100,
    levelUpPointCost: 10000,
  },
  {
    level: 5,
    nameEn: "Imperial Whale",
    nameFa: "نهنگ امپراتوری",
    minTotalEarned: 90000,
    baseRateBonus: 1350,
    baseEnergyBonus: 1800,
    levelUpPointCost: 22000,
  },
  {
    level: 6,
    nameEn: "Sovereign Crown",
    nameFa: "تاج پادشاهی Web3",
    minTotalEarned: 250000,
    baseRateBonus: 2600,
    baseEnergyBonus: 3000,
    levelUpPointCost: 50000,
  },
];

export const REFERRAL_TIERS = [
  {
    tier: 1,
    nameEn: "Bronze Envoy",
    nameFa: "سفیر برنزی",
    minInvites: 1,
    bonusPerInvite: 2500,
    color: "#D97706",
  },
  {
    tier: 2,
    nameEn: "Silver Recruiter",
    nameFa: "جذب‌کننده نقره‌ای",
    minInvites: 5,
    bonusPerInvite: 3500,
    color: "#94A3B8",
  },
  {
    tier: 3,
    nameEn: "Gold Ambassador",
    nameFa: "سفیر طلایی",
    minInvites: 15,
    bonusPerInvite: 5000,
    color: "#F5C451",
  },
  {
    tier: 4,
    nameEn: "Amethyst Consul",
    nameFa: "کنسول آمتیست",
    minInvites: 35,
    bonusPerInvite: 7500,
    color: "#A855F7",
  },
  {
    tier: 5,
    nameEn: "Imperial Legend",
    nameFa: "اسطوره امپراتوری",
    minInvites: 100,
    bonusPerInvite: 12000,
    color: "#22D3EE",
  },
];

export const DAILY_CHECKIN_REWARDS = [500, 750, 1000, 1500, 2200, 3200, 5000];

export const MINING_SESSION_DURATION_MS = 6 * 60 * 60 * 1000; // 6 hours
export const ENERGY_REGEN_PER_MINUTE = 3; // 3 energy/min => 180/hour

export function getLevelMeta(level: number): MiningLevelMeta {
  return (
    MINING_LEVELS.find((l) => l.level === level) ??
    MINING_LEVELS[MINING_LEVELS.length - 1]
  );
}

export function getNextLevelMeta(level: number): MiningLevelMeta | null {
  return MINING_LEVELS.find((l) => l.level === level + 1) ?? null;
}

export function getReferralTier(referralCount: number) {
  let current = REFERRAL_TIERS[0];
  for (const tier of REFERRAL_TIERS) {
    if (referralCount >= tier.minInvites) {
      current = tier;
    }
  }
  const next =
    REFERRAL_TIERS.find((t) => t.minInvites > referralCount) ?? null;
  return { current, next };
}

export function computeUpgradeCost(baseCost: number, currentLevel: number): number {
  return Math.round(baseCost * Math.pow(1.65, currentLevel));
}

export function computeMiningSnapshot(user: UserRow, now = new Date()) {
  // 1. Compute regenerated energy
  const lastEnergy = new Date(user.lastEnergyUpdate).getTime();
  const elapsedMinutes = Math.max(0, (now.getTime() - lastEnergy) / 60000);
  const regenerated = Math.floor(elapsedMinutes * ENERGY_REGEN_PER_MINUTE);
  const currentEnergy = Math.min(user.maxEnergy, user.energy + regenerated);
  const energyFull = currentEnergy >= user.maxEnergy;

  let nextEnergyTickSec = 0;
  if (!energyFull) {
    const partialMs = (elapsedMinutes * ENERGY_REGEN_PER_MINUTE - regenerated) / ENERGY_REGEN_PER_MINUTE;
    nextEnergyTickSec = Math.max(1, Math.ceil(60 * (1 - partialMs)));
  }

  // 2. Compute active mining session & unclaimed balance
  let activeSession = false;
  let sessionMined = 0;
  let sessionRemainingSec = 0;
  let sessionProgressPct = 0;
  let unclaimedTotal = user.miningBalance;

  if (user.miningSessionStartedAt && user.miningSessionEndsAt) {
    const startMs = new Date(user.miningSessionStartedAt).getTime();
    const endMs = new Date(user.miningSessionEndsAt).getTime();
    const effectiveNow = Math.min(now.getTime(), endMs);
    const elapsedHours = Math.max(0, (effectiveNow - startMs) / 3600000);
    sessionMined = Math.floor(elapsedHours * user.miningRatePerHour);
    unclaimedTotal = user.miningBalance + sessionMined;

    if (now.getTime() < endMs) {
      activeSession = true;
      sessionRemainingSec = Math.max(0, Math.floor((endMs - now.getTime()) / 1000));
    }
    const totalDuration = Math.max(1, endMs - startMs);
    sessionProgressPct = Math.min(
      100,
      Math.max(0, ((effectiveNow - startMs) / totalDuration) * 100)
    );
  }

  // 3. Daily check-in availability (24h cooldown)
  let canClaimDaily = true;
  let nextDailySec = 0;
  if (user.lastDailyClaimAt) {
    const diffMs = now.getTime() - new Date(user.lastDailyClaimAt).getTime();
    const cooldownMs = 20 * 60 * 60 * 1000; // 20h window so daily streak feels fair
    if (diffMs < cooldownMs) {
      canClaimDaily = false;
      nextDailySec = Math.ceil((cooldownMs - diffMs) / 1000);
    }
  }
  const nextStreakDay = canClaimDaily ? (user.dailyStreak % 7) + 1 : Math.max(1, ((user.dailyStreak - 1) % 7) + 1);
  const nextDailyReward = DAILY_CHECKIN_REWARDS[(nextStreakDay - 1) % 7];

  // 4. Level progress
  const levelMeta = getLevelMeta(user.miningLevel);
  const nextLevelMeta = getNextLevelMeta(user.miningLevel);
  const levelProgressPct = nextLevelMeta
    ? Math.min(
        100,
        Math.max(
          0,
          ((user.totalEarned - levelMeta.minTotalEarned) /
            Math.max(1, nextLevelMeta.minTotalEarned - levelMeta.minTotalEarned)) *
            100
        )
      )
    : 100;

  const canLevelUp = Boolean(
    nextLevelMeta &&
      user.points >= nextLevelMeta.levelUpPointCost &&
      user.totalEarned >= nextLevelMeta.minTotalEarned
  );

  return {
    currentEnergy,
    energyFull,
    nextEnergyTickSec,
    activeSession,
    sessionMined,
    sessionRemainingSec,
    sessionProgressPct,
    unclaimedTotal,
    canClaimDaily,
    nextDailySec,
    nextStreakDay,
    nextDailyReward,
    levelMeta,
    nextLevelMeta,
    levelProgressPct,
    canLevelUp,
  };
}

export function generateReferralCode(seed?: string): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "AE";
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  if (seed) {
    const tail = seed.replace(/[^a-zA-Z0-9]/g, "").slice(-3).toUpperCase();
    if (tail.length >= 2) {
      return `AE${tail}${out.slice(2, 6)}`;
    }
  }
  return out;
}

export function serializeUser(user: UserRow, rank = 1, now = new Date()) {
  const snap = computeMiningSnapshot(user, now);
  return {
    id: user.id,
    telegramId: user.telegramId,
    username: user.username,
    firstName: user.firstName,
    lastName: user.lastName,
    photoUrl: user.photoUrl,
    languageCode: user.languageCode,
    referralCode: user.referralCode,
    referredByUserId: user.referredByUserId,
    points: user.points,
    totalEarned: user.totalEarned,
    miningBalance: snap.unclaimedTotal,
    storedMiningBalance: user.miningBalance,
    miningRatePerHour: user.miningRatePerHour,
    miningLevel: user.miningLevel,
    levelNameEn: snap.levelMeta.nameEn,
    levelNameFa: snap.levelMeta.nameFa,
    nextLevel: snap.nextLevelMeta,
    levelProgressPct: snap.levelProgressPct,
    canLevelUp: snap.canLevelUp,
    energy: snap.currentEnergy,
    maxEnergy: user.maxEnergy,
    energyFull: snap.energyFull,
    nextEnergyTickSec: snap.nextEnergyTickSec,
    activeSession: snap.activeSession,
    sessionMined: snap.sessionMined,
    sessionRemainingSec: snap.sessionRemainingSec,
    sessionProgressPct: snap.sessionProgressPct,
    miningSessionStartedAt: user.miningSessionStartedAt,
    miningSessionEndsAt: user.miningSessionEndsAt,
    dailyStreak: user.dailyStreak,
    canClaimDaily: snap.canClaimDaily,
    nextDailySec: snap.nextDailySec,
    nextStreakDay: snap.nextStreakDay,
    nextDailyReward: snap.nextDailyReward,
    referralCount: user.referralCount,
    rank,
    isAdmin: user.isAdmin,
    isBanned: user.isBanned,
    authSource: user.authSource,
    createdAt: user.createdAt,
  };
}
