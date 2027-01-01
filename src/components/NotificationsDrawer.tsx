"use client";

import React, { useEffect } from "react";
import { Bell, Bot, CheckCheck, X } from "lucide-react";
import type { Lang, NotificationItem } from "@/types/empire";
import { COPY } from "@/lib/i18n";

interface NotificationsDrawerProps {
  open: boolean;
  notifications: NotificationItem[];
  lang: Lang;
  onClose: () => void;
  onMarkAllRead: () => Promise<void>;
}

export function NotificationsDrawer({
  open,
  notifications,
  lang,
  onClose,
  onMarkAllRead,
}: NotificationsDrawerProps) {
  // Opening the inbox marks everything as read → red indicators disappear
  useEffect(() => {
    if (open && notifications.some((n) => !n.isRead)) {
      onMarkAllRead();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;
  const t = COPY[lang];
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        className="empire-card-gold w-full max-w-md rounded-3xl p-5 space-y-4 max-h-[82vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-red-400" />
            <h2 className="text-base font-black text-white">
              {t.topBar.notifications}
            </h2>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold font-mono-num">
                {unreadCount}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="text-xs font-semibold text-blue-400 hover:text-blue-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <CheckCheck className="w-4 h-4" />
                <span>{lang === "fa" ? "خوانده شد" : "Mark read"}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="space-y-2.5 overflow-y-auto pr-1 flex-1">
          {notifications.length === 0 ? (
            <p className="text-xs text-neutral-500 text-center py-8">
              {lang === "fa" ? "اعلانی ثبت نشده است." : "No notifications yet."}
            </p>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`rounded-2xl p-3.5 border space-y-1.5 ${
                  n.isRead
                    ? "bg-black/50 border-white/[0.06]"
                    : "bg-red-600/10 border-red-500/50"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-xs font-extrabold text-white flex items-center gap-2">
                    {!n.isRead && (
                      <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse shrink-0" />
                    )}
                    {lang === "fa" ? n.titleFa : n.title}
                  </h3>
                  {n.sentViaTelegram && (
                    <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-500/15 border border-blue-400/35 text-[10px] text-blue-300">
                      <Bot className="w-3 h-3" />
                      Bot
                    </span>
                  )}
                </div>
                <p className="text-xs text-neutral-300 leading-relaxed">
                  {lang === "fa" ? n.messageFa : n.message}
                </p>
                <p className="text-[10px] text-neutral-500 font-mono-num">
                  {new Date(n.createdAt).toLocaleString(lang === "fa" ? "fa-IR" : "en-US")}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
