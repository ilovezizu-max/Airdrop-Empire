export type Lang = "fa" | "en";

export type TabKey = "home" | "mining" | "missions" | "wallet" | "profile";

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
  tokens: number;
  walletAddress: string | null;
  walletVerified: boolean;
  miningBalance: number;
  miningReward: number;
  miningLevel: number;
  levelNameEn: string;
  levelNameFa: string;
  nextLevel: {
    level: number;
    nameEn: string;
    nameFa: string;
    minEarned: number;
  } | null;
  levelProgressPct: number;
  activeSession: boolean;
  completedSession: boolean;
  sessionRemainingSec: number;
  sessionProgressPct: number;
  miningSessionStartedAt: string | null;
  miningSessionEndsAt: string | null;
  miningSessionId: string | null;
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
  category: string;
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
}

export interface SwapRecord {
  id: number;
  userId: number;
  pointsSpent: number;
  tokensReceived: number;
  createdAt: string;
}

export interface WithdrawRecord {
  id: number;
  userId: number;
  amount: number;
  walletAddress: string;
  status: string;
  txHash: string | null;
  adminNote: string | null;
  createdAt: string;
  processedAt: string | null;
}

export interface WalletPayload {
  ok: boolean;
  wallet: {
    address: string | null;
    verified: boolean;
    verifiedAt: string | null;
  };
  tokens: number;
  points: number;
  depositAddress: string;
  verifyAmountTon: number;
  referralCode: string;
  swaps: SwapRecord[];
  withdrawals: WithdrawRecord[];
}

export interface MaintenanceInfo {
  active: boolean;
  title: string;
  text: string;
  channelUrl: string;
  buttonText: string;
}

export interface DashboardPayload {
  ok: boolean;
  user: EmpireUser;
  isAdmin: boolean;
  maintenance?: MaintenanceInfo;
  maintenanceBlocking?: boolean;
  stats: {
    totalUsersCount: number;
    completedMissionsCount: number;
    totalMissionsCount: number;
  };
  missions: MissionItem[];
  recentHistory: HistoryItem[];
  topReferrers: TopReferrer[];
  notifications: NotificationItem[];
  unreadNotificationsCount: number;
  settings: {
    referralRewardPoints: number;
    channelUrl: string;
    groupUrl: string;
  };
}
