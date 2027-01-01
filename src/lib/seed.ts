import { db } from "@/db";
import {
  airdrops,
  botSettings,
  missions,
  notifications,
} from "@/db/schema";
import { count, eq, inArray, sql } from "drizzle-orm";

let seedPromise: Promise<void> | null = null;

// Legacy third-party airdrops seeded in earlier versions (removed).
const LEGACY_AIRDROP_SLUGS = [
  "monad-testnet-wave3",
  "blum-hybrid-exchange",
  "eclipse-mainnet-claim",
  "grass-depin-epoch",
  "hyperliquid-season2",
  "berachain-honey-testnet",
  "notcoin-telegram-claim",
  "layeredge-verification",
  "hamster-kombat-ton",
  "megaeth-realtime-web3",
  "airdrop-empire-aemp",
];

// Legacy missions from the old design (removed).
const LEGACY_MISSION_TITLES = [
  "Daily Empire Check-In",
  "Join Official Telegram Channel",
  "Invite 1 Verified Friend",
  "Invite 3 Empire Recruits",
  "Explore Featured Airdrop Project",
  "Activate Mining Reactor Session",
  "Upgrade Mining Level to Level 2",
  "Complete Airdrop Empire Claim",
  "Complete 2 Airdrop Claims",
  "Reach Emerald Level",
  "Reach Ruby Level",
  "Reach Obsidian Level",
  "Reach Titan Level",
  "Reach God Level",
];

// Auto-migration: creates all tables on a fresh database so deployments need
// no manual `drizzle-kit push` step. Idempotent (IF NOT EXISTS).
const MIGRATION_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  telegram_id TEXT NOT NULL UNIQUE,
  username TEXT,
  first_name TEXT NOT NULL,
  last_name TEXT,
  photo_url TEXT,
  language_code TEXT NOT NULL DEFAULT 'fa',
  referral_code TEXT NOT NULL UNIQUE,
  referred_by_user_id INTEGER,
  points BIGINT NOT NULL DEFAULT 1000,
  total_earned BIGINT NOT NULL DEFAULT 1000,
  mining_balance BIGINT NOT NULL DEFAULT 0,
  mining_rate_per_hour INTEGER NOT NULL DEFAULT 180,
  mining_level INTEGER NOT NULL DEFAULT 1,
  energy INTEGER NOT NULL DEFAULT 1000,
  max_energy INTEGER NOT NULL DEFAULT 1000,
  last_energy_update TIMESTAMP NOT NULL DEFAULT now(),
  mining_session_started_at TIMESTAMP,
  mining_session_ends_at TIMESTAMP,
  daily_streak INTEGER NOT NULL DEFAULT 0,
  last_daily_claim_at TIMESTAMP,
  referral_count INTEGER NOT NULL DEFAULT 0,
  is_admin BOOLEAN NOT NULL DEFAULT false,
  is_banned BOOLEAN NOT NULL DEFAULT false,
  auth_source TEXT NOT NULL DEFAULT 'web_session',
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  updated_at TIMESTAMP NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS airdrops (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  name_fa TEXT NOT NULL,
  description TEXT NOT NULL,
  description_fa TEXT NOT NULL,
  category TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  estimated_reward TEXT NOT NULL,
  reward_points INTEGER NOT NULL DEFAULT 500,
  requirements TEXT NOT NULL,
  requirements_fa TEXT NOT NULL,
  official_url TEXT NOT NULL,
  logo_color TEXT NOT NULL DEFAULT '#8B5CF6',
  logo_accent TEXT NOT NULL DEFAULT '#F5C451',
  logo_symbol TEXT NOT NULL DEFAULT 'AE',
  end_at TIMESTAMP NOT NULL,
  participants_count INTEGER NOT NULL DEFAULT 0,
  featured BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  updated_at TIMESTAMP NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS mining_upgrades (
  id SERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  name_fa TEXT NOT NULL,
  description TEXT NOT NULL,
  description_fa TEXT NOT NULL,
  type TEXT NOT NULL,
  level_required INTEGER NOT NULL DEFAULT 1,
  base_cost INTEGER NOT NULL,
  rate_bonus INTEGER NOT NULL DEFAULT 0,
  energy_bonus INTEGER NOT NULL DEFAULT 0,
  max_level INTEGER NOT NULL DEFAULT 10,
  icon TEXT NOT NULL DEFAULT 'zap'
);
CREATE TABLE IF NOT EXISTS missions (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  title_fa TEXT NOT NULL,
  description TEXT NOT NULL,
  description_fa TEXT NOT NULL,
  type TEXT NOT NULL,
  reward_points INTEGER NOT NULL DEFAULT 300,
  target_count INTEGER NOT NULL DEFAULT 1,
  action_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  title_fa TEXT NOT NULL,
  message TEXT NOT NULL,
  message_fa TEXT NOT NULL,
  target_user_id INTEGER,
  sent_via_telegram BOOLEAN NOT NULL DEFAULT false,
  telegram_success_count INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL DEFAULT 'system',
  created_at TIMESTAMP NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS bot_settings (
  id SERIAL PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  value TEXT NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS user_airdrops (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  airdrop_id INTEGER NOT NULL REFERENCES airdrops(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'claimed',
  points_awarded INTEGER NOT NULL DEFAULT 0,
  joined_at TIMESTAMP NOT NULL DEFAULT now(),
  UNIQUE(user_id, airdrop_id)
);
CREATE TABLE IF NOT EXISTS user_upgrades (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  upgrade_id INTEGER NOT NULL REFERENCES mining_upgrades(id) ON DELETE CASCADE,
  level INTEGER NOT NULL DEFAULT 1,
  purchased_at TIMESTAMP NOT NULL DEFAULT now(),
  UNIQUE(user_id, upgrade_id)
);
CREATE TABLE IF NOT EXISTS mining_history (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  amount BIGINT NOT NULL,
  description TEXT NOT NULL,
  description_fa TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS user_missions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mission_id INTEGER NOT NULL REFERENCES missions(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'started',
  progress INTEGER NOT NULL DEFAULT 0,
  started_at TIMESTAMP NOT NULL DEFAULT now(),
  completed_at TIMESTAMP,
  claimed_at TIMESTAMP,
  UNIQUE(user_id, mission_id)
);
CREATE TABLE IF NOT EXISTS user_notifications (
  id SERIAL PRIMARY KEY,
  notification_id INTEGER NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  is_read BOOLEAN NOT NULL DEFAULT false,
  read_at TIMESTAMP,
  UNIQUE(notification_id, user_id)
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS mining_session_id TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS wallet_address TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS wallet_verified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS wallet_verified_at TIMESTAMP;
ALTER TABLE users ADD COLUMN IF NOT EXISTS tokens BIGINT NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS swap_transactions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  points_spent BIGINT NOT NULL,
  tokens_received BIGINT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS withdraw_requests (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount BIGINT NOT NULL,
  wallet_address TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  tx_hash TEXT,
  admin_note TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  processed_at TIMESTAMP
);
CREATE TABLE IF NOT EXISTS used_ton_transactions (
  id SERIAL PRIMARY KEY,
  tx_hash TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount_ton TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT now()
);
`;

const NEW_MISSIONS = [
  {
    title: "Join TED Channel",
    titleFa: "عضویت در کانال TED",
    description: "Join the official TED Token Telegram channel, then verify to claim 1000 TED.",
    descriptionFa: "در کانال رسمی تلگرام TED Token عضو شوید و پس از تأیید، ۱۰۰۰ توکن TED بگیرید.",
    type: "telegram_channel",
    rewardPoints: 1000,
    targetCount: 1,
    actionUrl: "https://t.me/Ted_Ecosystem",
    isActive: true,
  },
  {
    title: "Join TED Group",
    titleFa: "عضویت در گروه TED",
    description: "Join the official TED Token Telegram group, then verify to claim 1000 TED.",
    descriptionFa: "در گروه رسمی تلگرام TED Token عضو شوید و پس از تأیید، ۱۰۰۰ توکن TED بگیرید.",
    type: "telegram_group",
    rewardPoints: 1000,
    targetCount: 1,
    actionUrl: "https://t.me/Ter_Guo",
    isActive: true,
  },
  {
    title: "Invite 10 Friends",
    titleFa: "دعوت ۱۰ دوست",
    description: "Invite 10 friends to TED Token and claim this milestone bonus.",
    descriptionFa: "۱۰ دوست به TED Token دعوت کنید و این پاداش ویژه را بگیرید.",
    type: "invite_friends",
    rewardPoints: 6000,
    targetCount: 10,
    actionUrl: null,
    isActive: true,
  },
  {
    title: "Invite 50 Friends",
    titleFa: "دعوت ۵۰ دوست",
    description: "Invite 50 friends to TED Token and claim this milestone bonus.",
    descriptionFa: "۵۰ دوست به TED Token دعوت کنید و این پاداش ویژه را بگیرید.",
    type: "invite_friends",
    rewardPoints: 250000,
    targetCount: 50,
    actionUrl: null,
    isActive: true,
  },
  {
    title: "Invite 100 Friends",
    titleFa: "دعوت ۱۰۰ دوست",
    description: "Invite 100 friends to TED Token and claim this milestone bonus.",
    descriptionFa: "۱۰۰ دوست به TED Token دعوت کنید و این پاداش ویژه را بگیرید.",
    type: "invite_friends",
    rewardPoints: 600000,
    targetCount: 100,
    actionUrl: null,
    isActive: true,
  },
  {
    title: "Invite 1000 Friends",
    titleFa: "دعوت ۱۰۰۰ دوست",
    description: "Invite 1000 friends to TED Token and claim this legendary milestone bonus.",
    descriptionFa: "۱۰۰۰ دوست به TED Token دعوت کنید و این پاداش افسانه‌ای را بگیرید.",
    type: "invite_friends",
    rewardPoints: 2500000,
    targetCount: 1000,
    actionUrl: null,
    isActive: true,
  },
  {
    title: "Reach Silver Level",
    titleFa: "رسیدن به سطح نقره",
    description: "Reach Silver level (Level 2) to claim this reward.",
    descriptionFa: "به سطح نقره (سطح ۲) برسید تا این پاداش را بگیرید.",
    type: "special",
    rewardPoints: 2000,
    targetCount: 2,
    actionUrl: null,
    isActive: true,
  },
  {
    title: "Reach Gold Level",
    titleFa: "رسیدن به سطح طلایی",
    description: "Reach Gold level (Level 3) to claim this reward.",
    descriptionFa: "به سطح طلایی (سطح ۳) برسید تا این پاداش را بگیرید.",
    type: "special",
    rewardPoints: 5000,
    targetCount: 3,
    actionUrl: null,
    isActive: true,
  },
  {
    title: "Reach Platinum Level",
    titleFa: "رسیدن به سطح پلاتینیوم",
    description: "Reach Platinum level (Level 4) to claim this reward.",
    descriptionFa: "به سطح پلاتینیوم (سطح ۴) برسید تا این پاداش را بگیرید.",
    type: "special",
    rewardPoints: 10000,
    targetCount: 4,
    actionUrl: null,
    isActive: true,
  },
  {
    title: "Reach Diamond Level",
    titleFa: "رسیدن به سطح الماس",
    description: "Reach Diamond level (Level 5) to claim this reward.",
    descriptionFa: "به سطح الماس (سطح ۵) برسید تا این پاداش را بگیرید.",
    type: "special",
    rewardPoints: 20000,
    targetCount: 5,
    actionUrl: null,
    isActive: true,
  },
  {
    title: "Reach Master Level",
    titleFa: "رسیدن به سطح مستر",
    description: "Reach Master level (Level 6) to claim this reward.",
    descriptionFa: "به سطح مستر (سطح ۶) برسید تا این پاداش را بگیرید.",
    type: "special",
    rewardPoints: 40000,
    targetCount: 6,
    actionUrl: null,
    isActive: true,
  },
  {
    title: "Reach Elite Level",
    titleFa: "رسیدن به سطح الیت",
    description: "Reach Elite level (Level 7) to claim this reward.",
    descriptionFa: "به سطح الیت (سطح ۷) برسید تا این پاداش را بگیرید.",
    type: "special",
    rewardPoints: 80000,
    targetCount: 7,
    actionUrl: null,
    isActive: true,
  },
  {
    title: "Reach Champion Level",
    titleFa: "رسیدن به سطح قهرمان",
    description: "Reach Champion level (Level 8) to claim this reward.",
    descriptionFa: "به سطح قهرمان (سطح ۸) برسید تا این پاداش را بگیرید.",
    type: "special",
    rewardPoints: 150000,
    targetCount: 8,
    actionUrl: null,
    isActive: true,
  },
  {
    title: "Reach Legend Level",
    titleFa: "رسیدن به سطح افسانه",
    description: "Reach Legend level (Level 9) to claim this reward.",
    descriptionFa: "به سطح افسانه (سطح ۹) برسید تا این پاداش را بگیرید.",
    type: "special",
    rewardPoints: 300000,
    targetCount: 9,
    actionUrl: null,
    isActive: true,
  },
  {
    title: "Reach MAX Level",
    titleFa: "رسیدن به سطح ماکس",
    description: "Reach MAX level (Level 10) — the ultimate TED Token rank — to claim this reward.",
    descriptionFa: "به سطح ماکس (سطح ۱۰) برسید — بالاترین رتبه TED Token — تا این پاداش را بگیرید.",
    type: "special",
    rewardPoints: 600000,
    targetCount: 10,
    actionUrl: null,
    isActive: true,
  },
];

async function runSeed() {
  // 0. Auto-create schema on fresh databases (no-op if tables already exist)
  await db.execute(sql.raw(MIGRATION_SQL));

  // 1. Remove legacy airdrops (airdrop section removed from the app)
  await db.delete(airdrops).where(inArray(airdrops.slug, LEGACY_AIRDROP_SLUGS));

  // 2. Remove legacy missions, then insert the new mission set
  await db.delete(missions).where(inArray(missions.title, LEGACY_MISSION_TITLES));
  for (const m of NEW_MISSIONS) {
    const [existing] = await db
      .select()
      .from(missions)
      .where(eq(missions.title, m.title))
      .limit(1);
    if (!existing) {
      await db.insert(missions).values(m);
    }
  }

  // 3. Bot settings
  const [{ value: settingsCount }] = await db
    .select({ value: count() })
    .from(botSettings);

  if (settingsCount === 0) {
    await db.insert(botSettings).values([
      { key: "referral_reward_points", value: "5000" },
      { key: "daily_base_reward", value: "100" },
      { key: "channel_url", value: "https://t.me/Ted_Ecosystem" },
      { key: "group_url", value: "https://t.me/Ter_Guo" },
      { key: "mining_session_hours", value: "12" },
      {
        key: "mining_rewards",
        value: JSON.stringify([1000, 2500, 5000, 7500, 12500, 17600, 26000, 59000, 74000, 100000]),
      },
      {
        key: "daily_rewards",
        value: JSON.stringify([100, 300, 600, 1500, 3000, 4000, 10000]),
      },
      { key: "payment_amount_ton", value: "0.35" },
      { key: "payment_address", value: "UQCmcDKfmjaN5shbs2S_1VGkhS2e-GLcp7qSbkjG_u4WQDxN" },
      { key: "payment_enabled", value: "on" },
      { key: "mining_enabled", value: "on" },
      { key: "daily_enabled", value: "on" },
      {
        key: "league_names",
        value: JSON.stringify(["Bronze", "Silver", "Gold", "Platinum", "Diamond", "Master", "Elite", "Champion", "Legend", "MAX"]),
      },
      {
        key: "league_min_points",
        value: JSON.stringify([0, 10000, 50000, 150000, 350000, 700000, 1200000, 2000000, 3500000, 6000000]),
      },
    ]);
  } else {
    // Keep key settings in sync with the new economy
    const sync: [string, string][] = [
      ["referral_reward_points", "5000"],
      ["channel_url", "https://t.me/Ted_Ecosystem"],
      ["group_url", "https://t.me/Ter_Guo"],
      ["mining_session_hours", "12"],
      ["maintenance_mode", "off"],
      ["maintenance_title", "SYSTEM UPDATE IN PROGRESS"],
      [
        "maintenance_text",
        "ایردراپ امپایر در حال به‌روزرسانی است. ما در حال ارتقای سیستم و اضافه کردن امکانات جدید هستیم. برای اطلاع از آخرین اخبار و زمان بازگشایی، کانال رسمی ما را دنبال کنید.",
      ],
      ["maintenance_channel_url", "https://t.me/Ted_Ecosystem"],
      ["maintenance_button_text", "FOLLOW OFFICIAL CHANNEL"],
    ];
    for (const [key, value] of sync) {
      await db
        .insert(botSettings)
        .values({ key, value, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: botSettings.key,
          set: { value, updatedAt: new Date() },
        });
    }
  }

  // 4. Initial broadcast notification
  const [{ value: notifCount }] = await db
    .select({ value: count() })
    .from(notifications);

  if (notifCount === 0) {
    await db.insert(notifications).values({
      title: "Welcome to TED Token!",
      titleFa: "به TED Token خوش آمدید!",
      message:
        "TED Token Telegram Mini App is live. Start your 12-hour mining session, complete missions and invite friends to earn TED tokens.",
      messageFa:
        "مینی‌اپ تلگرام TED Token فعال است. استخراج ۱۲ ساعته خود را شروع کنید، مأموریت‌ها را کامل کنید و با دعوت دوستان توکن TED کسب کنید.",
      sentViaTelegram: false,
      createdBy: "system",
    });
  }
}

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  await seedPromise;
}
