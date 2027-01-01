import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  botSettings,
  miningHistory,
  missions,
  notifications,
  userMissions,
  users,
} from "@/db/schema";
import { and, eq, isNull, or } from "drizzle-orm";
import { ensureSeeded } from "@/lib/seed";
import {
  CHANNEL_USERNAME,
  CHANNEL_URL,
  generateReferralCode,
  GROUP_USERNAME,
  GROUP_URL,
  JOIN_CHANNEL_REWARD,
  JOIN_GROUP_REWARD,
  REFERRAL_PER_INVITE,
  serializeUser,
  WELCOME_BONUS,
} from "@/lib/game-logic";
import {
  answerCallbackQuery,
  getBotInfo,
  getChatMember,
  getWebhookSecret,
  isChatMemberStatus,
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

async function findUserByTelegramId(telegramIdStr: string) {
  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.telegramId, telegramIdStr))
    .limit(1);
  return existing ?? null;
}

async function verifyJoin(
  userId: number,
  telegramIdStr: string,
  missionType: string,
  chatUsername: string,
  reward: number,
  missionTitleFa: string
): Promise<{ ok: boolean; message: string }> {
  const [mission] = await db
    .select()
    .from(missions)
    .where(eq(missions.type, missionType))
    .limit(1);
  if (!mission) {
    return { ok: false, message: "مأموریت یافت نشد" };
  }

  const [existing] = await db
    .select()
    .from(userMissions)
    .where(
      and(
        eq(userMissions.userId, userId),
        eq(userMissions.missionId, mission.id)
      )
    )
    .limit(1);
  if (existing?.status === "claimed") {
    return { ok: false, message: "شما قبلاً این مأموریت را کامل کرده‌اید ✅" };
  }

  // Real membership check via Telegram Bot API (bot must be admin in the chat)
  const memberRes = await getChatMember(`@${chatUsername}`, telegramIdStr);
  if (!memberRes.ok || !isChatMemberStatus(memberRes.result?.status)) {
    return {
      ok: false,
      message: "هنوز عضو نشده‌اید! اول روی دکمه عضویت بزنید و عضو شوید، بعد دوباره تأیید کنید.",
    };
  }

  const now = new Date();
  if (existing) {
    await db
      .update(userMissions)
      .set({ status: "claimed", progress: mission.targetCount, completedAt: now, claimedAt: now })
      .where(eq(userMissions.id, existing.id));
  } else {
    await db.insert(userMissions).values({
      userId,
      missionId: mission.id,
      status: "claimed",
      progress: mission.targetCount,
      completedAt: now,
      claimedAt: now,
    });
  }

  const [target] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  await db
    .update(users)
    .set({
      points: target.points + reward,
      totalEarned: target.totalEarned + reward,
      updatedAt: now,
    })
    .where(eq(users.id, userId));

  await db.insert(miningHistory).values({
    userId,
    type: "mission",
    amount: reward,
    description: `Joined reward: ${mission.title}`,
    descriptionFa: `پاداش عضویت: ${missionTitleFa}`,
  });

  return { ok: true, message: `تبریک! +${reward.toLocaleString()} توکن TED دریافت کردید 🎉` };
}

export async function POST(request: Request) {
  try {
    await ensureSeeded();

    const providedSecret = request.headers.get("x-telegram-bot-api-secret-token");
    const expectedSecret = getWebhookSecret();
    if (providedSecret && expectedSecret && providedSecret !== expectedSecret) {
      return NextResponse.json({ ok: false, error: "Invalid secret token" }, { status: 403 });
    }

    const update = (await request.json()) as TelegramUpdate;
    const miniAppBaseUrl = await resolveMiniAppUrl(request);
    const botRes = await getBotInfo().catch(() => null);
    const botUsername = botRes?.ok ? botRes.result?.username : undefined;

    const webAppButtonMarkup = {
      inline_keyboard: [
        [
          {
            text: "🚀 باز کردن TED Token Mini App",
            url: miniAppBaseUrl,
          },
        ],
        [
          { text: "⛏ وضعیت استخراج", callback_data: "check_mine" },
          { text: "👥 لینک دعوت من", callback_data: "my_ref" },
        ],
      ],
    };

    // ── Inline callback buttons ─────────────────────────────────────────────
    if (update.callback_query) {
      const cq = update.callback_query;
      const chatId = cq.message?.chat.id ?? cq.from.id;
      const telegramIdStr = String(cq.from.id);
      const user = await findUserByTelegramId(telegramIdStr);

      if (cq.data === "check_mine" && user) {
        const serialized = serializeUser(user);
        await answerCallbackQuery(cq.id, "وضعیت استخراج آماده شد!");
        await sendTelegramMessage(
          chatId,
          `⛏ <b>وضعیت استخراج TED Token</b>\n\n` +
            `💎 موجودی: <b>${serialized.points.toLocaleString()} TED</b>\n` +
            `⚡️ سرعت استخراج: <b>${serialized.miningReward} TED / 12h</b>\n` +
            `🏆 سطح: <b>${serialized.levelNameFa} (سطح ${serialized.miningLevel})</b>\n` +
            `👥 دعوت‌ها: <b>${serialized.referralCount}</b>`,
          webAppButtonMarkup
        );
      } else if (cq.data === "my_ref" && user) {
        const refLink = botUsername
          ? `https://t.me/${botUsername}?start=ref_${user.referralCode}`
          : `کد دعوت شما: ${user.referralCode}`;
        await answerCallbackQuery(cq.id, "لینک دعوت آماده شد!");
        await sendTelegramMessage(
          chatId,
          `👥 <b>دعوت دوستان TED Token</b>\n\n` +
            `🔑 کد دعوت: <code>${user.referralCode}</code>\n` +
            `🔗 لینک دعوت:\n${refLink}\n\n` +
            `به ازای هر دوست: <b>+${REFERRAL_PER_INVITE.toLocaleString()} توکن TED</b>`,
          webAppButtonMarkup
        );
      } else if (cq.data === "verify_channel" && user) {
        const res = await verifyJoin(
          user.id,
          telegramIdStr,
          "telegram_channel",
          CHANNEL_USERNAME,
          JOIN_CHANNEL_REWARD,
          "عضویت در کانال"
        );
        await answerCallbackQuery(cq.id, res.message);
        await sendTelegramMessage(chatId, res.ok ? `✅ ${res.message}` : `❌ ${res.message}`, webAppButtonMarkup);
      } else if (cq.data === "verify_group" && user) {
        const res = await verifyJoin(
          user.id,
          telegramIdStr,
          "telegram_group",
          GROUP_USERNAME,
          JOIN_GROUP_REWARD,
          "عضویت در گروه"
        );
        await answerCallbackQuery(cq.id, res.message);
        await sendTelegramMessage(chatId, res.ok ? `✅ ${res.message}` : `❌ ${res.message}`, webAppButtonMarkup);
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

    let user = await findUserByTelegramId(telegramIdStr);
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
          points: WELCOME_BONUS,
          totalEarned: WELCOME_BONUS,
          authSource: "telegram_webapp",
        })
        .returning();
      user = created;

      await db.insert(miningHistory).values({
        userId: user.id,
        type: "signup",
        amount: WELCOME_BONUS,
        description: "Telegram Bot /start Registration Bonus",
        descriptionFa: "پاداش شروع و ثبت‌نام خودکار از طریق ربات تلگرام",
      });
    }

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
              })
              .where(eq(users.id, referrer.id));
            await db
              .update(users)
              .set({
                points: user.points + WELCOME_BONUS,
                totalEarned: user.totalEarned + WELCOME_BONUS,
              })
              .where(eq(users.id, user.id));

            user.points += WELCOME_BONUS;
            refMsg = `\n🎁 <b>پاداش دعوت:</b> +${WELCOME_BONUS.toLocaleString()} توکن TED به حساب شما اضافه شد!`;

            await db.insert(notifications).values({
              title: "Referral Joined via Telegram Bot",
              titleFa: "عضویت جدید با لینک دعوت تلگرام",
              message: `${user.firstName} started the bot with your referral link (+${bonus.toLocaleString()} TED).`,
              messageFa: `${user.firstName} با لینک دعوت شما ربات را استارت کرد (+${bonus.toLocaleString()} توکن TED).`,
              targetUserId: referrer.id,
              sentViaTelegram: true,
            });

            await sendTelegramMessage(
              referrer.telegramId,
              `🎉 <b>دعوت جدید ثبت شد!</b>\nکاربر <b>${user.firstName}</b> با لینک شما وارد ربات TED Token شد.\n💰 پاداش شما: <b>+${bonus.toLocaleString()} توکن TED</b>`
            ).catch(() => null);
          }
        }
      }

      await sendTelegramMessage(
        msg.chat.id,
        `👑 <b>به TED Token خوش آمدید!</b>\n\n` +
          `سلام <b>${user.firstName}</b> عزیز!\n` +
          `اکانت تلگرام شما به صورت خودکار شناسایی و متصل شد — بدون نیاز به ثبت‌نام جداگانه.\n\n` +
          `💎 موجودی فعلی: <b>${user.points.toLocaleString()} TED</b>` +
          refMsg +
          `\n\n👇 برای ورود به مینی‌اپ و استخراج توکن روی دکمه زیر کلیک کنید:`,
        {
          inline_keyboard: [
            ...(botUsername && miniAppBaseUrl.startsWith("https://")
              ? [
                  [
                    {
                      text: "💎 ورود به TED Token Mini App",
                      web_app: { url: miniAppBaseUrl },
                    },
                  ],
                ]
              : [
                  [
                    {
                      text: "💎 ورود به TED Token",
                      url: miniAppBaseUrl,
                    },
                  ],
                ]),
            [
              { text: "📢 عضویت در کانال (+1000)", url: CHANNEL_URL },
              { text: "👥 عضویت در گروه (+1000)", url: GROUP_URL },
            ],
            [
              { text: "✅ تأیید عضویت کانال", callback_data: "verify_channel" },
              { text: "✅ تأیید عضویت گروه", callback_data: "verify_group" },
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
        `⛏ <b>وضعیت استخراج و حساب TED Token</b>\n\n` +
          `💎 موجودی: <b>${serialized.points.toLocaleString()} TED</b>\n` +
          `⚡️ سرعت استخراج: <b>${serialized.miningReward} TED / 12h</b>\n` +
          `🏆 سطح: <b>${serialized.levelNameFa} (سطح ${serialized.miningLevel})</b>\n` +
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
        `👥 <b>سیستم دعوت دوستان TED Token</b>\n\n` +
          `🔑 کد دعوت اختصاصی: <code>${user.referralCode}</code>\n` +
          `🔗 لینک دعوت تلگرام:\n${refLink}\n\n` +
          `به ازای هر دوست: <b>+${REFERRAL_PER_INVITE.toLocaleString()} توکن TED</b>`,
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
        `ℹ️ <b>راهنمای دستورات ربات TED Token</b>\n\n` +
          `/start — شروع ربات و ورود خودکار به Mini App\n` +
          `/mine — مشاهده سرعت استخراج و سطح\n` +
          `/balance — نمایش موجودی و رتبه کاربری\n` +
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
