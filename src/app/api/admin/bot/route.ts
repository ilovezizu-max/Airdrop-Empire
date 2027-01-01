import { NextResponse } from "next/server";
import { db } from "@/db";
import { botSettings, notifications, users } from "@/db/schema";
import { eq, isNull, or } from "drizzle-orm";
import { getAuthenticatedUser, hasAdminAccess } from "@/lib/auth";
import {
  getBotInfo,
  getMaskedBotToken,
  getWebhookInfo,
  isBotTokenConfigured,
  isRealTelegramUserId,
  sendTelegramMessage,
  setBotCommands,
  setChatMenuButton,
  setWebhook,
} from "@/lib/telegram";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getAuthenticatedUser();
    if (!(await hasAdminAccess(user))) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 403 });
    }

    const [botMe, webhook] = isBotTokenConfigured()
      ? await Promise.all([getBotInfo(), getWebhookInfo()])
      : [null, null];

    return NextResponse.json({
      ok: true,
      tokenConfigured: isBotTokenConfigured(),
      maskedToken: getMaskedBotToken(),
      botInfo: botMe?.ok ? botMe.result : null,
      webhook: webhook?.ok ? webhook.result : null,
    });
  } catch (err) {
    console.error("GET /api/admin/bot error:", err);
    return NextResponse.json(
      { ok: false, error: "Bot diagnostics failed" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUser();
    if (!(await hasAdminAccess(user))) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 403 });
    }

    const body = (await request.json()) as {
      action?: string;
      appUrl?: string;
      title?: string;
      titleFa?: string;
      message?: string;
      messageFa?: string;
      targetUserId?: number | null;
      alsoSendTelegram?: boolean;
      testChatId?: string;
      referralRewardPoints?: number;
      dailyBaseReward?: number;
      channelUrl?: string;
      webappUrl?: string;
      miningSessionHours?: number;
      maintenanceActive?: boolean;
      maintenanceTitle?: string;
      maintenanceText?: string;
      maintenanceChannelUrl?: string;
      maintenanceButtonText?: string;
      miningRewards?: number[];
      dailyRewards?: number[];
      paymentAmountTon?: string;
      paymentAddress?: string;
      paymentEnabled?: boolean;
      miningEnabled?: boolean;
      dailyEnabled?: boolean;
      leagueNames?: string[];
      leagueMinPoints?: number[];
    };

    // 1. SETUP WEBHOOK + MINI APP MENU BUTTON + BOT COMMANDS
    if (body.action === "setup_webhook") {
      const origin =
        body.appUrl?.trim().replace(/\/$/, "") ||
        (request.headers.get("x-forwarded-host")
          ? `https://${request.headers.get("x-forwarded-host")}`
          : "http://localhost:3000");

      const webhookUrl = `${origin}/api/telegram/webhook`;
      const isHttpsPublic = origin.startsWith("https://") && !origin.includes("localhost");

      const results: Record<string, unknown> = { webhookUrl, appUrl: origin };

      if (isHttpsPublic) {
        const [whRes, menuRes, cmdRes] = await Promise.all([
          setWebhook(webhookUrl),
          setChatMenuButton(origin),
          setBotCommands(),
        ]);
        results.webhookResult = whRes;
        results.menuButtonResult = menuRes;
        results.commandsResult = cmdRes;

        if (whRes.ok) {
          await db
            .insert(botSettings)
            .values({ key: "webapp_url", value: origin, updatedAt: new Date() })
            .onConflictDoUpdate({
              target: botSettings.key,
              set: { value: origin, updatedAt: new Date() },
            });
        }

        return NextResponse.json({
          ok: whRes.ok,
          results,
          messageEn: whRes.ok
            ? "Telegram Webhook, Mini App Menu Button & Bot Commands configured live!"
            : `Telegram API responded: ${whRes.description}`,
          messageFa: whRes.ok
            ? "وب‌هوک تلگرام، دکمه منوی Mini App و دستورات ربات با موفقیت تنظیم شدند!"
            : `پاسخ تلگرام: ${whRes.description}`,
        });
      } else {
        // Still set bot commands so /start, /mine, /airdrops, /ref work immediately with polling/existing webhook
        const cmdRes = await setBotCommands();
        return NextResponse.json({
          ok: true,
          partial: true,
          results: { commandsResult: cmdRes, webhookUrl },
          messageEn:
            "Bot commands registered! Deploy to an HTTPS domain (or tunnel) to finalize Telegram Webhook URL registration.",
          messageFa:
            "دستورات ربات ثبت شد! برای فعال‌سازی Webhook عمومی تلگرام، دامنه HTTPS را در فیلد آدرس وارد کنید.",
        });
      }
    }

    // 2. SEND REAL NOTIFICATION (DATABASE + LIVE TELEGRAM BOT API)
    if (body.action === "send_notification") {
      const title = body.title?.trim() || "Airdrop Empire Alert";
      const titleFa = body.titleFa?.trim() || title;
      const message = body.message?.trim() || "";
      const messageFa = body.messageFa?.trim() || message;

      if (!message && !messageFa) {
        return NextResponse.json(
          { ok: false, error: "Notification message is required" },
          { status: 400 }
        );
      }

      const allUsers = body.targetUserId
        ? await db.select().from(users).where(eq(users.id, body.targetUserId))
        : await db.select().from(users).where(eq(users.isBanned, false));

      let telegramSentCount = 0;
      let telegramFailedCount = 0;

      if (body.alsoSendTelegram !== false) {
        const settingsRow = await db
          .select()
          .from(botSettings)
          .where(eq(botSettings.key, "webapp_url"))
          .limit(1);
        const webAppUrl = settingsRow[0]?.value?.trim();

        for (const recipient of allUsers) {
          if (isRealTelegramUserId(recipient.telegramId)) {
            const res = await sendTelegramMessage(
              recipient.telegramId,
              `📢 <b>${titleFa}</b>\n\n${messageFa}`,
              webAppUrl?.startsWith("https://")
                ? {
                    inline_keyboard: [
                      [
                        {
                          text: "🚀 باز کردن Airdrop Empire",
                          url: webAppUrl,
                        },
                      ],
                    ],
                  }
                : undefined
            );
            if (res.ok) telegramSentCount += 1;
            else telegramFailedCount += 1;
          }
        }
      }

      const [created] = await db
        .insert(notifications)
        .values({
          title,
          titleFa,
          message: message || messageFa,
          messageFa: messageFa || message,
          targetUserId: body.targetUserId ?? null,
          sentViaTelegram: telegramSentCount > 0,
          telegramSuccessCount: telegramSentCount,
          createdBy: user?.username || user?.firstName || "admin",
        })
        .returning();

      return NextResponse.json({
        ok: true,
        notification: created,
        telegramSentCount,
        telegramFailedCount,
        messageEn: `Notification saved (${allUsers.length} users). Telegram Bot delivered: ${telegramSentCount}.`,
        messageFa: `اعلان ثبت شد (${allUsers.length} کاربر). ارسال موفق از طریق ربات تلگرام: ${telegramSentCount}.`,
      });
    }

    // 3. TEST REAL BOT CONNECTION & OPTIONAL TEST PING
    if (body.action === "test_ping") {
      const botMe = await getBotInfo();
      const webhook = await getWebhookInfo();
      let directSend = null;
      if (body.testChatId?.trim()) {
        directSend = await sendTelegramMessage(
          body.testChatId.trim(),
          `✅ <b>تست اتصال موفق Airdrop Empire!</b>\nربات <b>@${botMe.result?.username || "bot"}</b> به صورت مستقیم و واقعی به سرور متصل است.`
        );
      }
      return NextResponse.json({
        ok: botMe.ok,
        botInfo: botMe.result ?? null,
        botError: botMe.ok ? null : botMe.description,
        webhook: webhook.result ?? null,
        directSend,
      });
    }

    // 4. UPDATE PLATFORM SETTINGS
    if (body.action === "update_settings") {
      const entries: [string, string][] = [];
      if (typeof body.referralRewardPoints === "number") {
        entries.push(["referral_reward_points", String(Math.max(100, Math.round(body.referralRewardPoints)))]);
      }
      if (typeof body.dailyBaseReward === "number") {
        entries.push(["daily_base_reward", String(Math.max(100, Math.round(body.dailyBaseReward)))]);
      }
      if (typeof body.channelUrl === "string" && body.channelUrl.trim()) {
        entries.push(["channel_url", body.channelUrl.trim()]);
      }
      if (typeof body.webappUrl === "string") {
        entries.push(["webapp_url", body.webappUrl.trim()]);
      }
      if (typeof body.miningSessionHours === "number") {
        entries.push(["mining_session_hours", String(Math.max(1, Math.min(12, Math.round(body.miningSessionHours))))]);
      }
      if (Array.isArray(body.miningRewards)) {
        const cleaned = body.miningRewards
          .map((n) => Math.max(0, Math.round(Number(n) || 0)))
          .slice(0, 10);
        if (cleaned.length > 0) entries.push(["mining_rewards", JSON.stringify(cleaned)]);
      }
      if (Array.isArray(body.dailyRewards)) {
        const cleaned = body.dailyRewards
          .map((n) => Math.max(0, Math.round(Number(n) || 0)))
          .slice(0, 7);
        if (cleaned.length > 0) entries.push(["daily_rewards", JSON.stringify(cleaned)]);
      }
      if (typeof body.paymentAmountTon === "string" && body.paymentAmountTon.trim()) {
        entries.push(["payment_amount_ton", body.paymentAmountTon.trim()]);
      }
      if (typeof body.paymentAddress === "string" && body.paymentAddress.trim()) {
        entries.push(["payment_address", body.paymentAddress.trim()]);
      }
      if (typeof body.paymentEnabled === "boolean") {
        entries.push(["payment_enabled", body.paymentEnabled ? "on" : "off"]);
      }
      if (typeof body.miningEnabled === "boolean") {
        entries.push(["mining_enabled", body.miningEnabled ? "on" : "off"]);
      }
      if (typeof body.dailyEnabled === "boolean") {
        entries.push(["daily_enabled", body.dailyEnabled ? "on" : "off"]);
      }
      if (Array.isArray(body.leagueNames)) {
        const cleaned = body.leagueNames
          .map((n) => String(n || "").trim())
          .filter(Boolean)
          .slice(0, 10);
        if (cleaned.length > 0) entries.push(["league_names", JSON.stringify(cleaned)]);
      }
      if (Array.isArray(body.leagueMinPoints)) {
        const cleaned = body.leagueMinPoints
          .map((n) => Math.max(0, Math.round(Number(n) || 0)))
          .slice(0, 10);
        if (cleaned.length > 0) entries.push(["league_min_points", JSON.stringify(cleaned)]);
      }

      for (const [key, value] of entries) {
        await db
          .insert(botSettings)
          .values({ key, value, updatedAt: new Date() })
          .onConflictDoUpdate({
            target: botSettings.key,
            set: { value, updatedAt: new Date() },
          });
      }

      return NextResponse.json({
        ok: true,
        messageEn: "Platform & bot settings saved.",
        messageFa: "تنظیمات پلتفرم و ربات ذخیره شد.",
      });
    }

    // 5. MAINTENANCE MODE TOGGLE & TEXT
    if (body.action === "maintenance") {
      const { setMaintenanceMode, updateMaintenanceText } = await import(
        "@/lib/maintenance"
      );
      if (typeof body.maintenanceActive === "boolean") {
        await setMaintenanceMode(body.maintenanceActive);
      }
      await updateMaintenanceText({
        title: typeof body.maintenanceTitle === "string" ? body.maintenanceTitle : undefined,
        text: typeof body.maintenanceText === "string" ? body.maintenanceText : undefined,
        channelUrl: typeof body.maintenanceChannelUrl === "string" ? body.maintenanceChannelUrl : undefined,
        buttonText: typeof body.maintenanceButtonText === "string" ? body.maintenanceButtonText : undefined,
      });
      return NextResponse.json({
        ok: true,
        messageEn: "Maintenance settings saved.",
        messageFa: "تنظیمات حالت تعمیرات ذخیره شد.",
      });
    }

    // Keep unused import check clean
    void or;
    void isNull;

    return NextResponse.json({ ok: false, error: "Unknown bot action" }, { status: 400 });
  } catch (err) {
    console.error("POST /api/admin/bot error:", err);
    return NextResponse.json(
      { ok: false, error: "Bot operation failed" },
      { status: 500 }
    );
  }
}
