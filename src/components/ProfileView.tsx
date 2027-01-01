"use client";

import React from "react";
import {
  Activity,
  Bell,
  Globe,
  ShieldCheck,
  Trophy,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";
import type { EmpireUser, HistoryItem, Lang } from "@/types/empire";
import { COPY, formatNum } from "@/lib/i18n";
import { Tilt3DCard } from "./Tilt3DCard";

interface ProfileViewProps {
  user: EmpireUser;
  lang: Lang;
  summary: {
    totalUsers: number;
    completedMissionsCount: number;
  };
  history: HistoryItem[];
  unreadNotificationsCount: number;
  onToggleLang: () => void;
  onOpenNotifications: () => void;
}

export function ProfileView({
  user,
  lang,
  summary,
  history,
  unreadNotificationsCount,
  onToggleLang,
  onOpenNotifications,
}: ProfileViewProps) {
  const t = COPY[lang];
  const initials = `${user.firstName?.[0] || "T"}${user.lastName?.[0] || ""}`.toUpperCase();
  const isRealTelegram = user.authSource === "telegram_webapp" || /^\d{5,}$/.test(user.telegramId);

  return (
    <div className="space-y-5 pb-6">
      {/* Profile Identity Card */}
      <Tilt3DCard gold className="p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            {user.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.photoUrl}
                alt={user.firstName}
                className="w-18 h-18 rounded-2xl object-cover border-2 border-red-500/70 shadow-[0_10px_28px_rgba(220,38,38,0.4)]"
              />
            ) : (
              <div className="w-18 h-18 rounded-2xl bg-gradient-to-br from-red-700 via-red-600 to-blue-700 border-2 border-red-400/70 flex items-center justify-center text-2xl font-black text-white shadow-[0_10px_28px_rgba(220,38,38,0.5)]">
                {initials}
              </div>
            )}
            <span className="absolute -bottom-1.5 -right-1.5 px-2 py-0.5 rounded-lg bg-red-600 text-white text-[10px] font-black font-mono-num shadow">
              Lv.{user.miningLevel}
            </span>
          </div>

          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl font-black text-white truncate">
                {user.firstName} {user.lastName || ""}
              </h1>
              {user.username && (
                <span className="text-xs font-mono-num text-blue-400">
                  @{user.username}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap text-[11px]">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-green-500/15 border border-green-400/35 text-green-300 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                {isRealTelegram ? t.profile.authTg : t.profile.authWeb}
              </span>
              <span className="text-neutral-400 font-mono-num">
                {t.profile.telegramId}:{" "}
                <strong className="text-white">{user.telegramId}</strong>
              </span>
            </div>

            <p className="text-xs text-red-300/90 font-semibold">
              {lang === "fa" ? user.levelNameFa : user.levelNameEn}
            </p>
          </div>
        </div>

        {/* Stats (single balance — no separate total earned) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-5">
          <div className="rounded-2xl bg-black/60 border border-red-500/25 p-3">
            <Wallet className="w-4 h-4 text-red-400 mb-1" />
            <span className="text-base font-black text-white font-mono-num block">
              {formatNum(user.points, lang)}
            </span>
            <span className="text-[10px] text-neutral-400">{t.profile.balance}</span>
          </div>

          <div className="rounded-2xl bg-black/60 border border-green-500/25 p-3">
            <Trophy className="w-4 h-4 text-green-400 mb-1" />
            <span className="text-base font-black text-green-400 font-mono-num block">
              {formatNum(user.miningReward, lang)}/h
            </span>
            <span className="text-[10px] text-neutral-400">{t.home.hourlyIncome}</span>
          </div>

          <div className="rounded-2xl bg-black/60 border border-blue-500/25 p-3">
            <Users className="w-4 h-4 text-blue-400 mb-1" />
            <span className="text-base font-black text-blue-400 font-mono-num block">
              {formatNum(user.referralCount, lang)}
            </span>
            <span className="text-[10px] text-neutral-400">{t.profile.invites}</span>
          </div>

          <div className="rounded-2xl bg-black/60 border border-white/15 p-3">
            <UserCheck className="w-4 h-4 text-white mb-1" />
            <span className="text-base font-black text-white font-mono-num block">
              #{formatNum(user.rank, lang)}
            </span>
            <span className="text-[10px] text-neutral-400">{t.profile.rank}</span>
          </div>
        </div>
      </Tilt3DCard>

      {/* Controls: Language + Notifications (no admin button) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onToggleLang}
          className="empire-card rounded-2xl p-3.5 flex items-center justify-between gap-2 hover:border-blue-500/50 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 text-xs font-bold text-white">
            <Globe className="w-4 h-4 text-blue-400" />
            {t.profile.languageLabel}
          </span>
          <span className="px-2 py-0.5 rounded-lg bg-blue-500/15 text-blue-300 text-xs font-mono-num font-bold">
            {lang === "fa" ? "EN" : "FA"}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenNotifications}
          className="empire-card rounded-2xl p-3.5 flex items-center justify-between gap-2 hover:border-red-500/50 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 text-xs font-bold text-white">
            <Bell className="w-4 h-4 text-red-400" />
            {t.profile.notificationsBtn}
          </span>
          {unreadNotificationsCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold font-mono-num">
              {formatNum(unreadNotificationsCount, lang)}
            </span>
          )}
        </button>
      </div>

      {/* Token history at the bottom */}
      <Tilt3DCard className="p-5 space-y-3">
        <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
          <Activity className="w-4 h-4 text-red-400" />
          <span>{t.profile.activityTitle}</span>
        </h2>
        <div className="divide-y divide-white/[0.06] max-h-96 overflow-y-auto pr-1">
          {history.length === 0 ? (
            <p className="text-xs text-neutral-500 py-4 text-center">
              {t.mining.noHistory}
            </p>
          ) : (
            history.map((item) => (
              <div
                key={item.id}
                className="py-2.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">
                    {lang === "fa" ? item.descriptionFa : item.description}
                  </p>
                  <p className="text-[10px] text-neutral-500 font-mono-num">
                    {new Date(item.createdAt).toLocaleString(
                      lang === "fa" ? "fa-IR" : "en-US"
                    )}
                  </p>
                </div>
                <span
                  className={`shrink-0 text-xs font-extrabold font-mono-num ${
                    item.amount > 0
                      ? "text-green-400"
                      : item.amount < 0
                        ? "text-red-400"
                        : "text-blue-400"
                  }`}
                >
                  {item.amount > 0 ? "+" : ""}
                  {formatNum(item.amount, lang)}
                </span>
              </div>
            ))
          )}
        </div>
      </Tilt3DCard>
    </div>
  );
}
