"use client";

import React from "react";
import Image from "next/image";
import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  Gift,
  Pickaxe,
  Sparkles,
  Trophy,
  Users,
  Zap,
} from "lucide-react";
import type { DashboardPayload, Lang, TabKey } from "@/types/empire";
import { COPY, formatDuration, formatNum } from "@/lib/i18n";
import { Tilt3DCard } from "./Tilt3DCard";
import { AirdropParachuteIcon } from "./ImperialIcons";

interface HomeViewProps {
  data: DashboardPayload;
  lang: Lang;
  onNavigate: (tab: TabKey, subTab?: "missions" | "referrals") => void;
  onClaimDaily: () => Promise<void>;
  busyKey: string | null;
}

export function HomeView({
  data,
  lang,
  onNavigate,
  onClaimDaily,
  busyKey,
}: HomeViewProps) {
  const t = COPY[lang];
  const { user, stats, missions, settings } = data;
  const ArrowIcon = lang === "fa" ? ChevronLeft : ChevronRight;
  const dailyMissions = missions.slice(0, 5);

  return (
    <div className="space-y-5 pb-6">
      {/* HERO BALANCE & TED CREST */}
      <Tilt3DCard gold intensity={6} className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2.5 flex-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-600/20 border border-red-500/40 text-[11px] font-semibold text-red-200">
              <Sparkles className="w-3.5 h-3.5 text-red-300" />
              <span>{t.home.heroBadge}</span>
            </div>

            <div>
              <p className="text-xs text-neutral-400">{t.home.pointsBalance}</p>
              <div className="flex items-baseline gap-2 mt-0.5 flex-wrap">
                <span className="text-3xl sm:text-4xl font-black gold-gradient-text font-mono-num tracking-tight">
                  {formatNum(user.points, lang)}
                </span>
                <span className="text-xs font-bold uppercase tracking-wider text-red-300/90">
                  {t.home.pts}
                </span>
              </div>
            </div>

            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-black/60 border border-white/15 text-xs">
              <span
                className={`w-2 h-2 rounded-full ${
                  user.activeSession
                    ? "bg-green-400 shadow-[0_0_10px_#22c55e] animate-pulse"
                    : "bg-red-500"
                }`}
              />
              <span className="text-neutral-300">
                {user.activeSession ? t.home.miningActive : t.home.hourlyIncome}:
              </span>
              <span className="font-bold font-mono-num text-green-400">
                +{formatNum(user.miningReward, lang)}/h
              </span>
              {user.activeSession && (
                <span className="font-mono-num text-blue-300">
                  {formatDuration(user.sessionRemainingSec, lang)}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate("mining")}
            className="relative shrink-0 w-24 h-24 sm:w-28 sm:h-28 group focus:outline-none"
            aria-label={t.home.quickMine}
          >
            <div className="absolute -inset-2 rounded-full bg-gradient-to-tr from-red-600/40 via-blue-600/30 to-green-600/30 blur-xl animate-pulse-aura" />
            <div className="relative w-full h-full rounded-full overflow-hidden border-2 border-red-500/60 shadow-[0_12px_35px_rgba(220,38,38,0.4)] animate-float group-hover:scale-105 transition-transform">
              <Image
                src="/images/empire-coin.png"
                alt="TED Token Crest"
                fill
                sizes="112px"
                className="object-cover scale-110"
                priority
              />
            </div>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 mt-5">
          <button
            type="button"
            onClick={() => onNavigate("mining")}
            className="btn-imperial-gold rounded-2xl py-3 px-4 flex items-center justify-center gap-2 text-xs sm:text-sm cursor-pointer"
          >
            <Pickaxe className="w-4 h-4" />
            <span>
              {user.miningBalance > 0
                ? `${t.home.claimReady}: +${formatNum(user.miningBalance, lang)}`
                : t.home.quickMine}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate("missions", "referrals")}
            className="btn-imperial-violet rounded-2xl py-3 px-4 flex items-center justify-center gap-2 text-xs sm:text-sm cursor-pointer"
          >
            <Users className="w-4 h-4" />
            <span>{t.home.inviteAction}</span>
          </button>
        </div>
      </Tilt3DCard>

      {/* KPI CARDS */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="empire-card rounded-2xl p-3.5 flex flex-col gap-1.5">
          <div className="w-8 h-8 rounded-xl bg-green-500/15 border border-green-400/30 flex items-center justify-center text-green-400">
            <Zap className="w-4 h-4" />
          </div>
          <span className="text-lg sm:text-xl font-extrabold text-green-400 font-mono-num">
            +{formatNum(user.miningReward, lang)}
          </span>
          <span className="text-[11px] text-neutral-400 leading-tight">
            {t.home.hourlyIncome}
          </span>
        </div>

        <div className="empire-card rounded-2xl p-3.5 flex flex-col gap-1.5">
          <div className="w-8 h-8 rounded-xl bg-blue-500/15 border border-blue-400/30 flex items-center justify-center text-blue-400">
            <Trophy className="w-4 h-4" />
          </div>
          <span className="text-lg sm:text-xl font-extrabold text-white font-mono-num">
            #{formatNum(user.rank, lang)}
          </span>
          <span className="text-[11px] text-neutral-400 leading-tight">
            {t.home.userRank}
          </span>
        </div>

        <div className="empire-card rounded-2xl p-3.5 flex flex-col gap-1.5">
          <div className="w-8 h-8 rounded-xl bg-red-500/15 border border-red-400/30 flex items-center justify-center text-red-400">
            <Gift className="w-4 h-4" />
          </div>
          <span className="text-lg sm:text-xl font-extrabold text-white font-mono-num">
            {formatNum(stats.completedMissionsCount, lang)}/{formatNum(stats.totalMissionsCount, lang)}
          </span>
          <span className="text-[11px] text-neutral-400 leading-tight">
            {t.home.missionsDone}
          </span>
        </div>
      </div>

      {/* DAILY CHECK-IN + BOT STATUS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="empire-card rounded-3xl p-4 flex items-center justify-between gap-3 border-green-500/25">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-green-500/25 to-blue-500/20 border border-green-400/40 flex items-center justify-center text-green-400 shrink-0">
              <CalendarCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">
                {t.home.dailyCheckin} ({t.mining.day} {formatNum(user.nextStreakDay, lang)}/7)
              </p>
              <p className="text-[11px] text-green-400 font-mono-num font-semibold">
                +{formatNum(user.nextDailyReward, lang)} {t.home.pts}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={!user.canClaimDaily || busyKey === "daily"}
            onClick={onClaimDaily}
            className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              user.canClaimDaily
                ? "btn-imperial-gold"
                : "bg-green-500/15 border border-green-400/30 text-green-300 cursor-default"
            }`}
          >
            {user.canClaimDaily ? t.home.claimNow : t.home.claimedToday}
          </button>
        </div>
      </div>

      {/* LEVEL PROGRESS */}
      <Tilt3DCard className="p-4">
        <div className="flex items-center justify-between gap-3 mb-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-red-600 to-blue-600 flex items-center justify-center font-black text-white text-sm">
              {user.miningLevel}
            </div>
            <div>
              <p className="text-xs font-bold text-white">
                {t.home.levelLabel}: {lang === "fa" ? user.levelNameFa : user.levelNameEn}
              </p>
              <p className="text-[11px] text-neutral-400">
                {t.home.missionsDone}:{" "}
                {formatNum(stats.completedMissionsCount, lang)}/{formatNum(stats.totalMissionsCount, lang)}
              </p>
            </div>
          </div>
          <span className="text-xs font-mono-num font-bold text-red-300">
            {Math.round(user.levelProgressPct)}%
          </span>
        </div>
        <div className="h-2.5 rounded-full bg-black/70 border border-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-red-600 via-blue-600 to-green-500 transition-all duration-500"
            style={{ width: `${Math.max(6, user.levelProgressPct)}%` }}
          />
        </div>
        {user.nextLevel && (
          <p className="text-[11px] text-neutral-400 mt-2 flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {t.mining.nextLevel}: {lang === "fa" ? user.nextLevel.nameFa : user.nextLevel.nameEn}
          </p>
        )}
      </Tilt3DCard>

      {/* MISSIONS PREVIEW */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-2">
            <Gift className="w-4 h-4 text-red-400" />
            <span>{t.home.dailyMissions}</span>
          </h2>
          <button
            type="button"
            onClick={() => onNavigate("missions", "missions")}
            className="text-xs font-semibold text-red-300 hover:text-red-200 flex items-center gap-0.5 cursor-pointer"
          >
            <span>{t.home.viewAll}</span>
            <ArrowIcon className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          {dailyMissions.map((m) => (
            <div
              key={m.id}
              onClick={() => onNavigate("missions", "missions")}
              className={`empire-card rounded-2xl p-3.5 flex items-center justify-between gap-3 transition-all cursor-pointer ${
                m.status === "claimed" ? "opacity-45" : "hover:border-red-500/40"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-white/[0.06] border border-white/15 flex items-center justify-center text-red-400 shrink-0">
                  <AirdropParachuteIcon category={m.type} className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-white truncate">
                    {lang === "fa" ? m.titleFa : m.title}
                  </p>
                  <p className="text-[11px] text-neutral-400 truncate">
                    {lang === "fa" ? m.descriptionFa : m.description}
                  </p>
                </div>
              </div>
              <div className="shrink-0 text-end">
                <span className="text-xs font-extrabold font-mono-num text-green-400 block">
                  +{formatNum(m.rewardPoints, lang)}
                </span>
                <span
                  className={`text-[10px] font-semibold ${
                    m.status === "claimed"
                      ? "text-green-400"
                      : m.status === "completed"
                        ? "text-blue-400"
                        : "text-neutral-400"
                  }`}
                >
                  {t.missions.status[m.status]}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* INVITE BANNER */}
      <Tilt3DCard
        gold
        className="p-5 cursor-pointer"
        onClick={() => onNavigate("missions", "referrals")}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-red-300 text-xs font-bold">
              <Users className="w-4 h-4" />
              <span>+{formatNum(settings.referralRewardPoints, lang)} {t.home.pts} / {t.missions.perInvite}</span>
            </div>
            <h3 className="text-sm sm:text-base font-extrabold text-white">
              {t.home.inviteBannerTitle}
            </h3>
            <p className="text-xs text-neutral-300 leading-relaxed">
              {t.home.inviteBannerDesc}
            </p>
          </div>
          <div className="shrink-0 px-4 py-2.5 rounded-2xl btn-imperial-gold text-xs flex items-center gap-1.5">
            <span>{t.home.inviteAction}</span>
            <ArrowIcon className="w-4 h-4" />
          </div>
        </div>
      </Tilt3DCard>
    </div>
  );
}
