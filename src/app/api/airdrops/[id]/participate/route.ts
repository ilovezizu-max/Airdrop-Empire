import { NextResponse } from "next/server";
import { db } from "@/db";
import { airdrops, miningHistory, userAirdrops, users } from "@/db/schema";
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
    const airdropId = Number(id);

    if (!airdropId || Number.isNaN(airdropId)) {
      return NextResponse.json(
        { ok: false, error: "Invalid airdrop ID" },
        { status: 400 }
      );
    }

    const [airdrop] = await db
      .select()
      .from(airdrops)
      .where(eq(airdrops.id, airdropId))
      .limit(1);

    if (!airdrop) {
      return NextResponse.json(
        { ok: false, error: "Airdrop project not found" },
        { status: 404 }
      );
    }

    const [existing] = await db
      .select()
      .from(userAirdrops)
      .where(
        and(
          eq(userAirdrops.userId, user.id),
          eq(userAirdrops.airdropId, airdropId)
        )
      )
      .limit(1);

    if (existing) {
      return NextResponse.json(
        {
          ok: false,
          error: "Already participated in this airdrop / قبلاً در این ایردراپ شرکت کرده‌اید",
        },
        { status: 409 }
      );
    }

    const reward = airdrop.rewardPoints;

    await db.insert(userAirdrops).values({
      userId: user.id,
      airdropId: airdrop.id,
      status: "claimed",
      pointsAwarded: reward,
    });

    await db
      .update(airdrops)
      .set({
        participantsCount: airdrop.participantsCount + 1,
        updatedAt: new Date(),
      })
      .where(eq(airdrops.id, airdrop.id));

    const [updatedUser] = await db
      .update(users)
      .set({
        points: user.points + reward,
        totalEarned: user.totalEarned + reward,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id))
      .returning();

    await db.insert(miningHistory).values({
      userId: user.id,
      type: "airdrop",
      amount: reward,
      description: `Participated in airdrop: ${airdrop.name}`,
      descriptionFa: `شرکت در پروژه ایردراپ: ${airdrop.nameFa}`,
    });

    const [{ higherCount }] = await db
      .select({ higherCount: sql<number>`count(*)::int` })
      .from(users)
      .where(gt(users.totalEarned, updatedUser.totalEarned));

    return NextResponse.json({
      ok: true,
      rewardAwarded: reward,
      user: serializeUser(updatedUser, (higherCount ?? 0) + 1),
      airdrop: {
        ...airdrop,
        participantsCount: airdrop.participantsCount + 1,
        userJoined: true,
        userStatus: "claimed",
        pointsAwarded: reward,
      },
    });
  } catch (err) {
    console.error("POST /api/airdrops/[id]/participate error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to participate in airdrop" },
      { status: 500 }
    );
  }
}
