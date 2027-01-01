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
import { desc, eq, gt, sql } from "drizzle-orm";
import { ensureSeeded } from "@/lib/seed";
import { getOrCreateSessionUser } from "@/lib/auth";
import { isMaintenanceBlocking } from "@/lib/maintenance";
import {
  REFERRAL_MILESTONES,
  REFERRAL_PER_INVITE,
  serializeUser,
  WELCOME_BONUS,
} from "@/lib/game-logic";
import { getBotInfo, sendTelegramMessage } from "@/lib/telegram";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    const user = await getOrCreateSessionUser(request);

    const [invitedUsers, topReferrers, botRes, userMissionRows, [{ higherCount }]] =
      await Promise.all([
        db
          .select({
            id: users.id,
            firstName: users.firstName,
            lastName: users.lastName,
            username: users.username,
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
          })
          .from(users)
          .where(eq(users.isBanned, false))
          .orderBy(desc(users.referralCount), desc(users.totalEarned))
          .limit(100),
        getBotInfo().catch(() => null),
        db.select().from(userMissions).where(eq(userMissions.userId, user.id)),
        db
          .select({ higherCount: sql<number>`count(*)::int` })
          .from(users)
          .where(gt(users.totalEarned, user.totalEarned)),
      ]);

    const botUsername = botRes?.ok ? botRes.result?.username ?? null : null;
    const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
    const proto = request.headers.get("x-forwarded-proto") || "http";
    const appUrl = host ? `${proto}://${host}` : "http://localhost:3000";

    const telegramBotLink = botUsername
      ? `https://t.me/${botUsername}?start=ref_${user.referralCode}`
      : `${appUrl}?ref=${user.referralCode}`;
    const miniAppDirectLink = botUsername
      ? `https://t.me/${botUsername}?startapp=ref_${user.referralCode}`
      : `${appUrl}?ref=${user.referralCode}`;

    // Milestone progress (claimed via missions system)
    const claimedMissionIds = new Set(
      userMissionRows.filter((m) => m.status === "claimed").map((m) => m.missionId)
    );
    const milestoneMissions = await db
      .select()
      .from(missions)
      .where(eq(missions.type, "invite_friends"));
    const milestones = REFERRAL_MILESTONES.map((ms) => {
      const mission = milestoneMissions.find((m) => m.targetCount === ms.invites);
      return {
        invites: ms.invites,
        reward: ms.reward,
        missionId: mission?.id ?? null,
        claimed: mission ? claimedMissionIds.has(mission.id) : false,
        unlocked: user.referralCount >= ms.invites,
      };
    });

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
      rewardPerInvite: REFERRAL_PER_INVITE,
      totalReferralEarnings: actualRefEarnings,
      milestones,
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
    if (await isMaintenanceBlocking(user)) {
      return NextResponse.json(
        { ok: false, error: "System under maintenance" },
        { status: 503 }
      );
    }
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
    const referrerBonus = Number(settingsRow[0]?.value || REFERRAL_PER_INVITE);
    const friendBonus = WELCOME_BONUS;
    const now = new Date();

    await db
      .update(users)
      .set({ referredByUserId: referrer.id, updatedAt: now })
      .where(eq(users.id, user.id));

    const [updatedUser] = await db
      .update(users)
      .set({
        points: user.points + friendBonus,
        totalEarned: user.totalEarned + friendBonus,
        updatedAt: now,
      })
      .where(eq(users.id, user.id))
      .returning();

    await db
      .update(users)
      .set({
        points: referrer.points + referrerBonus,
        totalEarned: referrer.totalEarned + referrerBonus,
        referralCount: referrer.referralCount + 1,
        updatedAt: now,
      })
      .where(eq(users.id, referrer.id));

    await db.insert(miningHistory).values([
      {
        userId: user.id,
        type: "referral",
        amount: friendBonus,
        description: `Welcome bonus via referral from ${referrer.firstName}`,
        descriptionFa: `پاداش خوش‌آمد با دعوت ${referrer.firstName}`,
      },
      {
        userId: referrer.id,
        type: "referral",
        amount: referrerBonus,
        description: `Referral reward: ${user.firstName} joined with your code`,
        descriptionFa: `پاداش دعوت: ${user.firstName} با کد شما عضو شد`,
      },
    ]);

    await db.insert(notifications).values({
      title: "New Referral Joined!",
      titleFa: "دعوت جدید ثبت شد!",
      message: `${user.firstName} entered your referral code ${code}. You earned +${referrerBonus.toLocaleString()} TED!`,
      messageFa: `${user.firstName} کد دعوت ${code} شما را وارد کرد. شما +${referrerBonus.toLocaleString()} توکن TED دریافت کردید!`,
      targetUserId: referrer.id,
      sentViaTelegram: true,
      createdBy: "referral_system",
    });

    await sendTelegramMessage(
      referrer.telegramId,
      `🎉 <b>دعوت جدید در TED Token!</b>\n\nکاربر <b>${user.firstName}</b> کد دعوت شما را وارد کرد.\n💰 پاداش شما: <b>+${referrerBonus.toLocaleString()} توکن TED</b>`
    ).catch(() => null);

    const [{ higherCount }] = await db
      .select({ higherCount: sql<number>`count(*)::int` })
      .from(users)
      .where(gt(users.totalEarned, updatedUser.totalEarned));

    return NextResponse.json({
      ok: true,
      bonusAwarded: friendBonus,
      referrerName: referrer.firstName,
      user: serializeUser(updatedUser, (higherCount ?? 0) + 1),
      messageEn: `Referral applied! You received +${friendBonus.toLocaleString()} TED!`,
      messageFa: `کد دعوت ثبت شد! شما +${friendBonus.toLocaleString()} توکن TED دریافت کردید!`,
    });
  } catch (err) {
    console.error("POST /api/referrals error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to apply referral code" },
      { status: 500 }
    );
  }
}
