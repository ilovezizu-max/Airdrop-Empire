import { NextResponse } from "next/server";
import crypto from "node:crypto";
import {
  clearAdminCookie,
  createAdminCookie,
  getAuthenticatedUser,
  hasAdminAccess,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getAuthenticatedUser();
  const isAdmin = await hasAdminAccess(user);
  return NextResponse.json({ ok: true, isAdmin });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { pin?: string };
    const configuredPin = process.env.ADMIN_PANEL_PIN?.trim() || "2026";
    const provided = body.pin?.trim() || "";

    const a = Buffer.from(provided);
    const b = Buffer.from(configuredPin);
    const validPin =
      a.length === b.length && crypto.timingSafeEqual(a, b);

    if (!validPin) {
      return NextResponse.json(
        { ok: false, error: "Invalid Admin PIN / رمز پنل مدیریت نادرست است" },
        { status: 401 }
      );
    }

    const user = await getAuthenticatedUser();
    await createAdminCookie(user?.id ?? 0);
    return NextResponse.json({ ok: true, isAdmin: true });
  } catch (err) {
    console.error("POST /api/auth/admin error:", err);
    return NextResponse.json(
      { ok: false, error: "Admin login failed" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  await clearAdminCookie();
  return NextResponse.json({ ok: true, isAdmin: false });
}
