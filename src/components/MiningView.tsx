"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import {
  Calendar,
  Clock,
  Crown,
  History,
  Pickaxe,
  Play,
  Sparkles,
  Zap,
} from "lucide-react";
import type { EmpireUser, HistoryItem, Lang } from "@/types/empire";
import { COPY, formatDuration, formatNum } from "@/lib/i18n";
import { Tilt3DCard } from "./Tilt3DCard";

interface MiningViewProps {
  user: EmpireUser;
  dailyRewards: number[];
  history: HistoryItem[];
  lang: Lang;
  onAction: (action: string) => Promise<void>;
  busyKey: string | null;
}

export function MiningView({
  user,
  dailyRewards,
  history,
  lang,
  onAction,
  busyKey,
}: MiningViewProps) {
  const t = COPY[lang];
  const [liveRemaining, setLiveRemaining] = useState(user.sessionRemainingSec);
  const [liveAccumulated, setLiveAccumulated] = useState(user.miningBalance);

  useEffect(() => {
    setLiveRemaining(user.sessionRemainingSec);
    setLiveAccumulated(user.miningBalance);
  }, [user.sessionRemainingSec, user.miningBalance]);

  // Live countdown + accumulation — server-timed session, survives refresh/exit
  useEffect(() => {
    if (!user.activeSession) return;
    const interval = setInterval(() => {
      setLiveRemaining((prev) => Math.max(0, prev - 1));
      setLiveAccumulated((prev) =>
        Math.min(user.miningReward, prev + user.miningReward / (12 * 3600))
      );
    }, 1000);
    return () => clearInterval(interval);
  }, [user.activeSession, user.miningReward]);

  const busy = busyKey === "mine-start" || busyKey === "mine-claim";
  const hasSession = user.activeSession || user.completedSession;
  const claimableNow = hasSession ? Math.floor(liveAccumulated) : 0;

  return (
    <div className="space-y-5 pb-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Pickaxe className="w-5 h-5 text-red-500" />
            <span>{t.mining.title}</span>
          </h1>
          <p className="text-xs text-neutral-400 mt-0.5">{t.mining.subtitle}</p>
        </div>
        <div className="px-3 py-1.5 rounded-2xl bg-red-600/15 border border-red-500/35 text-xs font-mono-num font-bold text-red-300">
          Lv.{formatNum(user.miningLevel, lang)}
        </div>
      </div>

      {/* MINING REACTOR */}
      <Tilt3DCard gold intensity={5} className="p-5 sm:p-6">
        <div className="text-center space-y-1">
          <span className="text-xs font-semibold text-neutral-400">
            {hasSession ? t.mining.unclaimed : t.mining.unclaimed}
          </span>
          <div className="text-4xl sm:text-5xl font-black gold-gradient-text font-mono-num tracking-tight">
            {formatNum(claimableNow, lang)}
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/60 border border-white/15 text-xs">
            <Zap className="w-3.5 h-3.5 text-green-400" />
            <span className="text-neutral-300">{t.mining.rate}:</span>
            <span className="font-bold font-mono-num text-green-400">
              {formatNum(user.miningReward, lang)} {t.mining.perHour}
            </span>
          </div>
        </div>

        {/* TED Coin Reactor */}
        <div className="relative flex items-center justify-center my-6">
          <svg
            viewBox="0 0 280 280"
            className="w-60 h-60 sm:w-64 sm:h-64 absolute pointer-events-none"
          >
            <defs>
              <linearGradient id="ringGold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ef4444" stopOpacity="0.9" />
                <stop offset="50%" stopColor="#3b82f6" stopOpacity="0.3" />
                <stop offset="100%" stopColor="#22c55e" stopOpacity="0.85" />
              </linearGradient>
            </defs>
            <circle
              cx="140"
              cy="140"
              r="126"
              fill="none"
              stroke="url(#ringGold)"
              strokeWidth="1.5"
              strokeDasharray="10 8"
              className="origin-center animate-orbit"
            />
            <circle
              cx="140"
              cy="140"
              r="110"
              fill="none"
              stroke="rgba(255,255,255,0.25)"
              strokeWidth="1.2"
              strokeDasharray="4 6"
              className="origin-center animate-orbit-reverse"
            />
          </svg>

          <div
            className={`absolute w-44 h-44 rounded-full blur-2xl transition-opacity duration-500 ${
              user.activeSession || user.completedSession ? "opacity-90" : "opacity-50"
            }`}
            style={{
              background:
                "radial-gradient(circle, rgba(220,38,38,0.5) 0%, rgba(37,99,235,0.4) 55%, transparent 75%)",
            }}
          />

          <button
            type="button"
            onClick={() => onAction("start")}
            disabled={user.activeSession || user.completedSession || busy}
            className="relative z-10 w-44 h-44 sm:w-48 sm:h-48 rounded-full overflow-hidden border-2 border-red-500/70 shadow-[0_0_50px_rgba(220,38,38,0.45)] active:scale-95 transition-transform cursor-pointer group focus:outline-none disabled:cursor-default"
            aria-label={t.mining.startReactor}
          >
            <Image
              src="/images/empire-coin.png"
              alt="TED Token Mining Coin"
              fill
              sizes="192px"
              className="object-cover scale-110 group-hover:scale-115 transition-transform duration-200"
              priority
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-white/10 pointer-events-none" />
            {!user.activeSession && !user.completedSession && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/45">
                <Play className="w-8 h-8 text-white" />
                <span className="text-xs font-black text-white px-3 text-center">
                  {t.mining.startReactor}
                </span>
              </div>
            )}
            {user.activeSession && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/55">
                <Clock className="w-7 h-7 text-green-400 animate-pulse" />
                <span className="text-lg font-black text-white font-mono-num">
                  {formatDuration(liveRemaining, lang)}
                </span>
              </div>
            )}
          </button>
        </div>

        {/* Session status */}
        {user.activeSession && (
          <div className="rounded-2xl bg-black/60 border border-green-500/25 p-3.5 mb-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-bold text-green-400">
                <Clock className="w-4 h-4" />
                {t.mining.reactorActive}
              </span>
              <span className="font-mono-num text-blue-300">
                {t.mining.remainingTime}: {formatDuration(liveRemaining, lang)}
              </span>
            </div>
            <div className="h-3 rounded-full bg-black/80 border border-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-red-600 via-blue-600 to-green-500 transition-all duration-300"
                style={{ width: `${user.sessionProgressPct}%` }}
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            disabled={user.activeSession || user.completedSession || busy}
            onClick={() => onAction("start")}
            className={`py-3.5 px-4 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all ${
              user.activeSession || user.completedSession
                ? "bg-white/[0.04] border border-white/10 text-neutral-600 cursor-not-allowed opacity-50"
                : "btn-imperial-gold cursor-pointer"
            }`}
          >
            <Play className="w-4 h-4" />
            <span>
              {user.activeSession
                ? t.mining.reactorActive
                : user.completedSession
                  ? t.mining.claimPoints
                  : t.mining.startReactor}
            </span>
          </button>

          <button
            type="button"
            disabled={!hasSession || claimableNow < 1 || busy}
            onClick={() => onAction("claim")}
            className={`py-3.5 px-4 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer ${
              hasSession && claimableNow >= 1
                ? "btn-imperial-violet"
                : "bg-white/[0.05] border border-white/10 text-neutral-500 cursor-not-allowed"
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>
              {t.mining.claimPoints} ({formatNum(claimableNow, lang)})
            </span>
          </button>
        </div>
      </Tilt3DCard>

      {/* 7-DAY DAILY CALENDAR */}
      <Tilt3DCard className="p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
            <Calendar className="w-4 h-4 text-red-400" />
            <span>{t.mining.dailyCalendar}</span>
          </h2>
          <button
            type="button"
            disabled={!user.canClaimDaily || busyKey === "daily"}
            onClick={() => onAction("daily")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
              user.canClaimDaily
                ? "btn-imperial-gold"
                : "bg-green-500/15 border border-green-400/35 text-green-300 cursor-default"
            }`}
          >
            {user.canClaimDaily ? t.home.claimNow : t.home.claimedToday}
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {dailyRewards.map((amt, idx) => {
            const dayNum = idx + 1;
            const completed = dayNum <= user.dailyStreak && user.dailyStreak > 0;
            const isToday = user.canClaimDaily && dayNum === user.nextStreakDay;
            return (
              <div
                key={dayNum}
                className={`rounded-2xl p-2 text-center border transition-all ${
                  isToday
                    ? "bg-gradient-to-b from-red-600/30 to-blue-600/20 border-red-400 shadow-[0_0_18px_-4px_rgba(220,38,38,0.7)]"
                    : completed
                      ? "bg-green-500/15 border-green-400/40"
                      : "bg-black/50 border-white/[0.08]"
                }`}
              >
                <span className="text-[10px] text-neutral-400 block">
                  {t.mining.day} {formatNum(dayNum, lang)}
                </span>
                <span
                  className={`text-[11px] font-extrabold font-mono-num block mt-1 ${
                    isToday
                      ? "text-red-300"
                      : completed
                        ? "text-green-400"
                        : "text-white"
                  }`}
                >
                  +{formatNum(amt, lang)}
                </span>
              </div>
            );
          })}
        </div>
      </Tilt3DCard>

      {/* LEVEL */}
      <Tilt3DCard className="p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Crown className="w-4 h-4 text-red-400" />
              <span>{t.mining.levelSystem}</span>
            </h2>
            <p className="text-xs text-neutral-400 mt-0.5">
              {lang === "fa" ? user.levelNameFa : user.levelNameEn} (Lv.
              {formatNum(user.miningLevel, lang)}/10)
            </p>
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
          <p className="text-[11px] text-neutral-400">
            {t.mining.nextLevel}:{" "}
            <strong className="text-white">
              {lang === "fa" ? user.nextLevel.nameFa : user.nextLevel.nameEn}
            </strong>{" "}
            ({formatNum(user.nextLevel.minEarned, lang)} {t.home.pts})
          </p>
        )}
      </Tilt3DCard>

      {/* HISTORY */}
      <section className="space-y-3">
        <h2 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-2">
          <History className="w-4 h-4 text-blue-400" />
          <span>{t.mining.historyTitle}</span>
        </h2>

        <div className="empire-card rounded-3xl divide-y divide-white/[0.06] overflow-hidden">
          {history.length === 0 ? (
            <div className="p-6 text-center text-xs text-neutral-500">
              {t.mining.noHistory}
            </div>
          ) : (
            history.slice(0, 15).map((h) => (
              <div
                key={h.id}
                className="px-4 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">
                    {lang === "fa" ? h.descriptionFa : h.description}
                  </p>
                  <p className="text-[10px] text-neutral-500 font-mono-num mt-0.5">
                    {new Date(h.createdAt).toLocaleString(lang === "fa" ? "fa-IR" : "en-US")}
                  </p>
                </div>
                <span
                  className={`shrink-0 text-xs font-extrabold font-mono-num ${
                    h.amount > 0
                      ? "text-green-400"
                      : h.amount < 0
                        ? "text-red-400"
                        : "text-blue-400"
                  }`}
                >
                  {h.amount > 0 ? "+" : ""}
                  {formatNum(h.amount, lang)}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
