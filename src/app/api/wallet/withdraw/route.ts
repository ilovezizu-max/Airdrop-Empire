import { NextResponse } from "next/server";
import { db } from "@/db";
import { miningHistory, users, withdrawRequests } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { ensureSeeded } from "@/lib/seed";
import { getOrCreateSessionUser } from "@/lib/auth";
import { isMaintenanceBlocking } from "@/lib/maintenance";
import { WITHDRAW_MAX, WITHDRAW_MIN } from "@/lib/game-logic";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    const user = await getOrCreateSessionUser(request);
    const rows = await db
      .select()
      .from(withdrawRequests)
      .where(eq(withdrawRequests.userId, user.id))
      .orderBy(desc(withdrawRequests.createdAt))
      .limit(30);
  return NextResponse.json({ ok: true, withdrawals: rows });
  } catch (err) {
    console.error("GET /api/wallet/withdraw error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load withdrawals" },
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
    const body = (await request.json()) as { amount?: number };

    if (!user.walletVerified || !user.walletAddress) {
      return NextResponse.json(
        { ok: false, error: "Verify your TON wallet first to withdraw." },
        { status: 403 }
      );
    }

    const amount = Math.floor(Number(body.amount || 0));
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { ok: false, error: "Enter a valid amount." },
        { status: 400 }
      );
    }
    if (amount < WITHDRAW_MIN) {
      return NextResponse.json(
        { ok: false, error: `Minimum withdrawal is ${WITHDRAW_MIN.toLocaleString()} TED.` },
        { status: 400 }
      );
    }
    if (amount > WITHDRAW_MAX) {
      return NextResponse.json(
        { ok: false, error: `Maximum withdrawal is ${WITHDRAW_MAX.toLocaleString()} TED.` },
        { status: 400 }
      );
    }
    if ((user.tokens ?? 0) < amount) {
      return NextResponse.json(
        { ok: false, error: "Insufficient token balance." },
        { status: 400 }
      );
    }

    const now = new Date();
    const walletAddress = user.walletAddress;
    let createdId = 0;

    // Atomic: reserve (deduct) tokens + create the pending request
    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({
          tokens: (user.tokens ?? 0) - amount,
          updatedAt: now,
        })
        .where(eq(users.id, user.id));

      const [created] = await tx
        .insert(withdrawRequests)
        .values({
          userId: user.id,
          amount,
          walletAddress,
          status: "pending",
        })
        .returning();
      createdId = created.id;

      await tx.insert(miningHistory).values({
        userId: user.id,
        type: "withdraw",
        amount: -amount,
        description: `Withdraw request #${created.id}: ${amount.toLocaleString()} TED to ${walletAddress}`,
        descriptionFa: `درخواست برداشت #${created.id}: ${amount.toLocaleString()} توکن TED`,
      });
    });

    const [updated] = await db
      .select()
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1);

    return NextResponse.json({
      ok: true,
      requestId: createdId,
      amount,
      tokens: updated.tokens ?? 0,
      messageEn: `Withdraw request #${createdId} submitted (${amount.toLocaleString()} TED). Status: Pending.`,
      messageFa: `درخواست برداشت #${createdId} ثبت شد (${amount.toLocaleString()} توکن TED). وضعیت: در انتظار.`,
    });
  } catch (err) {
    console.error("POST /api/wallet/withdraw error:", err);
    return NextResponse.json(
      { ok: false, error: "Withdraw request failed" },
      { status: 500 }
    );
  }
}
