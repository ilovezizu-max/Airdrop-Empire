import { db } from "@/db";
import { botSettings } from "@/db/schema";
import { eq } from "drizzle-orm";
import type { UserRow } from "@/db/schema";

export interface MaintenanceConfig {
  active: boolean;
  title: string;
  text: string;
  channelUrl: string;
  buttonText: string;
}

export async function getMaintenanceConfig(): Promise<MaintenanceConfig> {
  const rows = await db.select().from(botSettings);
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    active: (map.maintenance_mode || "off").toLowerCase() === "on",
    title: map.maintenance_title || "SYSTEM UPDATE IN PROGRESS",
    text:
      map.maintenance_text ||
      "ایردراپ امپایر در حال به‌روزرسانی است. ما در حال ارتقای سیستم و اضافه کردن امکانات جدید هستیم. برای اطلاع از آخرین اخبار و زمان بازگشایی، کانال رسمی ما را دنبال کنید.",
    channelUrl: map.maintenance_channel_url || "https://t.me/Ted_Ecosystem",
    buttonText: map.maintenance_button_text || "FOLLOW OFFICIAL CHANNEL",
  };
}

/**
 * Maintenance mode blocks normal users from the app and from all financial
 * operations. Admins/owners always bypass it. Enforcement is server-side.
 */
export async function isMaintenanceBlocking(
  user: UserRow | null
): Promise<boolean> {
  if (user?.isAdmin) return false;
  const cfg = await getMaintenanceConfig();
  return cfg.active;
}

export async function setMaintenanceMode(active: boolean): Promise<void> {
  await db
    .insert(botSettings)
    .values({
      key: "maintenance_mode",
      value: active ? "on" : "off",
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: botSettings.key,
      set: { value: active ? "on" : "off", updatedAt: new Date() },
    });
}

export async function updateMaintenanceText(
  fields: Partial<{
    title: string;
    text: string;
    channelUrl: string;
    buttonText: string;
  }>
): Promise<void> {
  const mapping: [string, string | undefined][] = [
    ["maintenance_title", fields.title],
    ["maintenance_text", fields.text],
    ["maintenance_channel_url", fields.channelUrl],
    ["maintenance_button_text", fields.buttonText],
  ];
  for (const [key, value] of mapping) {
    if (value === undefined) continue;
    await db
      .insert(botSettings)
      .values({ key, value, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: botSettings.key,
        set: { value, updatedAt: new Date() },
      });
  }
}

export { eq };
