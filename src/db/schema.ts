import {
  pgTable,
  serial,
  text,
  integer,
  bigint,
  boolean,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  telegramId: text("telegram_id").notNull().unique(),
  username: text("username"),
  firstName: text("first_name").notNull(),
  lastName: text("last_name"),
  photoUrl: text("photo_url"),
  languageCode: text("language_code").notNull().default("fa"),
  referralCode: text("referral_code").notNull().unique(),
  referredByUserId: integer("referred_by_user_id"),
  points: bigint("points", { mode: "number" }).notNull().default(1000),
  totalEarned: bigint("total_earned", { mode: "number" }).notNull().default(1000),
  miningBalance: bigint("mining_balance", { mode: "number" }).notNull().default(0),
  miningRatePerHour: integer("mining_rate_per_hour").notNull().default(180),
  miningLevel: integer("mining_level").notNull().default(1),
  energy: integer("energy").notNull().default(1000),
  maxEnergy: integer("max_energy").notNull().default(1000),
  lastEnergyUpdate: timestamp("last_energy_update").notNull().defaultNow(),
  miningSessionStartedAt: timestamp("mining_session_started_at"),
  miningSessionEndsAt: timestamp("mining_session_ends_at"),
  miningSessionId: text("mining_session_id"),
  dailyStreak: integer("daily_streak").notNull().default(0),
  lastDailyClaimAt: timestamp("last_daily_claim_at"),
  referralCount: integer("referral_count").notNull().default(0),
  isAdmin: boolean("is_admin").notNull().default(false),
  isBanned: boolean("is_banned").notNull().default(false),
  authSource: text("auth_source").notNull().default("web_session"),
  // ── Wallet (TON) & Token balance ──
  walletAddress: text("wallet_address"),
  walletVerified: boolean("wallet_verified").notNull().default(false),
  walletVerifiedAt: timestamp("wallet_verified_at"),
  tokens: bigint("tokens", { mode: "number" }).notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const airdrops = pgTable("airdrops", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  nameFa: text("name_fa").notNull(),
  description: text("description").notNull(),
  descriptionFa: text("description_fa").notNull(),
  category: text("category").notNull(), // free | telegram_mining | testnet | web3 | confirmed | potential | claimable
  status: text("status").notNull().default("active"), // active | confirmed | potential | claim_open | ending_soon | completed
  estimatedReward: text("estimated_reward").notNull(),
  rewardPoints: integer("reward_points").notNull().default(500),
  requirements: text("requirements").notNull(),
  requirementsFa: text("requirements_fa").notNull(),
  officialUrl: text("official_url").notNull(),
  logoColor: text("logo_color").notNull().default("#8B5CF6"),
  logoAccent: text("logo_accent").notNull().default("#F5C451"),
  logoSymbol: text("logo_symbol").notNull().default("AE"),
  endAt: timestamp("end_at").notNull(),
  participantsCount: integer("participants_count").notNull().default(0),
  featured: boolean("featured").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const userAirdrops = pgTable(
  "user_airdrops",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    airdropId: integer("airdrop_id")
      .notNull()
      .references(() => airdrops.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("claimed"), // joined | claimed
    pointsAwarded: integer("points_awarded").notNull().default(0),
    joinedAt: timestamp("joined_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("user_airdrops_user_airdrop_idx").on(table.userId, table.airdropId),
  ]
);

export const miningUpgrades = pgTable("mining_upgrades", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  nameFa: text("name_fa").notNull(),
  description: text("description").notNull(),
  descriptionFa: text("description_fa").notNull(),
  type: text("type").notNull(), // speed | energy | boost
  levelRequired: integer("level_required").notNull().default(1),
  baseCost: integer("base_cost").notNull(),
  rateBonus: integer("rate_bonus").notNull().default(0),
  energyBonus: integer("energy_bonus").notNull().default(0),
  maxLevel: integer("max_level").notNull().default(10),
  icon: text("icon").notNull().default("zap"),
});

export const userUpgrades = pgTable(
  "user_upgrades",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    upgradeId: integer("upgrade_id")
      .notNull()
      .references(() => miningUpgrades.id, { onDelete: "cascade" }),
    level: integer("level").notNull().default(1),
    purchasedAt: timestamp("purchased_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("user_upgrades_user_upgrade_idx").on(table.userId, table.upgradeId),
  ]
);

export const miningHistory = pgTable("mining_history", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  type: text("type").notNull(), // mining_claim | mining_start | daily_reward | upgrade | mission | referral | airdrop | admin_adjust | signup
  amount: bigint("amount", { mode: "number" }).notNull(),
  description: text("description").notNull(),
  descriptionFa: text("description_fa").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const missions = pgTable("missions", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  titleFa: text("title_fa").notNull(),
  description: text("description").notNull(),
  descriptionFa: text("description_fa").notNull(),
  type: text("type").notNull(), // daily | telegram_channel | invite_friends | visit_project | special
  rewardPoints: integer("reward_points").notNull().default(300),
  targetCount: integer("target_count").notNull().default(1),
  actionUrl: text("action_url"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const userMissions = pgTable(
  "user_missions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    missionId: integer("mission_id")
      .notNull()
      .references(() => missions.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("started"), // started | completed | claimed
    progress: integer("progress").notNull().default(0),
    startedAt: timestamp("started_at").notNull().defaultNow(),
    completedAt: timestamp("completed_at"),
    claimedAt: timestamp("claimed_at"),
  },
  (table) => [
    uniqueIndex("user_missions_user_mission_idx").on(table.userId, table.missionId),
  ]
);

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  titleFa: text("title_fa").notNull(),
  message: text("message").notNull(),
  messageFa: text("message_fa").notNull(),
  targetUserId: integer("target_user_id"),
  sentViaTelegram: boolean("sent_via_telegram").notNull().default(false),
  telegramSuccessCount: integer("telegram_success_count").notNull().default(0),
  createdBy: text("created_by").notNull().default("system"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const userNotifications = pgTable(
  "user_notifications",
  {
    id: serial("id").primaryKey(),
    notificationId: integer("notification_id")
      .notNull()
      .references(() => notifications.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    isRead: boolean("is_read").notNull().default(false),
    readAt: timestamp("read_at"),
  },
  (table) => [
    uniqueIndex("user_notifications_notif_user_idx").on(
      table.notificationId,
      table.userId
    ),
  ]
);

export const botSettings = pgTable("bot_settings", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// ── Points → Token swaps ──
export const swapTransactions = pgTable("swap_transactions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  pointsSpent: bigint("points_spent", { mode: "number" }).notNull(),
  tokensReceived: bigint("tokens_received", { mode: "number" }).notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ── Token withdrawals ──
export const withdrawRequests = pgTable("withdraw_requests", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  amount: bigint("amount", { mode: "number" }).notNull(),
  walletAddress: text("wallet_address").notNull(),
  status: text("status").notNull().default("pending"), // pending | processing | completed | rejected
  txHash: text("tx_hash"),
  adminNote: text("admin_note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  processedAt: timestamp("processed_at"),
});

// ── Used TON verification transactions (one-time use) ──
export const usedTonTransactions = pgTable("used_ton_transactions", {
  id: serial("id").primaryKey(),
  txHash: text("tx_hash").notNull().unique(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  amountTon: text("amount_ton").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type UserRow = typeof users.$inferSelect;
export type AirdropRow = typeof airdrops.$inferSelect;
export type MissionRow = typeof missions.$inferSelect;
export type UpgradeRow = typeof miningUpgrades.$inferSelect;
export type HistoryRow = typeof miningHistory.$inferSelect;
export type NotificationRow = typeof notifications.$inferSelect;
