"use client";

import React from "react";
import {
  Activity,
  Bell,
  Globe,
  Shield,
  ShieldCheck,
  Trophy,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";
import type { EmpireUser, HistoryItem, Lang } from "@/types/empire";
import { COPY, formatNum } from "@/lib/i18n";
import { Tilt3DCard } from "./Tilt3DCard";
import { BreakdownBarChart } from "./AnalyticsCharts";

interface ProfileViewProps {
  user: EmpireUser;
  lang: Lang;
  isAdminUnlocked: boolean;
  summary: {
    totalUsers: number;
    joinedAirdropsCount: number;
    completedMissionsCount: number;
  };
  breakdown: { type: string; points: number }[];
  history: HistoryItem[];
  unreadNotificationsCount: number;
  onToggleLang: () => void;
  onOpenNotifications: () => void;
  onOpenAdmin: () => void;
}

export function ProfileView({
  user,
  lang,
  isAdminUnlocked,
  summary,
  breakdown,
  history,
  unreadNotificationsCount,
  onToggleLang,
  onOpenNotifications,
  onOpenAdmin,
}: ProfileViewProps) {
  const t = COPY[lang];
  const initials = `${user.firstName?.[0] || "E"}${user.lastName?.[0] || ""}`.toUpperCase();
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
                className="w-18 h-18 rounded-2xl object-cover border-2 border-amber-400/70 shadow-[0_10px_28px_rgba(245,196,81,0.4)]"
              />
            ) : (
              <div className="w-18 h-18 rounded-2xl bg-gradient-to-br from-violet-600 via-fuchsia-600 to-amber-400 border-2 border-amber-300/70 flex items-center justify-center text-2xl font-black text-white shadow-[0_10px_28px_rgba(168,85,247,0.5)]">
                {initials}
              </div>
            )}
            <span className="absolute -bottom-1.5 -right-1.5 px-2 py-0.5 rounded-lg bg-amber-400 text-black text-[10px] font-black font-mono-num shadow">
              Lv.{user.miningLevel}
            </span>
          </div>

          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl font-black text-white truncate">
                {user.firstName} {user.lastName || ""}
              </h1>
              {user.username && (
                <span className="text-xs font-mono-num text-cyan-300">
                  @{user.username}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap text-[11px]">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                {isRealTelegram ? t.profile.authTg : t.profile.authWeb}
              </span>
              <span className="text-violet-200/80 font-mono-num">
                {t.profile.telegramId}:{" "}
                <strong className="text-white">{user.telegramId}</strong>
              </span>
            </div>

            <p className="text-xs text-amber-200/90 font-semibold">
              {lang === "fa" ? user.levelNameFa : user.levelNameEn}
            </p>
          </div>
        </div>

        {/* 4 Real Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-5">
          <div className="rounded-2xl bg-black/45 border border-amber-400/25 p-3">
            <Wallet className="w-4 h-4 text-amber-300 mb-1" />
            <span className="text-base font-black text-white font-mono-num block">
              {formatNum(user.points, lang)}
            </span>
            <span className="text-[10px] text-violet-200/75">{t.profile.balance}</span>
          </div>

          <div className="rounded-2xl bg-black/45 border border-emerald-400/25 p-3">
            <Trophy className="w-4 h-4 text-emerald-300 mb-1" />
            <span className="text-base font-black text-emerald-300 font-mono-num block">
              {formatNum(user.totalEarned, lang)}
            </span>
            <span className="text-[10px] text-violet-200/75">{t.profile.totalEarned}</span>
          </div>

          <div className="rounded-2xl bg-black/45 border border-cyan-400/25 p-3">
            <Users className="w-4 h-4 text-cyan-300 mb-1" />
            <span className="text-base font-black text-cyan-300 font-mono-num block">
              {formatNum(user.referralCount, lang)}
            </span>
            <span className="text-[10px] text-violet-200/75">{t.profile.invites}</span>
          </div>

          <div className="rounded-2xl bg-black/45 border border-fuchsia-400/25 p-3">
            <UserCheck className="w-4 h-4 text-fuchsia-300 mb-1" />
            <span className="text-base font-black text-white font-mono-num block">
              #{formatNum(user.rank, lang)}
            </span>
            <span className="text-[10px] text-violet-200/75">{t.profile.rank}</span>
          </div>
        </div>
      </Tilt3DCard>

      {/* Controls: Language, Notifications, Admin Control Center */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={onToggleLang}
          className="empire-card rounded-2xl p-3.5 flex items-center justify-between gap-2 hover:border-cyan-400/50 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 text-xs font-bold text-white">
            <Globe className="w-4 h-4 text-cyan-300" />
            {t.profile.languageLabel}
          </span>
          <span className="px-2 py-0.5 rounded-lg bg-cyan-400/15 text-cyan-200 text-xs font-mono-num font-bold">
            {lang === "fa" ? "EN" : "FA"}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenNotifications}
          className="empire-card rounded-2xl p-3.5 flex items-center justify-between gap-2 hover:border-violet-400/50 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 text-xs font-bold text-white">
            <Bell className="w-4 h-4 text-amber-300" />
            {t.profile.notificationsBtn}
          </span>
          {unreadNotificationsCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold font-mono-num">
              {formatNum(unreadNotificationsCount, lang)}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenAdmin}
          className="btn-imperial-violet rounded-2xl p-3.5 flex items-center justify-between gap-2 cursor-pointer"
        >
          <span className="flex items-center gap-2 text-xs font-bold">
            <Shield className="w-4 h-4 text-amber-300" />
            {t.profile.openAdmin}
          </span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-black/35 text-amber-200 font-mono-num">
            {isAdminUnlocked ? "OPEN" : "PIN"}
          </span>
        </button>
      </div>

      {/* Multi-Hue SVG Breakdown Chart */}
      <BreakdownBarChart
        items={breakdown}
        lang={lang}
        title={t.profile.breakdownTitle}
      />

      {/* Complete Activity History */}
      <Tilt3DCard className="p-5 space-y-3">
        <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
          <Activity className="w-4 h-4 text-violet-400" />
          <span>{t.profile.activityTitle}</span>
        </h2>
        <div className="divide-y divide-white/[0.06] max-h-96 overflow-y-auto pr-1">
          {history.length === 0 ? (
            <p className="text-xs text-violet-200/70 py-4 text-center">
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
                  <p className="text-[10px] text-violet-300/70 font-mono-num">
                    {new Date(item.createdAt).toLocaleString(
                      lang === "fa" ? "fa-IR" : "en-US"
                    )}
                  </p>
                </div>
                <span
                  className={`shrink-0 text-xs font-extrabold font-mono-num ${
                    item.amount > 0
                      ? "text-emerald-300"
                      : item.amount < 0
                        ? "text-rose-400"
                        : "text-cyan-300"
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
