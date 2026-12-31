import { db } from "@/db";
import {
  airdrops,
  botSettings,
  miningUpgrades,
  missions,
  notifications,
} from "@/db/schema";
import { count, eq, inArray, sql } from "drizzle-orm";

let seedPromise: Promise<void> | null = null;

// Legacy third-party airdrops seeded in earlier versions. They are removed so
// the platform only features Airdrop Empire's own token project.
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
];

// Auto-migration: creates all tables on a fresh database so deployments need
// no manual `drizzle-kit push` step. Idempotent (IF NOT EXISTS) and a no-op on
// databases that already have the schema.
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
`;

async function runSeed() {
  // 0. Auto-create schema on fresh databases (no-op if tables already exist)
  await db.execute(sql.raw(MIGRATION_SQL));

  // 1. Remove legacy third-party airdrops (admin-added projects are preserved)
  await db
    .delete(airdrops)
    .where(inArray(airdrops.slug, LEGACY_AIRDROP_SLUGS));

  // 2. Seed Airdrop Empire's own flagship token airdrop (the only listed project)
  const [existingEmpire] = await db
    .select()
    .from(airdrops)
    .where(eq(airdrops.slug, "airdrop-empire-aemp"))
    .limit(1);

  if (!existingEmpire) {
    await db.insert(airdrops).values([
      {
        slug: "airdrop-empire-aemp",
        name: "Airdrop Empire Token (AEMP)",
        nameFa: "ایردراپ توکن امپایر (AEMP)",
        description:
          "The official Airdrop Empire token airdrop. Every point you mine, every mission you complete and every friend you invite converts into AEMP at the Token Generation Event (TGE). This is the flagship distribution of the Empire ecosystem.",
        descriptionFa:
          "ایردراپ رسمی توکن Airdrop Empire. تمام امتیازهایی که استخراج می‌کنید، مأموریت‌هایی که کامل می‌کنید و دوستانی که دعوت می‌کنید، در رویداد تولید توکن (TGE) به توکن AEMP تبدیل می‌شوند. این، توزیع اصلی اکوسیستم امپایر است.",
        category: "confirmed",
        status: "confirmed",
        estimatedReward: "$250 - $1,500",
        rewardPoints: 1500,
        requirements:
          "Mine points in the Mining Reactor, complete daily missions, invite friends via your Telegram referral link, and reach Mining Level 2 before the snapshot.",
        requirementsFa:
          "در راکتور استخراج امتیاز جمع کنید، مأموریت‌های روزانه را کامل کنید، با لینک دعوت تلگرام دوست دعوت کنید و پیش از اسنپ‌شات به سطح ۲ استخراج برسید.",
        officialUrl: "https://t.me/T_ed_aibot",
        logoColor: "#8B5CF6",
        logoAccent: "#F5C451",
        logoSymbol: "AE",
        endAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        participantsCount: 0,
        featured: true,
      },
    ]);
  }

  // 3. Seed Mining Upgrades
  const [{ value: upgradeCount }] = await db
    .select({ value: count() })
    .from(miningUpgrades);

  if (upgradeCount === 0) {
    await db.insert(miningUpgrades).values([
      {
        code: "turbo_hash_core",
        name: "Turbo Hash Core",
        nameFa: "هسته هش توربو",
        description: "Increases passive hourly mining speed by +150 PTS/hr per level.",
        descriptionFa: "سرعت استخراج ساعتی شما را به ازای هر سطح +۱۵۰ امتیاز افزایش می‌دهد.",
        type: "speed",
        levelRequired: 1,
        baseCost: 500,
        rateBonus: 150,
        energyBonus: 0,
        maxLevel: 10,
        icon: "zap",
      },
      {
        code: "amethyst_battery",
        name: "Amethyst Energy Cell",
        nameFa: "سلول انرژی آمتیست",
        description: "Expands maximum mining energy reserve by +400 Energy per level.",
        descriptionFa: "ظرفیت حداکثر انرژی استخراج شما را در هر سطح +۴۰۰ واحد افزایش می‌دهد.",
        type: "energy",
        levelRequired: 1,
        baseCost: 450,
        rateBonus: 0,
        energyBonus: 400,
        maxLevel: 10,
        icon: "battery",
      },
      {
        code: "obsidian_reactor",
        name: "Obsidian Plasma Rig",
        nameFa: "ریگ پلاسمای ابسیدین",
        description: "High-yield GPU cluster adding +420 PTS/hr to your 6h mining session.",
        descriptionFa: "خوشه پردازشی پربازده با افزودن +۴۲۰ امتیاز بر ساعت به چرخه استخراج.",
        type: "speed",
        levelRequired: 2,
        baseCost: 1400,
        rateBonus: 420,
        energyBonus: 0,
        maxLevel: 8,
        icon: "cpu",
      },
      {
        code: "quantum_capacitor",
        name: "Quantum Vault Capacitor",
        nameFa: "خازن کوانتومی خزانه",
        description: "Boosts both energy reserve (+750) and passive yield (+220 PTS/hr).",
        descriptionFa: "افزایش هم‌زمان ظرفیت انرژی (+۷۵۰) و سرعت استخراج (+۲۲۰ امتیاز/ساعت).",
        type: "boost",
        levelRequired: 2,
        baseCost: 2200,
        rateBonus: 220,
        energyBonus: 750,
        maxLevel: 6,
        icon: "shield",
      },
      {
        code: "imperial_overclock",
        name: "Imperial Gold Overclock",
        nameFa: "اورکلاک طلایی امپراتوری",
        description: "Elite mining accelerator delivering +950 PTS/hr for top leaderboard climbers.",
        descriptionFa: "شتاب‌دهنده نخبگان امپراتوری با افزودن +۹۵۰ امتیاز بر ساعت به استخراج.",
        type: "speed",
        levelRequired: 3,
        baseCost: 4800,
        rateBonus: 950,
        energyBonus: 300,
        maxLevel: 5,
        icon: "crown",
      },
    ]);
  }

  // 4. Seed Missions across all 5 required categories
  const [{ value: missionCount }] = await db
    .select({ value: count() })
    .from(missions);

  if (missionCount === 0) {
    await db.insert(missions).values([
      {
        title: "Daily Empire Check-In",
        titleFa: "حضور روزانه در امپراتوری",
        description: "Claim your daily check-in reward in the Mining section to unlock this daily bonus.",
        descriptionFa: "پاداش ورود روزانه خود را در بخش استخراج دریافت کنید تا این مأموریت تکمیل شود.",
        type: "daily",
        rewardPoints: 600,
        targetCount: 1,
        actionUrl: null,
        isActive: true,
      },
      {
        title: "Join Official Telegram Channel",
        titleFa: "عضویت در کانال رسمی تلگرام",
        description: "Join our official Telegram announcements channel for instant TGE & claim alerts.",
        descriptionFa: "در کانال رسمی اطلاع‌رسانی تلگرام عضو شوید تا هشدارهای Claim و پروژه‌های جدید را از دست ندهید.",
        type: "telegram_channel",
        rewardPoints: 1000,
        targetCount: 1,
        actionUrl: "https://t.me/telegram",
        isActive: true,
      },
      {
        title: "Invite 1 Verified Friend",
        titleFa: "دعوت از ۱ دوست از طریق تلگرام",
        description: "Share your exclusive referral link and earn this bonus as soon as 1 friend joins.",
        descriptionFa: "لینک دعوت اختصاصی خود را به اشتراک بگذارید و با پیوستن اولین دوست، این پاداش را دریافت کنید.",
        type: "invite_friends",
        rewardPoints: 1500,
        targetCount: 1,
        actionUrl: null,
        isActive: true,
      },
      {
        title: "Invite 3 Empire Recruits",
        titleFa: "دعوت از ۳ دوست (سفیر امپراتوری)",
        description: "Grow your referral syndicate to 3 friends to unlock the Gold Recruiter bonus.",
        descriptionFa: "تعداد دعوت‌های خود را به ۳ کاربر برسانید و پاداش ویژه سفیر را دریافت کنید.",
        type: "invite_friends",
        rewardPoints: 4000,
        targetCount: 3,
        actionUrl: null,
        isActive: true,
      },
      {
        title: "Explore Featured Airdrop Project",
        titleFa: "بازدید و بررسی یک پروژه ایردراپ",
        description: "Open and participate in at least 1 verified airdrop project from the Airdrops hub.",
        descriptionFa: "حداقل در یکی از پروژه‌های معتبر بخش ایردراپ‌ها شرکت کنید تا وضعیت این مأموریت تأیید شود.",
        type: "visit_project",
        rewardPoints: 850,
        targetCount: 1,
        actionUrl: "https://t.me/T_ed_aibot",
        isActive: true,
      },
      {
        title: "Activate Mining Reactor Session",
        titleFa: "راه‌اندازی چرخه استخراج امتیاز",
        description: "Start your 6-hour mining reactor inside the Mining hub to verify active node status.",
        descriptionFa: "چرخه ۶ ساعته استخراج امتیاز را در بخش استخراج فعال کنید تا وضعیت نود شما ثبت شود.",
        type: "daily",
        rewardPoints: 550,
        targetCount: 1,
        actionUrl: null,
        isActive: true,
      },
      {
        title: "Upgrade Mining Level to Level 2",
        titleFa: "مأموریت ویژه: ارتقا به سطح ۲ استخراج",
        description: "Reach Amethyst Validator (Level 2) to unlock this high-value Imperial special bounty.",
        descriptionFa: "سطح استخراج خود را به سطح ۲ (اعتبارسنج آمتیست) ارتقا دهید و پاداش ویژه امپراتوری بگیرید.",
        type: "special",
        rewardPoints: 2500,
        targetCount: 2,
        actionUrl: null,
        isActive: true,
      },
      {
        title: "Complete Airdrop Empire Claim",
        titleFa: "ثبت‌نام در ایردراپ امپایر",
        description: "Participate in the official Airdrop Empire Token (AEMP) airdrop to earn the Syndicate Hunter badge & bounty.",
        descriptionFa: "در ایردراپ رسمی توکن امپایر (AEMP) شرکت کنید تا نشان شکارچی ایردراپ و پاداش ویژه آن را دریافت نمایید.",
        type: "special",
        rewardPoints: 2200,
        targetCount: 1,
        actionUrl: null,
        isActive: true,
      },
    ]);
  }

  // 4b. Fix legacy mission that required 2 airdrops (only 1 own airdrop exists now)
  await db
    .update(missions)
    .set({
      title: "Complete Airdrop Empire Claim",
      titleFa: "ثبت‌نام در ایردراپ امپایر",
      targetCount: 1,
    })
    .where(eq(missions.title, "Complete 2 Airdrop Claims"));

  // 5. Seed Bot Settings
  const [{ value: settingsCount }] = await db
    .select({ value: count() })
    .from(botSettings);

  if (settingsCount === 0) {
    await db.insert(botSettings).values([
      { key: "referral_reward_points", value: "2500" },
      { key: "daily_base_reward", value: "500" },
      { key: "channel_url", value: "https://t.me/telegram" },
      { key: "mining_session_hours", value: "6" },
    ]);
  }

  // 6. Seed initial broadcast notification
  const [{ value: notifCount }] = await db
    .select({ value: count() })
    .from(notifications);

  if (notifCount === 0) {
    await db.insert(notifications).values({
      title: "Welcome to Airdrop Empire Telegram!",
      titleFa: "به ایردراپ امپایر تلگرام خوش آمدید!",
      message:
        "Direct Telegram Bot integration is live. Start your 6-hour mining reactor, complete daily missions, and claim verified Web3 & TON airdrops.",
      messageFa:
        "اتصال مستقیم به ربات تلگرام فعال است. راکتور استخراج ۶ ساعته خود را روشن کنید، مأموریت‌های روزانه را انجام دهید و در ایردراپ‌های تأییدشده شرکت کنید.",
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
