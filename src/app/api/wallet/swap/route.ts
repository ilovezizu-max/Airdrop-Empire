import { NextResponse } from "next/server";
import { db } from "@/db";
import { miningHistory, swapTransactions, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { ensureSeeded } from "@/lib/seed";
import { getOrCreateSessionUser } from "@/lib/auth";
import { isMaintenanceBlocking } from "@/lib/maintenance";
import { SWAP_POINTS_PER_TOKEN } from "@/lib/game-logic";

export const dynamic = "force-dynamic";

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
    const body = (await request.json()) as { points?: number };

    if (!user.walletVerified) {
      return NextResponse.json(
        {
          ok: false,
          error: "Verify your TON wallet first to unlock conversion.",
        },
        { status: 403 }
      );
    }

    const pointsToSwap = Math.floor(Number(body.points || 0));
    if (!Number.isFinite(pointsToSwap) || pointsToSwap <= 0) {
      return NextResponse.json(
        { ok: false, error: "Enter a valid points amount." },
        { status: 400 }
      );
    }

    // 1000 points = 10 tokens  =>  tokens = points / 100
    const tokensReceived = Math.floor(pointsToSwap / SWAP_POINTS_PER_TOKEN);
    if (tokensReceived <= 0) {
      return NextResponse.json(
        {
          ok: false,
          error: `Minimum swap is ${SWAP_POINTS_PER_TOKEN} points (= 1 token).`,
        },
        { status: 400 }
      );
    }

    if (user.points < pointsToSwap) {
      return NextResponse.json(
        { ok: false, error: "Insufficient points balance." },
        { status: 400 }
      );
    }

    const now = new Date();

    // Atomic: deduct points + add tokens + record, all or nothing
    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({
          points: user.points - pointsToSwap,
          tokens: (user.tokens ?? 0) + tokensReceived,
          updatedAt: now,
        })
        .where(eq(users.id, user.id));

      await tx.insert(swapTransactions).values({
        userId: user.id,
        pointsSpent: pointsToSwap,
        tokensReceived,
      });

      await tx.insert(miningHistory).values({
        userId: user.id,
        type: "swap",
        amount: -pointsToSwap,
        description: `Swapped ${pointsToSwap.toLocaleString()} points → ${tokensReceived.toLocaleString()} TED tokens`,
        descriptionFa: `تبدیل ${pointsToSwap.toLocaleString()} امتیاز به ${tokensReceived.toLocaleString()} توکن TED`,
      });
    });

    const [updated] = await db
      .select()
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1);

    return NextResponse.json({
      ok: true,
      pointsSpent: pointsToSwap,
      tokensReceived,
      points: updated.points,
      tokens: updated.tokens ?? 0,
      messageEn: `Swapped ${pointsToSwap.toLocaleString()} points → ${tokensReceived.toLocaleString()} TED tokens!`,
      messageFa: `${pointsToSwap.toLocaleString()} امتیاز به ${tokensReceived.toLocaleString()} توکن TED تبدیل شد!`,
    });
  } catch (err) {
    console.error("POST /api/wallet/swap error:", err);
    return NextResponse.json(
      { ok: false, error: "Swap failed" },
      { status: 500 }
    );
  }
}
