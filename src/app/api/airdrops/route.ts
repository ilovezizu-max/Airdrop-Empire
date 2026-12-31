import { NextResponse } from "next/server";
import { db } from "@/db";
import { airdrops, userAirdrops } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { ensureSeeded } from "@/lib/seed";
import { getOrCreateSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    const user = await getOrCreateSessionUser(request);
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category")?.trim();
    const status = searchParams.get("status")?.trim();
    const search = searchParams.get("q")?.trim().toLowerCase();

    const [allRows, userJoined] = await Promise.all([
      db
        .select()
        .from(airdrops)
        .orderBy(desc(airdrops.featured), desc(airdrops.createdAt)),
      db.select().from(userAirdrops).where(eq(userAirdrops.userId, user.id)),
    ]);

    const joinedMap = new Map(userJoined.map((j) => [j.airdropId, j]));

    let filtered = allRows.map((a) => {
      const joined = joinedMap.get(a.id);
      return {
        ...a,
        userJoined: Boolean(joined),
        userStatus: joined?.status ?? null,
        pointsAwarded: joined?.pointsAwarded ?? 0,
      };
    });

    if (category && category !== "all") {
      filtered = filtered.filter(
        (a) =>
          a.category === category ||
          (category === "confirmed" && a.status === "confirmed") ||
          (category === "claimable" && a.status === "claim_open")
      );
    }

    if (status && status !== "all") {
      filtered = filtered.filter((a) => a.status === status);
    }

    if (search) {
      filtered = filtered.filter(
        (a) =>
          a.name.toLowerCase().includes(search) ||
          a.nameFa.toLowerCase().includes(search) ||
          a.description.toLowerCase().includes(search) ||
          a.descriptionFa.toLowerCase().includes(search)
      );
    }

    return NextResponse.json({
      ok: true,
      airdrops: filtered,
      joinedCount: userJoined.length,
    });
  } catch (err) {
    console.error("GET /api/airdrops error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load airdrops" },
      { status: 500 }
    );
  }
}
