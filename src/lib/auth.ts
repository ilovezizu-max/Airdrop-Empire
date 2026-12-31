import crypto from "node:crypto";
import { cookies } from "next/headers";
import { db } from "@/db";
import { miningHistory, users, type UserRow } from "@/db/schema";
import { eq, gt, sql } from "drizzle-orm";
import { generateReferralCode } from "./game-logic";

export const SESSION_COOKIE = "empire_session";
export const ADMIN_COOKIE = "empire_admin";

function getSigningSecret(): string {
  const base =
    process.env.TELEGRAM_WEBHOOK_SECRET ||
    process.env.TELEGRAM_BOT_TOKEN ||
    "airdrop_empire_fallback_secret";
  return crypto.createHash("sha256").update(`empire_cookie_${base}`).digest("hex");
}

function signToken(payload: string): string {
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifyToken(token: string | undefined): string | null {
  if (!token) return null;
  const idx = token.lastIndexOf(".");
  if (idx <= 0) return null;
  const payload = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  const expected = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  return payload;
}

export async function createSessionCookie(userId: number, telegramId: string) {
  const cookieStore = await cookies();
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, tid: telegramId, iat: Date.now() })
  ).toString("base64url");
  const signed = signToken(payload);
  cookieStore.set(SESSION_COOKIE, signed, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.FORCE_HTTPS === "true",
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });
}

export async function createAdminCookie(userId: number) {
  const cookieStore = await cookies();
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, exp: Date.now() + 1000 * 60 * 60 * 12 })
  ).toString("base64url");
  cookieStore.set(ADMIN_COOKIE, signToken(payload), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.FORCE_HTTPS === "true",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export async function clearAdminCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_COOKIE);
}

export async function getSessionUserId(): Promise<number | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE)?.value;
  const payload = verifyToken(raw);
  if (!payload) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      uid?: number;
    };
    return typeof parsed.uid === "number" ? parsed.uid : null;
  } catch {
    return null;
  }
}

export async function hasAdminAccess(user: UserRow | null): Promise<boolean> {
  if (user?.isAdmin) return true;
  const cookieStore = await cookies();
  const raw = cookieStore.get(ADMIN_COOKIE)?.value;
  const payload = verifyToken(raw);
  if (!payload) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      exp?: number;
    };
    return typeof parsed.exp === "number" && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

export async function getUserRank(userId: number, totalEarned: number): Promise<number> {
  const res = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(users)
    .where(gt(users.totalEarned, totalEarned));
  return (res[0]?.count ?? 0) + 1;
}

export async function getAuthenticatedUser(): Promise<UserRow | null> {
  const uid = await getSessionUserId();
  if (!uid) return null;
  const rows = await db.select().from(users).where(eq(users.id, uid)).limit(1);
  return rows[0] ?? null;
}

/**
 * Ensures every visitor — whether inside Telegram Mini App (validated via initData)
 * or opening the web URL directly — gets a real PostgreSQL-backed user record.
 */
export async function getOrCreateSessionUser(request?: Request): Promise<UserRow> {
  const existing = await getAuthenticatedUser();
  if (existing && !existing.isBanned) {
    return existing;
  }

  // Create a real persistent PostgreSQL Web Session account
  const uniqueSuffix = crypto.randomBytes(4).toString("hex");
  const telegramId = `web_${uniqueSuffix}`;
  const referralCode = generateReferralCode(uniqueSuffix);
  const firstName = "Empire Explorer";
  const username = `explorer_${uniqueSuffix}`;

  const [created] = await db
    .insert(users)
    .values({
      telegramId,
      username,
      firstName,
      lastName: "Web3",
      languageCode: "fa",
      referralCode,
      points: 1500,
      totalEarned: 1500,
      miningBalance: 0,
      miningRatePerHour: 240,
      miningLevel: 1,
      energy: 1000,
      maxEnergy: 1000,
      authSource: "web_session",
    })
    .returning();

  await db.insert(miningHistory).values({
    userId: created.id,
    type: "signup",
    amount: 1500,
    description: "Welcome Starter Bonus — Airdrop Empire Account Activated",
    descriptionFa: "پاداش خوش‌آمدگویی — فعال‌سازی حساب ایردراپ امپایر",
  });

  await createSessionCookie(created.id, created.telegramId);

  // If request URL has ?ref=CODE, handle gracefully later on referral endpoint or store
  void request;
  return created;
}
