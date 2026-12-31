import { NextResponse } from "next/server";
import { db } from "@/db";
import { botSettings, miningHistory, notifications, users } from "@/db/schema";
import { desc, eq, gt, sql } from "drizzle-orm";
import { ensureSeeded } from "@/lib/seed";
import { getOrCreateSessionUser } from "@/lib/auth";
import {
  getReferralTier,
  REFERRAL_TIERS,
  serializeUser,
} from "@/lib/game-logic";
import { getBotInfo, sendTelegramMessage } from "@/lib/telegram";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    const user = await getOrCreateSessionUser(request);

    const [invitedUsers, topReferrers, botRes, settingsRows, [{ higherCount }]] =
      await Promise.all([
        db
          .select({
            id: users.id,
            firstName: users.firstName,
            lastName: users.lastName,
            username: users.username,
            miningLevel: users.miningLevel,
            totalEarned: users.totalEarned,
            authSource: users.authSource,
            createdAt: users.createdAt,
          })
          .from(users)
          .where(eq(users.referredByUserId, user.id))
          .orderBy(desc(users.createdAt)),
        db
          .select({
            id: users.id,
            firstName: users.firstName,
            lastName: users.lastName,
            username: users.username,
            photoUrl: users.photoUrl,
            referralCount: users.referralCount,
            totalEarned: users.totalEarned,
            miningLevel: users.miningLevel,
          })
          .from(users)
          .where(eq(users.isBanned, false))
          .orderBy(desc(users.referralCount), desc(users.totalEarned))
          .limit(15),
        getBotInfo().catch(() => null),
        db.select().from(botSettings),
        db
          .select({ higherCount: sql<number>`count(*)::int` })
          .from(users)
          .where(gt(users.totalEarned, user.totalEarned)),
      ]);

    const settingsMap = Object.fromEntries(settingsRows.map((s) => [s.key, s.value]));
    const rewardPerInvite = Number(settingsMap.referral_reward_points || 2500);
    const botUsername = botRes?.ok ? botRes.result?.username ?? null : null;

    const origin =
      request.headers.get("origin") ||
      request.headers.get("x-forwarded-host")
        ? `https://${request.headers.get("x-forwarded-host")}`
        : "http://localhost:3000";

    const appUrl =
      request.headers.get("x-forwarded-proto") && request.headers.get("x-forwarded-host")
        ? `${request.headers.get("x-forwarded-proto")}://${request.headers.get("x-forwarded-host")}`
        : origin;

    const telegramBotLink = botUsername
      ? `https://t.me/${botUsername}?start=ref_${user.referralCode}`
      : `https://t.me/share/url?url=${encodeURIComponent(appUrl)}&text=${encodeURIComponent(`ref_${user.referralCode}`)}`;

    const miniAppDirectLink = botUsername
      ? `https://t.me/${botUsername}?startapp=ref_${user.referralCode}`
      : `${appUrl}?ref=${user.referralCode}`;

    const tierInfo = getReferralTier(user.referralCount);

    // Compute actual referral earnings from history or fallback calculation
    const refHistory = await db
      .select()
      .from(miningHistory)
      .where(eq(miningHistory.userId, user.id));
    const actualRefEarnings = refHistory
      .filter((h) => h.type === "referral" && h.amount > 0)
      .reduce((acc, h) => acc + h.amount, 0);

    return NextResponse.json({
      ok: true,
      user: serializeUser(user, (higherCount ?? 0) + 1),
      referralCode: user.referralCode,
      botUsername,
      telegramBotLink,
      miniAppDirectLink,
      rewardPerInvite,
      totalReferralEarnings: actualRefEarnings,
      tier: tierInfo,
      tiers: REFERRAL_TIERS,
      invitedUsers,
      leaderboard: topReferrers,
    });
  } catch (err) {
    console.error("GET /api/referrals error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load referral data" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const user = await getOrCreateSessionUser(request);
    const body = (await request.json()) as { referralCode?: string };
    const code = (body.referralCode || "")
      .replace(/^ref_/, "")
      .trim()
      .toUpperCase();

    if (!code) {
      return NextResponse.json(
        { ok: false, error: "Please enter a referral code / لطفاً کد دعوت را وارد کنید" },
        { status: 400 }
      );
    }

    if (user.referredByUserId) {
      return NextResponse.json(
        { ok: false, error: "You have already bound a referral code / قبلاً کد دعوت ثبت کرده‌اید" },
        { status: 400 }
      );
    }

    if (code === user.referralCode) {
      return NextResponse.json(
        { ok: false, error: "Cannot use your own referral code / نمی‌توانید کد دعوت خودتان را وارد کنید" },
        { status: 400 }
      );
    }

    const [referrer] = await db
      .select()
      .from(users)
      .where(eq(users.referralCode, code))
      .limit(1);

    if (!referrer) {
      return NextResponse.json(
        { ok: false, error: "Referral code not found / کد دعوت یافت نشد" },
        { status: 404 }
      );
    }

    const settingsRow = await db
      .select()
      .from(botSettings)
      .where(eq(botSettings.key, "referral_reward_points"))
      .limit(1);
    const bonus = Number(settingsRow[0]?.value || 2500);
    const now = new Date();

    await db
      .update(users)
      .set({ referredByUserId: referrer.id, updatedAt: now })
      .where(eq(users.id, user.id));

    const [updatedUser] = await db
      .update(users)
      .set({
        points: user.points + bonus,
        totalEarned: user.totalEarned + bonus,
        updatedAt: now,
      })
      .where(eq(users.id, user.id))
      .returning();

    await db
      .update(users)
      .set({
        points: referrer.points + bonus,
        totalEarned: referrer.totalEarned + bonus,
        referralCount: referrer.referralCount + 1,
        updatedAt: now,
      })
      .where(eq(users.id, referrer.id));

    await db.insert(miningHistory).values([
      {
        userId: user.id,
        type: "referral",
        amount: bonus,
        description: `Applied referral code from ${referrer.firstName}`,
        descriptionFa: `ثبت کد دعوت ${referrer.firstName}`,
      },
      {
        userId: referrer.id,
        type: "referral",
        amount: bonus,
        description: `Referral bonus: ${user.firstName} joined with your code`,
        descriptionFa: `پاداش دعوت: ${user.firstName} با کد شما عضو شد`,
      },
    ]);

    await db.insert(notifications).values({
      title: "New Referral Joined!",
      titleFa: "دعوت جدید ثبت شد!",
      message: `${user.firstName} entered your referral code ${code}. You earned +${bonus.toLocaleString()} PTS!`,
      messageFa: `${user.firstName} کد دعوت ${code} شما را وارد کرد. شما +${bonus.toLocaleString()} امتیاز دریافت کردید!`,
      targetUserId: referrer.id,
      sentViaTelegram: true,
      createdBy: "referral_system",
    });

    await sendTelegramMessage(
      referrer.telegramId,
      `🎉 <b>دعوت جدید در Airdrop Empire!</b>\n\nکاربر <b>${user.firstName}</b> کد دعوت شما را وارد کرد.\n💰 پاداش شما: <b>+${bonus.toLocaleString()} امتیاز</b>`
    ).catch(() => null);

    const [{ higherCount }] = await db
      .select({ higherCount: sql<number>`count(*)::int` })
      .from(users)
      .where(gt(users.totalEarned, updatedUser.totalEarned));

    return NextResponse.json({
      ok: true,
      bonusAwarded: bonus,
      referrerName: referrer.firstName,
      user: serializeUser(updatedUser, (higherCount ?? 0) + 1),
      messageEn: `Referral applied! Both you and ${referrer.firstName} received +${bonus.toLocaleString()} PTS!`,
      messageFa: `کد دعوت ثبت شد! شما و ${referrer.firstName} هر دو +${bonus.toLocaleString()} امتیاز دریافت کردید!`,
    });
  } catch (err) {
    console.error("POST /api/referrals error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to apply referral code" },
      { status: 500 }
    );
  }
}
