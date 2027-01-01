import { NextResponse } from "next/server";
import { db } from "@/db";
import { miningHistory, users, withdrawRequests } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { getAuthenticatedUser, hasAdminAccess } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const adminUser = await getAuthenticatedUser();
    if (!(await hasAdminAccess(adminUser))) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 403 });
    }
    const rows = await db
      .select({
        id: withdrawRequests.id,
        userId: withdrawRequests.userId,
        amount: withdrawRequests.amount,
        walletAddress: withdrawRequests.walletAddress,
        status: withdrawRequests.status,
        txHash: withdrawRequests.txHash,
        adminNote: withdrawRequests.adminNote,
        createdAt: withdrawRequests.createdAt,
        processedAt: withdrawRequests.processedAt,
        firstName: users.firstName,
        username: users.username,
        telegramId: users.telegramId,
      })
      .from(withdrawRequests)
      .innerJoin(users, eq(withdrawRequests.userId, users.id))
      .orderBy(desc(withdrawRequests.createdAt))
      .limit(100);
    return NextResponse.json({ ok: true, withdrawals: rows });
  } catch (err) {
    console.error("GET /api/admin/withdrawals error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load withdrawals" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const adminUser = await getAuthenticatedUser();
    if (!(await hasAdminAccess(adminUser))) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 403 });
    }

    const body = (await request.json()) as {
      requestId?: number;
      status?: "processing" | "completed" | "rejected";
      txHash?: string;
      adminNote?: string;
    };

    if (!body.requestId || !body.status) {
      return NextResponse.json(
        { ok: false, error: "requestId and status are required" },
        { status: 400 }
      );
    }

    const [req] = await db
      .select()
      .from(withdrawRequests)
      .where(eq(withdrawRequests.id, body.requestId))
      .limit(1);
    if (!req) {
      return NextResponse.json({ ok: false, error: "Request not found" }, { status: 404 });
    }
    if (req.status === "completed" || req.status === "rejected") {
      return NextResponse.json(
        { ok: false, error: "Request already finalized" },
        { status: 400 }
      );
    }

    const now = new Date();
    const [target] = await db.select().from(users).where(eq(users.id, req.userId)).limit(1);

    await db.transaction(async (tx) => {
      await tx
        .update(withdrawRequests)
        .set({
          status: body.status,
          txHash: body.txHash?.trim() || req.txHash,
          adminNote: body.adminNote?.trim() || req.adminNote,
          processedAt: body.status === "completed" || body.status === "rejected" ? now : req.processedAt,
        })
        .where(eq(withdrawRequests.id, req.id));

      // Refund reserved tokens if rejected
      if (body.status === "rejected") {
        await tx
          .update(users)
          .set({
            tokens: (target.tokens ?? 0) + req.amount,
            updatedAt: now,
          })
          .where(eq(users.id, req.userId));

        await tx.insert(miningHistory).values({
          userId: req.userId,
          type: "withdraw",
          amount: req.amount,
          description: `Withdraw request #${req.id} rejected — ${req.amount.toLocaleString()} TED refunded`,
          descriptionFa: `درخواست برداشت #${req.id} رد شد — ${req.amount.toLocaleString()} توکن بازگردانده شد`,
        });
      }
    });

    return NextResponse.json({ ok: true, requestId: req.id, status: body.status });
  } catch (err) {
    console.error("PATCH /api/admin/withdrawals error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to update withdrawal" },
      { status: 500 }
    );
  }
}
