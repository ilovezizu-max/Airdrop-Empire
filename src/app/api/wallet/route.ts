import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  swapTransactions,
  usedTonTransactions,
  users,
  withdrawRequests,
} from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { ensureSeeded } from "@/lib/seed";
import { getOrCreateSessionUser } from "@/lib/auth";
import { isMaintenanceBlocking } from "@/lib/maintenance";
import {
  TON_DEPOSIT_ADDRESS,
  TON_VERIFY_AMOUNT_TON,
} from "@/lib/game-logic";
import { findVerificationTransaction, isValidTonAddress } from "@/lib/ton";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    const user = await getOrCreateSessionUser(request);

    const [swaps, withdrawals] = await Promise.all([
      db
        .select()
        .from(swapTransactions)
        .where(eq(swapTransactions.userId, user.id))
        .orderBy(desc(swapTransactions.createdAt))
        .limit(30),
      db
        .select()
        .from(withdrawRequests)
        .where(eq(withdrawRequests.userId, user.id))
        .orderBy(desc(withdrawRequests.createdAt))
        .limit(30),
    ]);

    return NextResponse.json({
      ok: true,
      wallet: {
        address: user.walletAddress ?? null,
        verified: user.walletVerified ?? false,
        verifiedAt: user.walletVerifiedAt ?? null,
      },
      tokens: user.tokens ?? 0,
      points: user.points,
      depositAddress: TON_DEPOSIT_ADDRESS,
      verifyAmountTon: TON_VERIFY_AMOUNT_TON,
      referralCode: user.referralCode,
      swaps,
      withdrawals,
    });
  } catch (err) {
    console.error("GET /api/wallet error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load wallet" },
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
    const body = (await request.json()) as {
      action?: string;
      address?: string;
    };

    // 1. CONNECT WALLET ADDRESS
    if (body.action === "connect") {
      const address = (body.address || "").trim();
      if (!isValidTonAddress(address)) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Invalid TON wallet address. Use a TON Keeper (or compatible) address starting with EQ/UQ.",
          },
          { status: 400 }
        );
      }
      if (user.walletVerified && user.walletAddress !== address) {
        return NextResponse.json(
          {
            ok: false,
            error: "Wallet already verified. Contact support to change it.",
          },
          { status: 400 }
        );
      }
      const [updated] = await db
        .update(users)
        .set({ walletAddress: address, updatedAt: new Date() })
        .where(eq(users.id, user.id))
        .returning();
      return NextResponse.json({
        ok: true,
        wallet: {
          address: updated.walletAddress,
          verified: updated.walletVerified,
        },
        messageEn: "Wallet address connected. Now send 0.35 TON to verify.",
        messageFa: "آدرس کیف پول متصل شد. حالا ۰.۳۵ TON برای تأیید ارسال کنید.",
      });
    }

    // 2. VERIFY PAYMENT ON THE TON NETWORK
    if (body.action === "verify") {
      if (!user.walletAddress) {
        return NextResponse.json(
          { ok: false, error: "Connect your wallet address first." },
          { status: 400 }
        );
      }
      if (user.walletVerified) {
        return NextResponse.json(
          { ok: false, error: "Wallet already verified." },
          { status: 400 }
        );
      }

      const found = await findVerificationTransaction(user.walletAddress);
      if (!found.found || !found.txHash) {
        return NextResponse.json(
          { ok: false, error: found.message || "Payment not found on TON network." },
          { status: 400 }
        );
      }

      // One-time use: reject if this exact transaction was already consumed
      const [alreadyUsed] = await db
        .select()
        .from(usedTonTransactions)
        .where(eq(usedTonTransactions.txHash, found.txHash))
        .limit(1);
      if (alreadyUsed) {
        return NextResponse.json(
          {
            ok: false,
            error: "This transaction has already been used for verification.",
          },
          { status: 409 }
        );
      }

      const now = new Date();
      // Atomic: consume the tx hash + verify the wallet together
      await db.transaction(async (tx) => {
        await tx.insert(usedTonTransactions).values({
          txHash: found.txHash!,
          userId: user.id,
          amountTon: found.amountNano || "350000000",
        });
        await tx
          .update(users)
          .set({
            walletVerified: true,
            walletVerifiedAt: now,
            updatedAt: now,
          })
          .where(eq(users.id, user.id));
      });

      return NextResponse.json({
        ok: true,
        wallet: { address: user.walletAddress, verified: true },
        txHash: found.txHash,
        messageEn: "Wallet verified on the TON network! Swap is now unlocked.",
        messageFa: "کیف پول در شبکه TON تأیید شد! تبدیل امتیاز فعال شد.",
      });
    }

    return NextResponse.json(
      { ok: false, error: "Unknown wallet action" },
      { status: 400 }
    );
  } catch (err) {
    console.error("POST /api/wallet error:", err);
    return NextResponse.json(
      { ok: false, error: "Wallet operation failed" },
      { status: 500 }
    );
  }
}
