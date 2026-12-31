"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import {
  ArrowUpCircle,
  BatteryCharging,
  Calendar,
  Clock,
  Cpu,
  Crown,
  Flame,
  History,
  Lock,
  Pickaxe,
  Play,
  Shield,
  Sparkles,
  Zap,
} from "lucide-react";
import type { EmpireUser, HistoryItem, Lang, MiningUpgradeItem } from "@/types/empire";
import { COPY, formatDuration, formatNum } from "@/lib/i18n";
import { Tilt3DCard } from "./Tilt3DCard";

interface FloatingSpark {
  id: number;
  x: number;
  y: number;
  amount: number;
}

interface MiningViewProps {
  user: EmpireUser;
  upgrades: MiningUpgradeItem[];
  dailyRewards: number[];
  history: HistoryItem[];
  lang: Lang;
  onAction: (action: string, upgradeId?: number) => Promise<{ tapYield?: number } | null>;
  busyKey: string | null;
}

export function MiningView({
  user,
  upgrades,
  dailyRewards,
  history,
  lang,
  onAction,
  busyKey,
}: MiningViewProps) {
  const t = COPY[lang];
  const [liveUnclaimed, setLiveUnclaimed] = useState(user.miningBalance);
  const [liveRemaining, setLiveRemaining] = useState(user.sessionRemainingSec);
  const [liveEnergy, setLiveEnergy] = useState(user.energy);
  const [sparks, setSparks] = useState<FloatingSpark[]>([]);

  useEffect(() => {
    setLiveUnclaimed(user.miningBalance);
    setLiveRemaining(user.sessionRemainingSec);
    setLiveEnergy(user.energy);
  }, [user.miningBalance, user.sessionRemainingSec, user.energy]);

  // Real-time 1-second live ticker for smooth passive mining + countdown
  useEffect(() => {
    const interval = setInterval(() => {
      if (user.activeSession && liveRemaining > 0) {
        setLiveUnclaimed((prev) => prev + user.miningRatePerHour / 3600);
        setLiveRemaining((prev) => Math.max(0, prev - 1));
      }
      if (liveEnergy < user.maxEnergy) {
        // +3 energy / min => +1 energy every 20s
        setLiveEnergy((prev) => Math.min(user.maxEnergy, prev + 0.05));
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [user.activeSession, user.miningRatePerHour, user.maxEnergy, liveRemaining, liveEnergy]);

  const handleCoinTap = async (e: React.MouseEvent<HTMLButtonElement>) => {
    if (liveEnergy < 12 || busyKey === "mine-tap") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);

    const res = await onAction("tap");
    if (res?.tapYield) {
      const id = Date.now() + Math.random();
      setSparks((prev) => [...prev.slice(-8), { id, x, y, amount: res.tapYield! }]);
      setTimeout(() => {
        setSparks((prev) => prev.filter((s) => s.id !== id));
      }, 900);
    }
  };

  const energyPct = Math.min(100, (liveEnergy / Math.max(1, user.maxEnergy)) * 100);

  const renderUpgradeIcon = (icon: string) => {
    if (icon === "battery") return <BatteryCharging className="w-5 h-5 text-emerald-300" />;
    if (icon === "cpu") return <Cpu className="w-5 h-5 text-cyan-300" />;
    if (icon === "shield") return <Shield className="w-5 h-5 text-fuchsia-300" />;
    if (icon === "crown") return <Crown className="w-5 h-5 text-amber-300" />;
    return <Zap className="w-5 h-5 text-amber-300" />;
  };

  return (
    <div className="space-y-5 pb-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Pickaxe className="w-5 h-5 text-amber-400" />
            <span>{t.mining.title}</span>
          </h1>
          <p className="text-xs text-violet-200/75 mt-0.5">{t.mining.subtitle}</p>
        </div>
        <div className="px-3 py-1.5 rounded-2xl bg-amber-400/15 border border-amber-400/35 text-xs font-mono-num font-bold text-amber-200">
          Lv.{formatNum(user.miningLevel, lang)}
        </div>
      </div>

      {/* INTERACTIVE 3D MINING REACTOR CENTERPIECE */}
      <Tilt3DCard gold intensity={5} className="p-5 sm:p-6">
        {/* Live Unclaimed Display */}
        <div className="text-center space-y-1">
          <span className="text-xs font-semibold text-violet-200/80">
            {t.mining.unclaimed}
          </span>
          <div className="text-4xl sm:text-5xl font-black gold-gradient-text font-mono-num tracking-tight">
            {formatNum(Math.floor(liveUnclaimed), lang)}
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/45 border border-violet-400/30 text-xs">
            <Zap className="w-3.5 h-3.5 text-amber-300" />
            <span className="text-violet-200/80">{t.mining.rate}:</span>
            <span className="font-bold font-mono-num text-cyan-300">
              +{formatNum(user.miningRatePerHour, lang)} {t.mining.perHour}
            </span>
          </div>
        </div>

        {/* 3D Tactile Coin Reactor */}
        <div className="relative flex items-center justify-center my-6">
          {/* Outer Orbital SVG Rings */}
          <svg
            viewBox="0 0 280 280"
            className="w-60 h-60 sm:w-64 sm:h-64 absolute pointer-events-none"
          >
            <defs>
              <linearGradient id="ringGold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFE082" stopOpacity="0.9" />
                <stop offset="50%" stopColor="#8B5CF6" stopOpacity="0.3" />
                <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.85" />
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
              stroke="rgba(168, 85, 247, 0.45)"
              strokeWidth="1.2"
              strokeDasharray="4 6"
              className="origin-center animate-orbit-reverse"
            />
          </svg>

          {/* Ambient Volumetric Glow */}
          <div
            className={`absolute w-44 h-44 rounded-full blur-2xl transition-opacity duration-500 ${
              user.activeSession ? "opacity-90" : "opacity-55"
            }`}
            style={{
              background:
                "radial-gradient(circle, rgba(245,196,81,0.5) 0%, rgba(168,85,247,0.45) 55%, transparent 75%)",
            }}
          />

          {/* Clickable 3D Coin Button */}
          <button
            type="button"
            onClick={handleCoinTap}
            disabled={liveEnergy < 12 || busyKey === "mine-tap"}
            className="relative z-10 w-44 h-44 sm:w-48 sm:h-48 rounded-full overflow-hidden border-2 border-amber-300/75 shadow-[0_0_50px_rgba(168,85,247,0.55)] active:scale-95 transition-transform cursor-pointer group focus:outline-none"
            aria-label={t.mining.turboTap}
          >
            <Image
              src="/images/empire-coin.png"
              alt="Empire Mining Reactor Coin"
              fill
              sizes="192px"
              className="object-cover scale-110 group-hover:scale-115 transition-transform duration-200"
              priority
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-white/10 pointer-events-none" />
          </button>

          {/* Floating +PTS Sparks */}
          {sparks.map((s) => (
            <span
              key={s.id}
              style={{ left: `${s.x}%`, top: `${s.y}%` }}
              className="pointer-events-none absolute z-30 font-black text-lg text-amber-300 drop-shadow-[0_2px_10px_rgba(245,196,81,0.95)] font-mono-num animate-float-particle"
            >
              +{formatNum(s.amount, lang)}
            </span>
          ))}
        </div>

        {/* Turbo Pulse Hint */}
        <p className="text-center text-[11px] font-semibold text-amber-200/85 -mt-2 mb-4 flex items-center justify-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          <span>
            {t.mining.turboTap} (+
            {formatNum(Math.max(18, Math.round(user.miningRatePerHour / 12)), lang)}{" "}
            {t.home.pts})
          </span>
        </p>

        {/* Energy Gauge */}
        <div className="rounded-2xl bg-black/45 border border-violet-500/25 p-3.5 mb-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-bold text-white">
              <Flame className="w-4 h-4 text-cyan-300" />
              {t.mining.energyLabel}
            </span>
            <span className="font-mono-num font-bold text-cyan-300">
              {formatNum(Math.floor(liveEnergy), lang)} / {formatNum(user.maxEnergy, lang)}
            </span>
          </div>
          <div className="h-3 rounded-full bg-black/70 border border-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-violet-500 to-amber-400 transition-all duration-300"
              style={{ width: `${energyPct}%` }}
            />
          </div>
          {user.activeSession && (
            <div className="flex items-center justify-between text-[11px] text-violet-200/80 pt-1">
              <span className="flex items-center gap-1 text-emerald-300 font-semibold">
                <Clock className="w-3.5 h-3.5" />
                {t.mining.reactorActive}
              </span>
              <span className="font-mono-num text-amber-200">
                {t.mining.remainingTime}: {formatDuration(liveRemaining, lang)}
              </span>
            </div>
          )}
        </div>

        {/* Primary Reactor Controls: Start 6h Session & Claim Points */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            disabled={user.activeSession || liveEnergy < 100 || busyKey === "mine-start"}
            onClick={() => onAction("start")}
            className={`py-3.5 px-4 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer ${
              user.activeSession
                ? "bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 cursor-default"
                : "btn-imperial-violet"
            }`}
          >
            <Play className="w-4 h-4" />
            <span>
              {user.activeSession ? t.mining.reactorActive : t.mining.startReactor}
            </span>
          </button>

          <button
            type="button"
            disabled={liveUnclaimed < 1 || busyKey === "mine-claim"}
            onClick={() => onAction("claim")}
            className={`py-3.5 px-4 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer ${
              liveUnclaimed >= 1
                ? "btn-imperial-gold"
                : "bg-white/[0.05] border border-white/10 text-violet-300/50 cursor-not-allowed"
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>
              {t.mining.claimPoints} ({formatNum(Math.floor(liveUnclaimed), lang)})
            </span>
          </button>
        </div>
      </Tilt3DCard>

      {/* 7-DAY DAILY LOGIN CALENDAR */}
      <Tilt3DCard className="p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
            <Calendar className="w-4 h-4 text-amber-400" />
            <span>{t.mining.dailyCalendar}</span>
          </h2>
          <button
            type="button"
            disabled={!user.canClaimDaily || busyKey === "daily"}
            onClick={() => onAction("daily")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
              user.canClaimDaily
                ? "btn-imperial-gold"
                : "bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 cursor-default"
            }`}
          >
            {user.canClaimDaily ? t.home.claimNow : t.home.claimedToday}
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {dailyRewards.map((amt, idx) => {
            const dayNum = idx + 1;
            const completed = dayNum <= user.dailyStreak;
            const isToday = user.canClaimDaily && dayNum === user.nextStreakDay;
            return (
              <div
                key={dayNum}
                className={`rounded-2xl p-2 text-center border transition-all ${
                  isToday
                    ? "bg-gradient-to-b from-amber-400/30 to-violet-600/30 border-amber-300 shadow-[0_0_18px_-4px_rgba(245,196,81,0.7)]"
                    : completed
                      ? "bg-emerald-500/15 border-emerald-400/40"
                      : "bg-black/35 border-white/[0.07]"
                }`}
              >
                <span className="text-[10px] text-violet-200/75 block">
                  {t.mining.day} {formatNum(dayNum, lang)}
                </span>
                <span
                  className={`text-[11px] font-extrabold font-mono-num block mt-1 ${
                    isToday
                      ? "text-amber-200"
                      : completed
                        ? "text-emerald-300"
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

      {/* LEVEL UP PROGRESSION CARD */}
      <Tilt3DCard gold={user.canLevelUp} className="p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Crown className="w-4 h-4 text-amber-300" />
              <span>{t.mining.levelSystem}</span>
            </h2>
            <p className="text-xs text-violet-200/80 mt-0.5">
              {lang === "fa" ? user.levelNameFa : user.levelNameEn} (Lv.
              {formatNum(user.miningLevel, lang)})
            </p>
          </div>
          {user.nextLevel ? (
            <button
              type="button"
              disabled={!user.canLevelUp || busyKey === "level_up"}
              onClick={() => onAction("level_up")}
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                user.canLevelUp
                  ? "btn-imperial-gold"
                  : "bg-white/[0.06] border border-white/10 text-violet-300/60 cursor-not-allowed"
              }`}
            >
              {t.mining.upgradeToLevel} {formatNum(user.nextLevel.level, lang)}
            </button>
          ) : (
            <span className="text-xs font-bold text-amber-300">
              {t.mining.maxLevelReached}
            </span>
          )}
        </div>

        {user.nextLevel && (
          <>
            <div className="h-2.5 rounded-full bg-black/55 border border-violet-500/20 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-violet-500 to-amber-400 transition-all duration-500"
                style={{ width: `${Math.max(6, user.levelProgressPct)}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-violet-200/80">
              <span>
                {lang === "fa" ? "پاداش سطح بعدی:" : "Next Level Bonus:"}{" "}
                <strong className="text-emerald-300 font-mono-num">
                  +{formatNum(user.nextLevel.baseRateBonus, lang)}/h & +
                  {formatNum(user.nextLevel.baseEnergyBonus, lang)} ⚡
                </strong>
              </span>
              <span>
                {lang === "fa" ? "هزینه ارتقا:" : "Cost:"}{" "}
                <strong className="text-amber-300 font-mono-num">
                  {formatNum(user.nextLevel.levelUpPointCost, lang)} {t.home.pts}
                </strong>
              </span>
            </div>
          </>
        )}
      </Tilt3DCard>

      {/* SPEED & ENERGY UPGRADES */}
      <section className="space-y-3">
        <h2 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-2">
          <Zap className="w-4 h-4 text-cyan-300" />
          <span>{t.mining.upgradesTitle}</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {upgrades.map((u) => {
            const canAfford = user.points >= u.nextCost && !u.lockedByLevel && !u.isMaxed;
            return (
              <div
                key={u.id}
                className="empire-card rounded-2xl p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-violet-500/20 border border-violet-400/35 flex items-center justify-center shrink-0">
                    {renderUpgradeIcon(u.icon)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-extrabold text-white truncate">
                        {lang === "fa" ? u.nameFa : u.name}
                      </h3>
                      <span className="px-2 py-0.5 rounded-full bg-white/[0.07] text-[10px] font-mono-num font-bold text-amber-200">
                        Lv.{formatNum(u.currentLevel, lang)}/{formatNum(u.maxLevel, lang)}
                      </span>
                    </div>
                    <p className="text-xs text-violet-200/75 mt-1 leading-relaxed">
                      {lang === "fa" ? u.descriptionFa : u.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                  <div className="text-[11px] font-mono-num space-x-2">
                    {u.rateBonus > 0 && (
                      <span className="text-amber-300 font-bold">
                        +{formatNum(u.rateBonus, lang)}/h
                      </span>
                    )}
                    {u.energyBonus > 0 && (
                      <span className="text-cyan-300 font-bold">
                        +{formatNum(u.energyBonus, lang)} ⚡
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={!canAfford || busyKey === `upg-${u.id}`}
                    onClick={() => onAction("upgrade", u.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                      u.isMaxed
                        ? "bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 cursor-default"
                        : u.lockedByLevel
                          ? "bg-white/[0.05] border border-white/10 text-violet-300/60 cursor-not-allowed"
                          : canAfford
                            ? "btn-imperial-gold"
                            : "bg-white/[0.06] border border-white/10 text-violet-300/60 cursor-not-allowed"
                    }`}
                  >
                    {u.isMaxed ? (
                      <span>{t.mining.maxed}</span>
                    ) : u.lockedByLevel ? (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        <span>
                          {t.mining.levelReq} {formatNum(u.levelRequired, lang)}
                        </span>
                      </>
                    ) : (
                      <>
                        <ArrowUpCircle className="w-3.5 h-3.5" />
                        <span>
                          {t.mining.upgradeBtn} ({formatNum(u.nextCost, lang)})
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* REAL MINING & REWARD HISTORY */}
      <section className="space-y-3">
        <h2 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-2">
          <History className="w-4 h-4 text-violet-400" />
          <span>{t.mining.historyTitle}</span>
        </h2>

        <div className="empire-card rounded-3xl divide-y divide-white/[0.06] overflow-hidden">
          {history.length === 0 ? (
            <div className="p-6 text-center text-xs text-violet-200/70">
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
                  <p className="text-[10px] text-violet-300/70 font-mono-num mt-0.5">
                    {new Date(h.createdAt).toLocaleString(lang === "fa" ? "fa-IR" : "en-US")}
                  </p>
                </div>
                <span
                  className={`shrink-0 text-xs font-extrabold font-mono-num ${
                    h.amount > 0
                      ? "text-emerald-300"
                      : h.amount < 0
                        ? "text-rose-400"
                        : "text-cyan-300"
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
