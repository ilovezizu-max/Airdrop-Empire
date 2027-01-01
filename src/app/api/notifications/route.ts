import { NextResponse } from "next/server";
import { db } from "@/db";
import { notifications, userNotifications } from "@/db/schema";
import { and, desc, eq, isNull, or } from "drizzle-orm";
import { ensureSeeded } from "@/lib/seed";
import { getOrCreateSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    const user = await getOrCreateSessionUser(request);

    const [notifRows, readRows] = await Promise.all([
      db
        .select()
        .from(notifications)
        .where(
          or(
            isNull(notifications.targetUserId),
            eq(notifications.targetUserId, user.id)
          )
        )
        .orderBy(desc(notifications.createdAt))
        .limit(30),
      db
        .select()
        .from(userNotifications)
        .where(eq(userNotifications.userId, user.id)),
    ]);

    const readSet = new Set(
      readRows.filter((r) => r.isRead).map((r) => r.notificationId)
    );

    const list = notifRows.map((n) => ({
      ...n,
      isRead: readSet.has(n.id),
    }));

    return NextResponse.json({
      ok: true,
      notifications: list,
      unreadCount: list.filter((n) => !n.isRead).length,
    });
  } catch (err) {
    console.error("GET /api/notifications error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load notifications" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const user = await getOrCreateSessionUser(request);
    const body = (await request.json()) as { notificationId?: number; markAll?: boolean };
    const now = new Date();

    if (body.markAll) {
      const notifRows = await db
        .select()
        .from(notifications)
        .where(
          or(
            isNull(notifications.targetUserId),
            eq(notifications.targetUserId, user.id)
          )
        );
      for (const n of notifRows) {
        await db
          .insert(userNotifications)
          .values({
            notificationId: n.id,
            userId: user.id,
            isRead: true,
            readAt: now,
          })
          .onConflictDoUpdate({
            target: [userNotifications.notificationId, userNotifications.userId],
            set: { isRead: true, readAt: now },
          });
      }
      return NextResponse.json({ ok: true, unreadCount: 0 });
    }

    if (body.notificationId) {
      const [existing] = await db
        .select()
        .from(userNotifications)
        .where(
          and(
            eq(userNotifications.notificationId, body.notificationId),
            eq(userNotifications.userId, user.id)
          )
        )
        .limit(1);

      if (existing) {
        await db
          .update(userNotifications)
          .set({ isRead: true, readAt: now })
          .where(eq(userNotifications.id, existing.id));
      } else {
        await db.insert(userNotifications).values({
          notificationId: body.notificationId,
          userId: user.id,
          isRead: true,
          readAt: now,
        });
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("POST /api/notifications error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to update notification state" },
      { status: 500 }
    );
  }
}
