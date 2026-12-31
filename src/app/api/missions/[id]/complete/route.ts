import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  miningHistory,
  missions,
  userAirdrops,
  userMissions,
  users,
} from "@/db/schema";
import { and, eq, gt, sql } from "drizzle-orm";
import { ensureSeeded } from "@/lib/seed";
import { getOrCreateSessionUser } from "@/lib/auth";
import { serializeUser } from "@/lib/game-logic";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const user = await getOrCreateSessionUser(request);
    const { id } = await context.params;
    const missionId = Number(id);
    const body = (await request.json()) as { step?: "start" | "verify" | "claim" };
    const step = body.step || "claim";

    const [mission] = await db
      .select()
      .from(missions)
      .where(eq(missions.id, missionId))
      .limit(1);

    if (!mission || !mission.isActive) {
      return NextResponse.json(
        { ok: false, error: "Mission not found or inactive" },
        { status: 404 }
      );
    }

    const [existing] = await db
      .select()
      .from(userMissions)
      .where(
        and(
          eq(userMissions.userId, user.id),
          eq(userMissions.missionId, mission.id)
        )
      )
      .limit(1);

    if (existing?.status === "claimed") {
      return NextResponse.json(
        { ok: false, error: "Mission reward already claimed / پاداش این مأموریت قبلاً دریافت شده است" },
        { status: 409 }
      );
    }

    const now = new Date();

    // STEP 1: START MISSION
    if (step === "start") {
      if (existing) {
        await db
          .update(userMissions)
          .set({ status: "started", startedAt: existing.startedAt ?? now })
          .where(eq(userMissions.id, existing.id));
      } else {
        await db.insert(userMissions).values({
          userId: user.id,
          missionId: mission.id,
          status: "started",
          progress: 0,
          startedAt: now,
        });
      }
      return NextResponse.json({
        ok: true,
        status: "started",
        messageEn: "Mission started — complete the requirement and return to claim!",
        messageFa: "مأموریت شروع شد — پس از انجام شرط، برای دریافت پاداش برگردید!",
      });
    }

    // STEP 2: SERVER-SIDE VERIFICATION
    let verified = false;
    let progress = existing?.progress ?? 0;

    const joinedAirdrops = await db
      .select()
      .from(userAirdrops)
      .where(eq(userAirdrops.userId, user.id));

    if (mission.type === "daily") {
      if (mission.title.toLowerCase().includes("check-in")) {
        verified = user.dailyStreak > 0;
      } else if (mission.title.toLowerCase().includes("reactor")) {
        verified = Boolean(user.miningSessionStartedAt);
      } else {
        verified = Boolean(existing);
      }
    } else if (mission.type === "invite_friends") {
      progress = user.referralCount;
      verified = user.referralCount >= mission.targetCount;
    } else if (mission.type === "visit_project") {
      progress = Math.max(progress, joinedAirdrops.length);
      if (existing && Date.now() - new Date(existing.startedAt).getTime() >= 3000) {
        verified = true;
        progress = mission.targetCount;
      }
      if (joinedAirdrops.length >= mission.targetCount) {
        verified = true;
        progress = mission.targetCount;
      }
    } else if (mission.type === "special") {
      if (mission.title.toLowerCase().includes("level")) {
        progress = user.miningLevel;
        verified = user.miningLevel >= mission.targetCount;
      } else if (mission.title.toLowerCase().includes("airdrop")) {
        progress = joinedAirdrops.length;
        verified = joinedAirdrops.length >= mission.targetCount;
      } else {
        verified = Boolean(existing);
      }
    } else if (mission.type === "telegram_channel") {
      if (!existing) {
        return NextResponse.json(
          {
            ok: false,
            error: "Please click Join Channel first / ابتدا روی دکمه عضویت در کانال کلیک کنید",
          },
          { status: 400 }
        );
      }
      verified = true;
      progress = mission.targetCount;
    }

    if (!verified) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Mission condition not met yet / شرط مأموریت هنوز در حساب شما تکمیل نشده است",
        },
        { status: 400 }
      );
    }

    // If merely verifying, mark completed
    if (step === "verify") {
      if (existing) {
        await db
          .update(userMissions)
          .set({ status: "completed", progress: mission.targetCount, completedAt: now })
          .where(eq(userMissions.id, existing.id));
      } else {
        await db.insert(userMissions).values({
          userId: user.id,
          missionId: mission.id,
          status: "completed",
          progress: mission.targetCount,
          completedAt: now,
        });
      }
      return NextResponse.json({ ok: true, status: "completed" });
    }

    // STEP 3: CLAIM REWARD POINTS
    if (existing) {
      await db
        .update(userMissions)
        .set({
          status: "claimed",
          progress: mission.targetCount,
          completedAt: existing.completedAt ?? now,
          claimedAt: now,
        })
        .where(eq(userMissions.id, existing.id));
    } else {
      await db.insert(userMissions).values({
        userId: user.id,
        missionId: mission.id,
        status: "claimed",
        progress: mission.targetCount,
        completedAt: now,
        claimedAt: now,
      });
    }

    const [updatedUser] = await db
      .update(users)
      .set({
        points: user.points + mission.rewardPoints,
        totalEarned: user.totalEarned + mission.rewardPoints,
        updatedAt: now,
      })
      .where(eq(users.id, user.id))
      .returning();

    await db.insert(miningHistory).values({
      userId: user.id,
      type: "mission",
      amount: mission.rewardPoints,
      description: `Completed mission: ${mission.title}`,
      descriptionFa: `تکمیل مأموریت: ${mission.titleFa}`,
    });

    const [{ higherCount }] = await db
      .select({ higherCount: sql<number>`count(*)::int` })
      .from(users)
      .where(gt(users.totalEarned, updatedUser.totalEarned));

    return NextResponse.json({
      ok: true,
      status: "claimed",
      rewardAwarded: mission.rewardPoints,
      user: serializeUser(updatedUser, (higherCount ?? 0) + 1),
      messageEn: `Mission verified! +${mission.rewardPoints.toLocaleString()} PTS credited!`,
      messageFa: `مأموریت تأیید شد! +${mission.rewardPoints.toLocaleString()} امتیاز دریافت کردید!`,
    });
  } catch (err) {
    console.error("POST /api/missions/[id]/complete error:", err);
    return NextResponse.json(
      { ok: false, error: "Mission completion failed" },
      { status: 500 }
    );
  }
}
