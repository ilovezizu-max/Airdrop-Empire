import { NextResponse } from "next/server";
import { db } from "@/db";
import { botSettings, miningHistory, notifications, users } from "@/db/schema";
import { eq, gt, sql } from "drizzle-orm";
import { ensureSeeded } from "@/lib/seed";
import {
  createSessionCookie,
  getOrCreateSessionUser,
  hasAdminAccess,
} from "@/lib/auth";
import {
  generateReferralCode,
  REFERRAL_PER_INVITE,
  serializeUser,
  WELCOME_BONUS,
} from "@/lib/game-logic";
import {
  getBotInfo,
  isBotTokenConfigured,
  sendTelegramMessage,
  validateTelegramWebAppData,
} from "@/lib/telegram";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    const user = await getOrCreateSessionUser(request);
    const [{ count: higherCount }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(gt(users.totalEarned, user.totalEarned));
    const rank = (higherCount ?? 0) + 1;
    const isAdmin = await hasAdminAccess(user);

    const settingsRows = await db.select().from(botSettings);
    const settingsMap = Object.fromEntries(settingsRows.map((s) => [s.key, s.value]));

    const botRes = isBotTokenConfigured() ? await getBotInfo() : null;

    return NextResponse.json({
      ok: true,
      user: serializeUser(user, rank),
      isAdmin,
      bot: {
        configured: isBotTokenConfigured(),
        connected: Boolean(botRes?.ok && botRes.result?.username),
        username: botRes?.result?.username ?? null,
        name: botRes?.result?.first_name ?? null,
      },
      settings: {
        referralRewardPoints: Number(settingsMap.referral_reward_points || REFERRAL_PER_INVITE),
        dailyBaseReward: Number(settingsMap.daily_base_reward || 500),
        channelUrl: settingsMap.channel_url || "https://t.me/telegram",
      },
    });
  } catch (err) {
    console.error("GET /api/auth/telegram error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load user session" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const body = (await request.json()) as {
      initData?: string;
      referralCode?: string;
    };

    if (!body.initData) {
      return NextResponse.json(
        { ok: false, error: "initData is required" },
        { status: 400 }
      );
    }

    const validated = validateTelegramWebAppData(body.initData);
    if (!validated.valid) {
      return NextResponse.json(
        { ok: false, error: validated.error },
        { status: 401 }
      );
    }

    const tgUser = validated.data.user;
    const telegramIdStr = String(tgUser.id);
    const adminTelegramIds = (process.env.ADMIN_TELEGRAM_IDS || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    // Detect existing Telegram user
    const existingRows = await db
      .select()
      .from(users)
      .where(eq(users.telegramId, telegramIdStr))
      .limit(1);

    let user = existingRows[0];
    let isNewUser = false;

    if (user) {
      const [updated] = await db
        .update(users)
        .set({
          username: tgUser.username ?? user.username,
          firstName: tgUser.first_name || user.firstName,
          lastName: tgUser.last_name ?? user.lastName,
          photoUrl: tgUser.photo_url ?? user.photoUrl,
          languageCode: tgUser.language_code || user.languageCode,
          authSource: "telegram_webapp",
          updatedAt: new Date(),
        })
        .where(eq(users.id, user.id))
        .returning();
      user = updated;
    } else {
      isNewUser = true;
      const referralCode = generateReferralCode(telegramIdStr);
      const [created] = await db
        .insert(users)
        .values({
          telegramId: telegramIdStr,
          username: tgUser.username ?? null,
          firstName: tgUser.first_name || "Telegram User",
          lastName: tgUser.last_name ?? null,
          photoUrl: tgUser.photo_url ?? null,
          languageCode: tgUser.language_code === "en" ? "en" : "fa",
          referralCode,
          points: WELCOME_BONUS,
          totalEarned: WELCOME_BONUS,
          miningBalance: 0,
          
          miningLevel: 1,
          energy: 1000,
          maxEnergy: 1000,
          isAdmin: adminTelegramIds.includes(telegramIdStr),
          authSource: "telegram_webapp",
        })
        .returning();
      user = created;

      await db.insert(miningHistory).values({
        userId: user.id,
        type: "signup",
        amount: WELCOME_BONUS,
        description: "Telegram Mini App Verified Login Bonus",
        descriptionFa: "پاداش ورود خودکار و تأییدشده از طریق تلگرام مینی‌اپ",
      });

      // Check referral from Telegram start_param or explicit referralCode
      const rawRef = (body.referralCode || validated.data.startParam || "")
        .replace(/^ref_/, "")
        .trim()
        .toUpperCase();

      if (rawRef && rawRef !== user.referralCode) {
        const referrerRows = await db
          .select()
          .from(users)
          .where(eq(users.referralCode, rawRef))
          .limit(1);
        const referrer = referrerRows[0];
        if (referrer && referrer.id !== user.id) {
          const settingsRow = await db
            .select()
            .from(botSettings)
            .where(eq(botSettings.key, "referral_reward_points"))
            .limit(1);
          const bonus = Number(settingsRow[0]?.value || REFERRAL_PER_INVITE);

          await db
            .update(users)
            .set({ referredByUserId: referrer.id })
            .where(eq(users.id, user.id));

          await db
            .update(users)
            .set({
              points: referrer.points + bonus,
              totalEarned: referrer.totalEarned + bonus,
              referralCount: referrer.referralCount + 1,
              updatedAt: new Date(),
            })
            .where(eq(users.id, referrer.id));

          await db
            .update(users)
            .set({
              points: user.points + bonus,
              totalEarned: user.totalEarned + bonus,
              updatedAt: new Date(),
            })
            .where(eq(users.id, user.id));

          user.points += bonus;
          user.totalEarned += bonus;

          await db.insert(miningHistory).values([
            {
              userId: referrer.id,
              type: "referral",
              amount: bonus,
              description: `Referral reward for inviting ${user.firstName}`,
              descriptionFa: `پاداش دعوت دوست (${user.firstName})`,
            },
            {
              userId: user.id,
              type: "referral",
              amount: bonus,
              description: `Welcome referral bonus via ${referrer.firstName}`,
              descriptionFa: `پاداش ورود با لینک دعوت ${referrer.firstName}`,
            },
          ]);

          await db.insert(notifications).values({
            title: "New Referral Joined!",
            titleFa: "دعوت جدید ثبت شد!",
            message: `${user.firstName} joined using your Telegram referral link. You earned +${bonus.toLocaleString()} points!`,
            messageFa: `${user.firstName} از طریق لینک دعوت شما به امپراتوری پیوست و شما +${bonus.toLocaleString()} امتیاز دریافت کردید!`,
            targetUserId: referrer.id,
            sentViaTelegram: true,
            telegramSuccessCount: 0,
            createdBy: "referral_system",
          });

          // Send real Telegram Bot notification to referrer
          await sendTelegramMessage(
            referrer.telegramId,
            `🎉 <b>دعوت جدید در Airdrop Empire!</b>\n\nکاربر <b>${user.firstName}</b> از طریق لینک شما وارد مینی‌اپ شد.\n💰 پاداش شما: <b>+${bonus.toLocaleString()} امتیاز</b>`
          ).catch(() => null);
        }
      }
    }

    await createSessionCookie(user.id, user.telegramId);
    const [{ count: higherCount }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(gt(users.totalEarned, user.totalEarned));
    const rank = (higherCount ?? 0) + 1;

    return NextResponse.json({
      ok: true,
      isNewUser,
      verifiedViaTelegram: true,
      user: serializeUser(user, rank),
      isAdmin: await hasAdminAccess(user),
    });
  } catch (err) {
    console.error("POST /api/auth/telegram error:", err);
    return NextResponse.json(
      { ok: false, error: "Telegram authentication failed" },
      { status: 500 }
    );
  }
}
