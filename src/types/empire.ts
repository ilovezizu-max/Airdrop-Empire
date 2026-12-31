export type Lang = "fa" | "en";

export type TabKey = "home" | "airdrops" | "mining" | "missions" | "profile";

export type AirdropCategory =
  | "free"
  | "telegram_mining"
  | "testnet"
  | "web3"
  | "confirmed"
  | "potential"
  | "claimable";

export interface EmpireUser {
  id: number;
  telegramId: string;
  username: string | null;
  firstName: string;
  lastName: string | null;
  photoUrl: string | null;
  languageCode: string;
  referralCode: string;
  referredByUserId: number | null;
  points: number;
  totalEarned: number;
  miningBalance: number;
  storedMiningBalance: number;
  miningRatePerHour: number;
  miningLevel: number;
  levelNameEn: string;
  levelNameFa: string;
  nextLevel: {
    level: number;
    nameEn: string;
    nameFa: string;
    minTotalEarned: number;
    baseRateBonus: number;
    baseEnergyBonus: number;
    levelUpPointCost: number;
  } | null;
  levelProgressPct: number;
  canLevelUp: boolean;
  energy: number;
  maxEnergy: number;
  energyFull: boolean;
  nextEnergyTickSec: number;
  activeSession: boolean;
  sessionMined: number;
  sessionRemainingSec: number;
  sessionProgressPct: number;
  miningSessionStartedAt: string | null;
  miningSessionEndsAt: string | null;
  dailyStreak: number;
  canClaimDaily: boolean;
  nextDailySec: number;
  nextStreakDay: number;
  nextDailyReward: number;
  referralCount: number;
  rank: number;
  isAdmin: boolean;
  isBanned: boolean;
  authSource: string;
  createdAt: string;
}

export interface AirdropItem {
  id: number;
  slug: string;
  name: string;
  nameFa: string;
  description: string;
  descriptionFa: string;
  category: AirdropCategory | string;
  status: string;
  estimatedReward: string;
  rewardPoints: number;
  requirements: string;
  requirementsFa: string;
  officialUrl: string;
  logoColor: string;
  logoAccent: string;
  logoSymbol: string;
  endAt: string;
  participantsCount: number;
  featured: boolean;
  userJoined?: boolean;
  userStatus?: string | null;
  pointsAwarded?: number;
}

export interface MiningUpgradeItem {
  id: number;
  code: string;
  name: string;
  nameFa: string;
  description: string;
  descriptionFa: string;
  type: string;
  levelRequired: number;
  baseCost: number;
  rateBonus: number;
  energyBonus: number;
  maxLevel: number;
  icon: string;
  currentLevel: number;
  nextCost: number;
  isMaxed: boolean;
  lockedByLevel: boolean;
}

export interface HistoryItem {
  id: number;
  userId: number;
  type: string;
  amount: number;
  description: string;
  descriptionFa: string;
  createdAt: string;
}

export interface MissionItem {
  id: number;
  title: string;
  titleFa: string;
  description: string;
  descriptionFa: string;
  type: string;
  rewardPoints: number;
  targetCount: number;
  actionUrl: string | null;
  isActive: boolean;
  progress: number;
  status: "available" | "started" | "completed" | "claimed";
  verificationHint?: string;
}

export interface NotificationItem {
  id: number;
  title: string;
  titleFa: string;
  message: string;
  messageFa: string;
  targetUserId: number | null;
  sentViaTelegram: boolean;
  telegramSuccessCount: number;
  createdBy: string;
  createdAt: string;
  isRead: boolean;
}

export interface TopReferrer {
  id: number;
  firstName: string;
  lastName?: string | null;
  username: string | null;
  photoUrl?: string | null;
  referralCount: number;
  totalEarned: number;
  miningLevel: number;
}

export interface DashboardPayload {
  ok: boolean;
  user: EmpireUser;
  isAdmin: boolean;
  stats: {
    activeAirdropsCount: number;
    confirmedAirdropsCount: number;
    totalUsersCount: number;
    completedMissionsCount: number;
    totalMissionsCount: number;
    joinedAirdropsCount: number;
  };
  featuredAirdrops: AirdropItem[];
  missions: MissionItem[];
  recentHistory: HistoryItem[];
  topReferrers: TopReferrer[];
  notifications: NotificationItem[];
  unreadNotificationsCount: number;
  settings: {
    referralRewardPoints: number;
    dailyBaseReward: number;
    channelUrl: string;
  };
}
