import { NextResponse } from "next/server";
import { db } from "@/db";
import { airdrops } from "@/db/schema";
import { getAuthenticatedUser, hasAdminAccess } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const user = await getAuthenticatedUser();
    if (!(await hasAdminAccess(user))) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 403 });
    }

    const body = (await request.json()) as {
      name?: string;
      nameFa?: string;
      description?: string;
      descriptionFa?: string;
      category?: string;
      status?: string;
      estimatedReward?: string;
      rewardPoints?: number;
      requirements?: string;
      requirementsFa?: string;
      officialUrl?: string;
      logoColor?: string;
      logoAccent?: string;
      logoSymbol?: string;
      endAt?: string;
      featured?: boolean;
    };

    if (!body.name || !body.nameFa) {
      return NextResponse.json(
        { ok: false, error: "Project name (EN & FA) is required" },
        { status: 400 }
      );
    }

    const slugBase = body.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const slug = `${slugBase || "airdrop"}-${Date.now().toString(36).slice(-4)}`;
    const symbol =
      body.logoSymbol?.trim().toUpperCase().slice(0, 3) ||
      body.name.slice(0, 2).toUpperCase();

    const [created] = await db
      .insert(airdrops)
      .values({
        slug,
        name: body.name.trim(),
        nameFa: body.nameFa.trim(),
        description: body.description?.trim() || body.name.trim(),
        descriptionFa: body.descriptionFa?.trim() || body.nameFa.trim(),
        category: body.category || "web3",
        status: body.status || "active",
        estimatedReward: body.estimatedReward?.trim() || "$150 - $800",
        rewardPoints: Math.max(50, Number(body.rewardPoints || 500)),
        requirements: body.requirements?.trim() || "Complete official testnet or social steps.",
        requirementsFa: body.requirementsFa?.trim() || "تکمیل مراحل رسمی پروژه و ثبت کیف پول.",
        officialUrl: body.officialUrl?.trim() || "https://ton.org",
        logoColor: body.logoColor || "#8B5CF6",
        logoAccent: body.logoAccent || "#F5C451",
        logoSymbol: symbol,
        endAt: body.endAt ? new Date(body.endAt) : new Date(Date.now() + 30 * 86400000),
        featured: Boolean(body.featured),
      })
      .returning();

    return NextResponse.json({ ok: true, airdrop: created });
  } catch (err) {
    console.error("POST /api/admin/airdrops error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to create airdrop" },
      { status: 500 }
    );
  }
}
