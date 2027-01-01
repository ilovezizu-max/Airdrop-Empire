import { NextResponse } from "next/server";
import { db } from "@/db";
import { missions, userMissions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { ensureSeeded } from "@/lib/seed";
import { getOrCreateSessionUser } from "@/lib/auth";
import { getLevelFromEarned } from "@/lib/game-logic";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    const user = await getOrCreateSessionUser(request);
    const level = getLevelFromEarned(user.totalEarned).current.level;

    const [allMissions, userMissionRows] = await Promise.all([
      db
        .select()
        .from(missions)
        .where(eq(missions.isActive, true))
        .orderBy(missions.id),
      db.select().from(userMissions).where(eq(userMissions.userId, user.id)),
    ]);

    const statusMap = new Map(userMissionRows.map((m) => [m.missionId, m]));

    // Claimed missions are permanently hidden from the active list
    const visibleMissions = allMissions.filter(
      (m) => statusMap.get(m.id)?.status !== "claimed"
    );

    const enriched = visibleMissions.map((m) => {
      const um = statusMap.get(m.id);
      let progress = um?.progress ?? 0;

      if (m.type === "invite_friends") {
        progress = user.referralCount;
      } else if (m.type === "special") {
        progress = level;
      } else if (m.type === "telegram_channel" || m.type === "telegram_group") {
        progress = um?.status === "claimed" ? m.targetCount : 0;
      }

      const status =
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
        status,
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
