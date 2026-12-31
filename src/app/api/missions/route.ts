import { NextResponse } from "next/server";
import { db } from "@/db";
import { missions, userAirdrops, userMissions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { ensureSeeded } from "@/lib/seed";
import { getOrCreateSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    const user = await getOrCreateSessionUser(request);

    const [allMissions, userMissionRows, joinedAirdrops] = await Promise.all([
      db
        .select()
        .from(missions)
        .where(eq(missions.isActive, true))
        .orderBy(missions.id),
      db.select().from(userMissions).where(eq(userMissions.userId, user.id)),
      db.select().from(userAirdrops).where(eq(userAirdrops.userId, user.id)),
    ]);

    const statusMap = new Map(userMissionRows.map((m) => [m.missionId, m]));

    const enriched = allMissions.map((m) => {
      const um = statusMap.get(m.id);
      let progress = um?.progress ?? 0;
      let verificationHint = "";

      if (m.type === "daily" && m.title.toLowerCase().includes("check-in")) {
        progress = user.dailyStreak > 0 ? 1 : 0;
        verificationHint = "daily_checkin";
      } else if (m.type === "daily" && m.title.toLowerCase().includes("reactor")) {
        progress = user.miningSessionStartedAt ? 1 : 0;
        verificationHint = "mining_session";
      } else if (m.type === "invite_friends") {
        progress = user.referralCount;
        verificationHint = "referral_count";
      } else if (m.type === "visit_project") {
        progress = Math.max(progress, joinedAirdrops.length);
        verificationHint = "airdrop_visit";
      } else if (m.type === "special" && m.title.toLowerCase().includes("level")) {
        progress = user.miningLevel;
        verificationHint = "mining_level";
      } else if (m.type === "special" && m.title.toLowerCase().includes("airdrop")) {
        progress = joinedAirdrops.length;
        verificationHint = "airdrop_count";
      } else if (m.type === "telegram_channel") {
        verificationHint = "channel_verify";
      }

      const computedStatus =
        um?.status === "claimed"
          ? "claimed"
          : progress >= m.targetCount || um?.status === "completed"
            ? "completed"
            : um?.status === "started"
              ? "started"
              : "available";

      return {
        ...m,
        progress: Math.min(m.targetCount, progress),
        status: computedStatus,
        verificationHint,
        startedAt: um?.startedAt ?? null,
        claimedAt: um?.claimedAt ?? null,
      };
    });

    return NextResponse.json({
      ok: true,
      missions: enriched,
      counts: {
        total: enriched.length,
        claimed: enriched.filter((m) => m.status === "claimed").length,
        claimable: enriched.filter((m) => m.status === "completed").length,
      },
    });
  } catch (err) {
    console.error("GET /api/missions error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load missions" },
      { status: 500 }
    );
  }
}
