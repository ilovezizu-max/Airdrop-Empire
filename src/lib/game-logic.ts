import { db } from "@/db";
import { botSettings } from "@/db/schema";
import type { UserRow } from "@/db/schema";

// ─── Owner-controlled platform settings (DB-driven, cached) ─────────────────
const DEFAULT_MINING_REWARDS = [
  1000, 2500, 5000, 7500, 12500, 17600, 26000, 59000, 74000, 100000,
];
const DEFAULT_DAILY_REWARDS = [100, 300, 600, 1500, 3000, 4000, 10000];

// Shared on globalThis so every module instance (route bundles) sees the
// same cache even if the bundler duplicates this module.
export interface PlatformSettings {
  miningEnabled: boolean;
  miningDurationHours: number;
  miningRewards: number[];
  dailyEnabled: boolean;
  dailyRewards: number[];
  paymentAmountTon: number;
  paymentAddress: string;
  paymentEnabled: boolean;
  leagueNames: string[];
  leagueMinPoints: number[];
}

const DEFAULT_SETTINGS: PlatformSettings = {
  miningEnabled: true,
  miningDurationHours: 12,
  miningRewards: [...DEFAULT_MINING_REWARDS],
  dailyEnabled: true,
  dailyRewards: [...DEFAULT_DAILY_REWARDS],
  paymentAmountTon: 0.35,
  paymentAddress: "UQCmcDKfmjaN5shbs2S_1VGkhS2e-GLcp7qSbkjG_u4WQDxN",
  paymentEnabled: true,
  leagueNames: ["Bronze", "Silver", "Gold", "Platinum", "Diamond", "Master", "Elite", "Champion", "Legend", "MAX"],
  leagueMinPoints: [0, 10000, 50000, 150000, 350000, 700000, 1200000, 2000000, 3500000, 6000000],
};

const globalForSettings = globalThis as typeof globalThis & {
  __tedSettingsCache?: PlatformSettings;
};

function getCache(): PlatformSettings {
  if (!globalForSettings.__tedSettingsCache) {
    globalForSettings.__tedSettingsCache = { ...DEFAULT_SETTINGS };
  }
  return globalForSettings.__tedSettingsCache;
}

export async function refreshSettings(): Promise<void> {
  const rows = await db.select().from(botSettings);
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const parseArray = (raw: string | undefined, fallback: number[]) => {
    if (!raw) return fallback;
    try {
      const arr = JSON.parse(raw) as number[];
      return Array.isArray(arr) && arr.length > 0 ? arr : fallback;
    } catch {
      return fallback;
    }
  };
  const parseStrArray = (raw: string | undefined, fallback: string[]) => {
    if (!raw) return fallback;
    try {
      const arr = JSON.parse(raw) as string[];
      return Array.isArray(arr) && arr.length > 0 ? arr : fallback;
    } catch {
      return fallback;
    }
  };
  const cache = getCache();
  cache.miningEnabled = (map.mining_enabled || "on") === "on";
  cache.miningDurationHours = Math.max(1, Math.min(24, Number(map.mining_session_hours) || 12));
  cache.miningRewards = parseArray(map.mining_rewards, DEFAULT_MINING_REWARDS);
  cache.dailyEnabled = (map.daily_enabled || "on") === "on";
  cache.dailyRewards = parseArray(map.daily_rewards, DEFAULT_DAILY_REWARDS);
  cache.paymentAmountTon = Number(map.payment_amount_ton) || 0.35;
  cache.paymentAddress = map.payment_address || DEFAULT_SETTINGS.paymentAddress;
  cache.paymentEnabled = (map.payment_enabled || "on") === "on";
  cache.leagueNames = parseStrArray(map.league_names, DEFAULT_SETTINGS.leagueNames);
  cache.leagueMinPoints = parseArray(map.league_min_points, DEFAULT_SETTINGS.leagueMinPoints);
}

export function getSettingsCache(): PlatformSettings {
  return getCache();
}

// ─── TED Token Economy ──────────────────────────────────────────────────────
export const WELCOME_BONUS = 1000;
export const REFERRAL_PER_INVITE = 5000;
export const JOIN_CHANNEL_REWARD = 1000;
export const JOIN_GROUP_REWARD = 1000;
export const CHANNEL_URL = "https://t.me/Ted_Ecosystem";
export const GROUP_URL = "https://t.me/Ter_Guo";
export const CHANNEL_USERNAME = "Ted_Ecosystem";
export const GROUP_USERNAME = "Ter_Guo";

// TON wallet verification
export const TON_DEPOSIT_ADDRESS =
  "UQCmcDKfmjaN5shbs2S_1VGkhS2e-GLcp7qSbkjG_u4WQDxN";
export const TON_VERIFY_AMOUNT_TON = 0.35;
export const TON_VERIFY_AMOUNT_NANO = 350000000; // 0.35 TON in nanotons

// Swap rate: 1000 points = 10 tokens  =>  tokens = points / 100
export const SWAP_POINTS_PER_TOKEN = 100;

// Withdraw limits
export const WITHDRAW_MIN = 1000;
export const WITHDRAW_MAX = 10000;

export const DAILY_REWARDS = [100, 300, 600, 1500, 3000, 4000, 10000];
export const MINING_SESSION_MS = 12 * 60 * 60 * 1000; // 12 hours
const DAILY_COOLDOWN_MS = 20 * 60 * 60 * 1000;
const STREAK_RESET_MS = 48 * 60 * 60 * 1000;

export const REFERRAL_MILESTONES = [
  { invites: 10, reward: 6000 },
  { invites: 50, reward: 250000 },
  { invites: 100, reward: 600000 },
  { invites: 1000, reward: 2500000 },
];

// ─── 10 Levels: Bronze → MAX (auto from total earned) ───────────────────────
export interface LevelMeta {
  level: number;
  nameEn: string;
  nameFa: string;
  minEarned: number;
}

export const LEVELS: LevelMeta[] = [
  { level: 1, nameEn: "Bronze", nameFa: "برنز", minEarned: 0 },
  { level: 2, nameEn: "Silver", nameFa: "نقره", minEarned: 10000 },
  { level: 3, nameEn: "Gold", nameFa: "طلایی", minEarned: 50000 },
  { level: 4, nameEn: "Platinum", nameFa: "پلاتینیوم", minEarned: 150000 },
  { level: 5, nameEn: "Diamond", nameFa: "الماس", minEarned: 350000 },
  { level: 6, nameEn: "Master", nameFa: "مستر", minEarned: 700000 },
  { level: 7, nameEn: "Elite", nameFa: "الیت", minEarned: 1200000 },
  { level: 8, nameEn: "Champion", nameFa: "قهرمان", minEarned: 2000000 },
  { level: 9, nameEn: "Legend", nameFa: "افسانه", minEarned: 3500000 },
  { level: 10, nameEn: "MAX", nameFa: "ماکس", minEarned: 6000000 },
];

// Lump-sum reward credited when a 12h mining session completes, by level
export const MINING_REWARDS = [
  1000, 2500, 5000, 7500, 12500, 17600, 26000, 59000, 74000, 100000,
];

export function getMiningReward(level: number): number {
  const arr = getCache().miningRewards;
  const idx = Math.min(Math.max(1, level), arr.length) - 1;
  return arr[idx] ?? MINING_REWARDS[0];
}

export function getLevelFromEarned(totalEarned: number): {
  current: LevelMeta;
  next: LevelMeta | null;
  progressPct: number;
} {
  const cache = getCache();
  // Build levels from owner-controlled settings (names + min points)
  const levels: LevelMeta[] = cache.leagueMinPoints.map((minEarned, i) => ({
    level: i + 1,
    nameEn: cache.leagueNames[i] || LEVELS[i]?.nameEn || `Lv${i + 1}`,
    nameFa: cache.leagueNames[i] || LEVELS[i]?.nameFa || `سطح ${i + 1}`,
    minEarned,
  }));
  let current = levels[0];
  for (const l of levels) {
    if (totalEarned >= l.minEarned) current = l;
  }
  const next = levels.find((l) => l.minEarned > totalEarned) ?? null;
  const progressPct = next
    ? Math.min(
        100,
        Math.max(
          0,
          ((totalEarned - current.minEarned) /
            Math.max(1, next.minEarned - current.minEarned)) *
            100
        )
      )
    : 100;
  return { current, next, progressPct };
}

export function getMiningDurationMs(): number {
  return getCache().miningDurationHours * 60 * 60 * 1000;
}

// ─── Mining snapshot (continuous accumulation, claimable anytime) ────────────
// Reward accrues linearly: totalReward over the session duration.
// e.g. Bronze: 1000 TED / 12h ≈ 83.333/hr → 1h≈83, 3h=250, 6h=500, 9h=750.
export function computeMiningSnapshot(user: UserRow, now = new Date()) {
  const levelInfo = getLevelFromEarned(user.totalEarned);
  const reward = getMiningReward(levelInfo.current.level);

  let activeSession = false;
  let completedSession = false;
  let sessionRemainingSec = 0;
  let sessionProgressPct = 0;
  let claimableReward = 0;

  if (user.miningSessionStartedAt && user.miningSessionEndsAt) {
    const startMs = new Date(user.miningSessionStartedAt).getTime();
    const endMs = new Date(user.miningSessionEndsAt).getTime();
    const totalDuration = Math.max(1, endMs - startMs);
    if (now.getTime() < endMs) {
      activeSession = true;
      sessionRemainingSec = Math.max(0, Math.floor((endMs - now.getTime()) / 1000));
      sessionProgressPct = Math.min(
        100,
        Math.max(0, ((now.getTime() - startMs) / totalDuration) * 100)
      );
      // Linear accumulation up to the current moment
      claimableReward = Math.min(
        reward,
        Math.floor((reward * (now.getTime() - startMs)) / totalDuration)
      );
    } else {
      completedSession = true;
      claimableReward = reward;
      sessionProgressPct = 100;
    }
  }

  // Daily check-in: consecutive streak, resets if a day is missed
  let canClaimDaily = true;
  let nextDailySec = 0;
  let nextStreakDay = 1;
  if (user.lastDailyClaimAt) {
    const diffMs = now.getTime() - new Date(user.lastDailyClaimAt).getTime();
    if (diffMs < DAILY_COOLDOWN_MS) {
      canClaimDaily = false;
      nextDailySec = Math.ceil((DAILY_COOLDOWN_MS - diffMs) / 1000);
      nextStreakDay = Math.max(1, (user.dailyStreak % 7) + 1);
    } else if (diffMs >= STREAK_RESET_MS) {
      nextStreakDay = 1;
    } else {
      nextStreakDay = (user.dailyStreak % 7) + 1;
    }
  }
  const dailyArr = getCache().dailyRewards;
  const nextDailyReward = dailyArr[(nextStreakDay - 1) % dailyArr.length];

  return {
    reward,
    levelInfo,
    activeSession,
    completedSession,
    claimableReward,
    sessionRemainingSec,
    sessionProgressPct,
    canClaimDaily,
    nextDailySec,
    nextStreakDay,
    nextDailyReward,
  };
}

export function generateReferralCode(seed?: string): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "TED";
  for (let i = 0; i < 5; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  if (seed) {
    const tail = seed.replace(/[^a-zA-Z0-9]/g, "").slice(-3).toUpperCase();
    if (tail.length >= 2) {
      return `TED${tail}${out.slice(3, 6)}`;
    }
  }
  return out;
}

export function serializeUser(user: UserRow, rank = 1, now = new Date()) {
  const snap = computeMiningSnapshot(user, now);
  const lvl = snap.levelInfo;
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
    tokens: user.tokens ?? 0,
    walletAddress: user.walletAddress ?? null,
    walletVerified: user.walletVerified ?? false,
    miningBalance: snap.claimableReward,
    miningReward: snap.reward,
    miningLevel: lvl.current.level,
    levelNameEn: lvl.current.nameEn,
    levelNameFa: lvl.current.nameFa,
    nextLevel: lvl.next,
    levelProgressPct: lvl.progressPct,
    activeSession: snap.activeSession,
    completedSession: snap.completedSession,
    sessionRemainingSec: snap.sessionRemainingSec,
    sessionProgressPct: snap.sessionProgressPct,
    miningSessionStartedAt: user.miningSessionStartedAt,
    miningSessionEndsAt: user.miningSessionEndsAt,
    miningSessionId: user.miningSessionId ?? null,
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
