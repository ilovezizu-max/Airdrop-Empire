"use client";

import React from "react";
import Image from "next/image";
import {
  ArrowUpRight,
  Bot,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Flame,
  Gift,
  Pickaxe,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Zap,
} from "lucide-react";
import type { DashboardPayload, Lang, TabKey } from "@/types/empire";
import { COPY, formatEndDate, formatNum } from "@/lib/i18n";
import { Tilt3DCard } from "./Tilt3DCard";
import { AirdropParachuteIcon, ProjectCrest } from "./ImperialIcons";

interface HomeViewProps {
  data: DashboardPayload;
  lang: Lang;
  botConnected: boolean;
  botUsername: string | null;
  onNavigate: (tab: TabKey, subTab?: "missions" | "referrals") => void;
  onClaimDaily: () => Promise<void>;
  onParticipateAirdrop: (airdropId: number) => Promise<void>;
  busyKey: string | null;
}

export function HomeView({
  data,
  lang,
  botConnected,
  botUsername,
  onNavigate,
  onClaimDaily,
  onParticipateAirdrop,
  busyKey,
}: HomeViewProps) {
  const t = COPY[lang];
  const { user, stats, featuredAirdrops, missions, settings } = data;
  const ArrowIcon = lang === "fa" ? ChevronLeft : ChevronRight;
  const dailyMissions = missions.slice(0, 4);

  return (
    <div className="space-y-5 pb-6">
      {/* HERO 3D BALANCE & CREST CARD */}
      <Tilt3DCard gold intensity={6} className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2.5 flex-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-500/20 border border-violet-400/35 text-[11px] font-semibold text-violet-200">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>{t.home.heroBadge}</span>
            </div>

            <div>
              <p className="text-xs text-violet-200/75">{t.home.pointsBalance}</p>
              <div className="flex items-baseline gap-2 mt-0.5 flex-wrap">
                <span className="text-3xl sm:text-4xl font-black gold-gradient-text font-mono-num tracking-tight">
                  {formatNum(user.points, lang)}
                </span>
                <span className="text-xs font-bold uppercase tracking-wider text-amber-300/90">
                  {t.home.pts}
                </span>
              </div>
            </div>

            {/* Live Mining Yield Pill */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-black/45 border border-amber-400/25 text-xs">
              <span
                className={`w-2 h-2 rounded-full ${
                  user.activeSession
                    ? "bg-emerald-400 shadow-[0_0_10px_#10B981] animate-pulse"
                    : "bg-amber-400"
                }`}
              />
              <span className="text-violet-100/80">
                {t.home.hourlyIncome}:
              </span>
              <span className="font-bold font-mono-num text-amber-300">
                +{formatNum(user.miningRatePerHour, lang)}/h
              </span>
            </div>
          </div>

          {/* 3D Sculpted Empire Coin Emblem */}
          <button
            type="button"
            onClick={() => onNavigate("mining")}
            className="relative shrink-0 w-24 h-24 sm:w-28 sm:h-28 group focus:outline-none"
            aria-label={t.home.quickMine}
          >
            <div className="absolute -inset-2 rounded-full bg-gradient-to-tr from-violet-600/45 via-amber-400/30 to-cyan-400/30 blur-xl animate-pulse-aura" />
            <div className="relative w-full h-full rounded-full overflow-hidden border-2 border-amber-400/60 shadow-[0_12px_35px_rgba(245,196,81,0.45)] animate-float group-hover:scale-105 transition-transform">
              <Image
                src="/images/empire-coin.png"
                alt="Airdrop Empire 3D Crest"
                fill
                sizes="112px"
                className="object-cover scale-110"
                priority
              />
            </div>
          </button>
        </div>

        {/* Hero Action Row */}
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
            onClick={() => onNavigate("airdrops")}
            className="btn-imperial-violet rounded-2xl py-3 px-4 flex items-center justify-center gap-2 text-xs sm:text-sm cursor-pointer"
          >
            <Flame className="w-4 h-4 text-amber-300" />
            <span>
              {formatNum(stats.activeAirdropsCount, lang)} {t.home.activeAirdrops}
            </span>
          </button>
        </div>
      </Tilt3DCard>

      {/* 3 REAL KPI STAT CARDS */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="empire-card rounded-2xl p-3.5 flex flex-col gap-1.5">
          <div className="w-8 h-8 rounded-xl bg-cyan-400/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
            <Flame className="w-4 h-4" />
          </div>
          <span className="text-lg sm:text-xl font-extrabold text-white font-mono-num">
            {formatNum(stats.activeAirdropsCount, lang)}
          </span>
          <span className="text-[11px] text-violet-200/75 leading-tight">
            {t.home.activeAirdrops}
          </span>
        </div>

        <div className="empire-card rounded-2xl p-3.5 flex flex-col gap-1.5">
          <div className="w-8 h-8 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-300">
            <Zap className="w-4 h-4" />
          </div>
          <span className="text-lg sm:text-xl font-extrabold text-amber-300 font-mono-num">
            +{formatNum(user.miningRatePerHour, lang)}
          </span>
          <span className="text-[11px] text-violet-200/75 leading-tight">
            {t.home.hourlyIncome}
          </span>
        </div>

        <div className="empire-card rounded-2xl p-3.5 flex flex-col gap-1.5">
          <div className="w-8 h-8 rounded-xl bg-fuchsia-500/15 border border-fuchsia-400/30 flex items-center justify-center text-fuchsia-300">
            <Trophy className="w-4 h-4" />
          </div>
          <span className="text-lg sm:text-xl font-extrabold text-white font-mono-num">
            #{formatNum(user.rank, lang)}
          </span>
          <span className="text-[11px] text-violet-200/75 leading-tight">
            {t.home.userRank}
          </span>
        </div>
      </div>

      {/* DAILY CHECK-IN BANNER + TELEGRAM BOT LIVE STATUS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="empire-card rounded-3xl p-4 flex items-center justify-between gap-3 border-emerald-400/25">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-400/25 to-cyan-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300 shrink-0">
              <CalendarCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">
                {t.home.dailyCheckin} ({t.mining.day} {formatNum(user.nextStreakDay, lang)}/7)
              </p>
              <p className="text-[11px] text-emerald-300 font-mono-num font-semibold">
                +{formatNum(user.nextDailyReward, lang)} {t.home.pts} + ⚡ Full Energy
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
                : "bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 cursor-default"
            }`}
          >
            {user.canClaimDaily ? t.home.claimNow : t.home.claimedToday}
          </button>
        </div>

        <div className="empire-card rounded-3xl p-4 flex items-center justify-between gap-3 border-violet-400/30">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-cyan-500/25 to-violet-600/30 border border-cyan-400/35 flex items-center justify-center text-cyan-300 shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <p className="text-xs font-bold text-white truncate">
                  {botUsername ? `@${botUsername}` : t.topBar.botOnline}
                </p>
              </div>
              <p className="text-[11px] text-violet-200/75 truncate">
                {botConnected
                  ? lang === "fa"
                    ? "اتصال زنده به Telegram Bot API فعال است"
                    : "Live Telegram Bot API connected"
                  : lang === "fa"
                    ? "پنل مدیریت ← تنظیمات اتصال ربات"
                    : "Admin Panel ← Bot Settings"}
              </p>
            </div>
          </div>
          <span className="shrink-0 px-2.5 py-1 rounded-full bg-emerald-400/15 border border-emerald-400/35 text-[10px] font-bold text-emerald-300 inline-flex items-center gap-1">
            <ShieldCheck className="w-3 h-3" />
            API
          </span>
        </div>
      </div>

      {/* USER LEVEL & PROGRESS STRIP */}
      <Tilt3DCard className="p-4">
        <div className="flex items-center justify-between gap-3 mb-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-amber-400 flex items-center justify-center font-black text-black text-sm">
              {user.miningLevel}
            </div>
            <div>
              <p className="text-xs font-bold text-white">
                {lang === "fa" ? user.levelNameFa : user.levelNameEn}
              </p>
              <p className="text-[11px] text-violet-200/70">
                {t.profile.level} {formatNum(user.miningLevel, lang)} • {t.home.missionsDone}:{" "}
                {formatNum(stats.completedMissionsCount, lang)}/{formatNum(stats.totalMissionsCount, lang)}
              </p>
            </div>
          </div>
          <span className="text-xs font-mono-num font-bold text-amber-300">
            {Math.round(user.levelProgressPct)}%
          </span>
        </div>
        <div className="h-2.5 rounded-full bg-black/55 border border-violet-500/20 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-amber-400 transition-all duration-500"
            style={{ width: `${Math.max(6, user.levelProgressPct)}%` }}
          />
        </div>
      </Tilt3DCard>

      {/* NEW & CONFIRMED AIRDROPS SHOWCASE */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-2">
            <Flame className="w-4 h-4 text-amber-400" />
            <span>{t.home.newProjects}</span>
          </h2>
          <button
            type="button"
            onClick={() => onNavigate("airdrops")}
            className="text-xs font-semibold text-amber-300 hover:text-amber-200 flex items-center gap-0.5 cursor-pointer"
          >
            <span>{t.home.viewAll}</span>
            <ArrowIcon className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {featuredAirdrops.slice(0, 4).map((item) => {
            const endDate = formatEndDate(item.endAt, lang);
            return (
              <Tilt3DCard key={item.id} className="p-4 flex flex-col justify-between gap-3">
                <div className="flex items-start gap-3">
                  <ProjectCrest
                    symbol={item.logoSymbol}
                    color={item.logoColor}
                    accent={item.logoAccent}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-extrabold text-white truncate">
                        {lang === "fa" ? item.nameFa : item.name}
                      </h3>
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          item.status === "claim_open"
                            ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-300"
                            : item.status === "confirmed"
                              ? "bg-amber-400/20 border-amber-400/40 text-amber-200"
                              : "bg-violet-500/20 border-violet-400/40 text-violet-200"
                        }`}
                      >
                        {t.airdrops.statuses[item.status as keyof typeof t.airdrops.statuses] ??
                          item.status}
                      </span>
                    </div>
                    <p className="text-xs text-violet-200/75 line-clamp-2 mt-1 leading-relaxed">
                      {lang === "fa" ? item.descriptionFa : item.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.07]">
                  <div>
                    <span className="text-[10px] text-violet-300/70 block">
                      {t.airdrops.estReward}
                    </span>
                    <span className="text-xs font-extrabold text-amber-300 font-mono-num">
                      {item.estimatedReward}
                    </span>
                  </div>
                  <div className="text-end">
                    <span className="text-[10px] text-violet-300/70 block">
                      {formatNum(endDate.daysLeft, lang)} {t.common.daysLeft}
                    </span>
                    <button
                      type="button"
                      disabled={item.userJoined || busyKey === `drop-${item.id}`}
                      onClick={() => onParticipateAirdrop(item.id)}
                      className={`mt-0.5 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer inline-flex items-center gap-1 ${
                        item.userJoined
                          ? "bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 cursor-default"
                          : "btn-imperial-violet"
                      }`}
                    >
                      {item.userJoined
                        ? t.airdrops.joinedDone
                        : `+${formatNum(item.rewardPoints, lang)} ${t.home.pts}`}
                      {!item.userJoined && <ArrowUpRight className="w-3 h-3" />}
                    </button>
                  </div>
                </div>
              </Tilt3DCard>
            );
          })}
        </div>
      </section>

      {/* DAILY MISSIONS PREVIEW */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-2">
            <Gift className="w-4 h-4 text-fuchsia-400" />
            <span>{t.home.dailyMissions}</span>
          </h2>
          <button
            type="button"
            onClick={() => onNavigate("missions", "missions")}
            className="text-xs font-semibold text-amber-300 hover:text-amber-200 flex items-center gap-0.5 cursor-pointer"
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
              className="empire-card rounded-2xl p-3.5 flex items-center justify-between gap-3 hover:border-amber-400/40 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-violet-500/20 border border-violet-400/35 flex items-center justify-center text-amber-300 shrink-0">
                  <AirdropParachuteIcon category={m.type} className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-white truncate">
                    {lang === "fa" ? m.titleFa : m.title}
                  </p>
                  <p className="text-[11px] text-violet-200/70 truncate">
                    {lang === "fa" ? m.descriptionFa : m.description}
                  </p>
                </div>
              </div>
              <div className="shrink-0 text-end">
                <span className="text-xs font-extrabold font-mono-num text-amber-300 block">
                  +{formatNum(m.rewardPoints, lang)}
                </span>
                <span
                  className={`text-[10px] font-semibold ${
                    m.status === "claimed"
                      ? "text-emerald-300"
                      : m.status === "completed"
                        ? "text-cyan-300"
                        : "text-violet-300/80"
                  }`}
                >
                  {t.missions.status[m.status]}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* INVITE FRIENDS SYNDICATE BANNER */}
      <Tilt3DCard
        gold
        className="p-5 cursor-pointer"
        onClick={() => onNavigate("missions", "referrals")}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-amber-300 text-xs font-bold">
              <Users className="w-4 h-4" />
              <span>+{formatNum(settings.referralRewardPoints, lang)} {t.home.pts} / Invite</span>
            </div>
            <h3 className="text-sm sm:text-base font-extrabold text-white">
              {t.home.inviteBannerTitle}
            </h3>
            <p className="text-xs text-violet-100/80 leading-relaxed">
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
