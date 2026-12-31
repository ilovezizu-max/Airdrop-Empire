import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  airdrops,
  botSettings,
  miningHistory,
  notifications,
  users,
} from "@/db/schema";
import { desc, eq, isNull, or } from "drizzle-orm";
import { ensureSeeded } from "@/lib/seed";
import { generateReferralCode, serializeUser } from "@/lib/game-logic";
import {
  answerCallbackQuery,
  getBotInfo,
  getWebhookSecret,
  sendTelegramMessage,
} from "@/lib/telegram";

export const dynamic = "force-dynamic";

interface TelegramUpdate {
  message?: {
    chat: { id: number; first_name?: string; last_name?: string; username?: string };
    from?: {
      id: number;
      first_name?: string;
      last_name?: string;
      username?: string;
      language_code?: string;
    };
    text?: string;
  };
  callback_query?: {
    id: string;
    from: { id: number; first_name?: string };
    message?: { chat: { id: number } };
    data?: string;
  };
}

async function resolveMiniAppUrl(request: Request): Promise<string> {
  const setting = await db
    .select()
    .from(botSettings)
    .where(eq(botSettings.key, "webapp_url"))
    .limit(1);
  if (setting[0]?.value?.startsWith("https://")) {
    return setting[0].value;
  }
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") || "https";
  if (host && !host.includes("localhost") && !host.includes("127.0.0.1")) {
    return `${proto}://${host}`;
  }
  return "https://t.me";
}

export async function POST(request: Request) {
  try {
    await ensureSeeded();

    // Verify webhook secret header if present
    const providedSecret = request.headers.get("x-telegram-bot-api-secret-token");
    const expectedSecret = getWebhookSecret();
    if (providedSecret && expectedSecret && providedSecret !== expectedSecret) {
      return NextResponse.json({ ok: false, error: "Invalid secret token" }, { status: 403 });
    }

    const update = (await request.json()) as TelegramUpdate;
    const miniAppBaseUrl = await resolveMiniAppUrl(request);
    const botRes = await getBotInfo().catch(() => null);
    const botUsername = botRes?.ok ? botRes.result?.username : undefined;

    // Handle inline callback buttons
    if (update.callback_query) {
      const cq = update.callback_query;
      const chatId = cq.message?.chat.id ?? cq.from.id;
      if (cq.data === "open_airdrops") {
        const topDrops = await db
          .select()
          .from(airdrops)
          .orderBy(desc(airdrops.featured))
          .limit(4);
        const listText = topDrops
          .map(
            (a) =>
              `🪂 <b>${a.nameFa}</b> (${a.estimatedReward})\n🔗 <a href="${a.officialUrl}">لینک رسمی پروژه</a>`
          )
          .join("\n\n");
        await answerCallbackQuery(cq.id, "ایردراپ‌های فعال آماده شد!");
        await sendTelegramMessage(
          chatId,
          `🔥 <b>برترین ایردراپ‌های فعال Airdrop Empire:</b>\n\n${listText}`,
          {
            inline_keyboard: [
              [{ text: "🚀 ورود به Mini App ایردراپ امپایر", url: miniAppBaseUrl }],
            ],
          }
        );
      } else {
        await answerCallbackQuery(cq.id, "درخواست ثبت شد!");
      }
      return NextResponse.json({ ok: true });
    }

    const msg = update.message;
    if (!msg || !msg.text) {
      return NextResponse.json({ ok: true });
    }

    const from: {
      id: number;
      first_name?: string;
      last_name?: string;
      username?: string;
      language_code?: string;
    } = msg.from ?? msg.chat;
    const telegramIdStr = String(from.id);
    const text = msg.text.trim();

    // Ensure Telegram user exists in PostgreSQL
    const [existing] = await db
      .select()
      .from(users)
      .where(eq(users.telegramId, telegramIdStr))
      .limit(1);

    let user = existing;
    if (!user) {
      const [created] = await db
        .insert(users)
        .values({
          telegramId: telegramIdStr,
          username: from.username ?? null,
          firstName: from.first_name || "Telegram User",
          lastName: from.last_name ?? null,
          languageCode: from.language_code === "en" ? "en" : "fa",
          referralCode: generateReferralCode(telegramIdStr),
          points: 1500,
          totalEarned: 1500,
          miningRatePerHour: 240,
          authSource: "telegram_webapp",
        })
        .returning();
      user = created;

      await db.insert(miningHistory).values({
        userId: user.id,
        type: "signup",
        amount: 1500,
        description: "Telegram Bot /start Registration Bonus",
        descriptionFa: "پاداش شروع و ثبت‌نام خودکار از طریق ربات تلگرام",
      });
    }

    const webAppButtonMarkup = {
      inline_keyboard: [
        [
          {
            text: "🚀 باز کردن Airdrop Empire Mini App",
            url: miniAppBaseUrl,
          },
        ],
        [
          { text: "⛏ وضعیت استخراج", callback_data: "check_mine" },
          { text: "🪂 ایردراپ‌های برتر", callback_data: "open_airdrops" },
        ],
      ],
    };

    if (text.startsWith("/start")) {
      const parts = text.split(/\s+/);
      const payload = parts[1]?.trim();
      let refMsg = "";

      if (payload && payload.startsWith("ref_") && !user.referredByUserId) {
        const code = payload.replace(/^ref_/, "").toUpperCase();
        if (code !== user.referralCode) {
          const [referrer] = await db
            .select()
            .from(users)
            .where(eq(users.referralCode, code))
            .limit(1);
          if (referrer) {
            const settingsRow = await db
              .select()
              .from(botSettings)
              .where(eq(botSettings.key, "referral_reward_points"))
              .limit(1);
            const bonus = Number(settingsRow[0]?.value || 2500);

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
              })
              .where(eq(users.id, referrer.id));
            await db
              .update(users)
              .set({
                points: user.points + bonus,
                totalEarned: user.totalEarned + bonus,
              })
              .where(eq(users.id, user.id));

            user.points += bonus;
            refMsg = `\n🎁 <b>پاداش دعوت دوستان:</b> +${bonus.toLocaleString()} امتیاز به حساب شما اضافه شد!`;

            await db.insert(notifications).values({
              title: "Referral Joined via Telegram Bot",
              titleFa: "عضویت جدید با لینک دعوت تلگرام",
              message: `${user.firstName} started the bot with your referral link (+${bonus.toLocaleString()} PTS).`,
              messageFa: `${user.firstName} با لینک دعوت شما ربات را استارت کرد (+${bonus.toLocaleString()} امتیاز).`,
              targetUserId: referrer.id,
              sentViaTelegram: true,
            });

            await sendTelegramMessage(
              referrer.telegramId,
              `🎉 <b>دعوت جدید ثبت شد!</b>\nکاربر <b>${user.firstName}</b> با لینک شما وارد ربات Airdrop Empire شد.\n💰 پاداش شما: <b>+${bonus.toLocaleString()} امتیاز</b>`
            ).catch(() => null);
          }
        }
      }

      await sendTelegramMessage(
        msg.chat.id,
        `👑 <b>به AIRDROP EMPIRE TELEGRAM خوش آمدید!</b>\n\n` +
          `سلام <b>${user.firstName}</b> عزیز!\n` +
          `اکانت تلگرام شما به صورت خودکار شناسایی و متصل شد — بدون نیاز به ثبت‌نام جداگانه.\n\n` +
          `💎 موجودی فعلی: <b>${user.points.toLocaleString()} امتیاز</b>\n` +
          `⛏ سرعت استخراج: <b>${user.miningRatePerHour} امتیاز/ساعت</b>` +
          refMsg +
          `\n\n👇 برای ورود به مینی‌اپ، استخراج امتیاز و شرکت در ایردراپ‌ها روی دکمه زیر کلیک کنید:`,
        {
          inline_keyboard: [
            ...(botUsername && miniAppBaseUrl.startsWith("https://")
              ? [
                  [
                    {
                      text: "💎 ورود به Airdrop Empire Mini App",
                      web_app: { url: miniAppBaseUrl },
                    },
                  ],
                ]
              : [
                  [
                    {
                      text: "💎 ورود به Airdrop Empire",
                      url: miniAppBaseUrl,
                    },
                  ],
                ]),
            [
              { text: "🪂 لیست ایردراپ‌های فعال", callback_data: "open_airdrops" },
              { text: "👥 لینک دعوت من", callback_data: "my_ref" },
            ],
          ],
        }
      );
      return NextResponse.json({ ok: true });
    }

    if (text.startsWith("/mine") || text.startsWith("/balance")) {
      const serialized = serializeUser(user);
      await sendTelegramMessage(
        msg.chat.id,
        `⛏ <b>وضعیت استخراج و حساب Airdrop Empire</b>\n\n` +
          `💎 موجودی امتیاز: <b>${serialized.points.toLocaleString()} PTS</b>\n` +
          `⚡️ سرعت استخراج: <b>${serialized.miningRatePerHour} PTS/hr</b>\n` +
          `🔋 انرژی فعلی: <b>${serialized.energy} / ${serialized.maxEnergy}</b>\n` +
          `🏆 سطح استخراج: <b>سطح ${serialized.miningLevel} (${serialized.levelNameFa})</b>\n` +
          `👥 تعداد دعوت‌ها: <b>${serialized.referralCount}</b>`,
        webAppButtonMarkup
      );
      return NextResponse.json({ ok: true });
    }

    if (text.startsWith("/ref")) {
      const refLink = botUsername
        ? `https://t.me/${botUsername}?start=ref_${user.referralCode}`
        : `کد دعوت شما: ${user.referralCode}`;
      await sendTelegramMessage(
        msg.chat.id,
        `👥 <b>سیستم دعوت دوستان Airdrop Empire</b>\n\n` +
          `🔑 کد دعوت اختصاصی: <code>${user.referralCode}</code>\n` +
          `🔗 لینک دعوت تلگرام:\n${refLink}\n\n` +
          `با دعوت هر دوست، هر دو نفر پاداش امتیاز واقعی دریافت می‌کنید!`,
        webAppButtonMarkup
      );
      return NextResponse.json({ ok: true });
    }

    if (text.startsWith("/airdrops")) {
      const topDrops = await db
        .select()
        .from(airdrops)
        .orderBy(desc(airdrops.featured))
        .limit(5);
      const bodyText = topDrops
        .map(
          (a, idx) =>
            `${idx + 1}. <b>${a.nameFa}</b>\n   💰 پاداش احتمالی: ${a.estimatedReward} | 🏷 امتیاز: +${a.rewardPoints}`
        )
        .join("\n\n");
      await sendTelegramMessage(
        msg.chat.id,
        `🪂 <b>ایردراپ‌های فعال و تأییدشده:</b>\n\n${bodyText}`,
        webAppButtonMarkup
      );
      return NextResponse.json({ ok: true });
    }

    if (text.startsWith("/help") || text.startsWith("/admin")) {
      const notifCount = await db
        .select()
        .from(notifications)
        .where(or(isNull(notifications.targetUserId), eq(notifications.targetUserId, user.id)));
      await sendTelegramMessage(
        msg.chat.id,
        `ℹ️ <b>راهنمای دستورات ربات Airdrop Empire</b>\n\n` +
          `/start — شروع ربات و ورود خودکار به Mini App\n` +
          `/mine — مشاهده سرعت استخراج و انرژی\n` +
          `/balance — نمایش موجودی و رتبه کاربری\n` +
          `/airdrops — مشاهده ۵ ایردراپ برتر فعال\n` +
          `/ref — دریافت لینک دعوت اختصاصی تلگرام\n` +
          `/help — راهنمای کامل (اعلان‌های سیستم: ${notifCount.length})`,
        webAppButtonMarkup
      );
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("POST /api/telegram/webhook error:", err);
    return NextResponse.json({ ok: true });
  }
}
