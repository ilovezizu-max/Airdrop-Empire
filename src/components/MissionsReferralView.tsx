"use client";

import React, { useState } from "react";
import {
  Award,
  CheckCircle2,
  Copy,
  ExternalLink,
  Gift,
  Send,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import type { EmpireUser, Lang, MissionItem, TopReferrer } from "@/types/empire";
import { COPY, formatNum } from "@/lib/i18n";
import { Tilt3DCard } from "./Tilt3DCard";
import { AirdropParachuteIcon } from "./ImperialIcons";

export interface ReferralsPayload {
  referralCode: string;
  botUsername: string | null;
  telegramBotLink: string;
  miniAppDirectLink: string;
  rewardPerInvite: number;
  totalReferralEarnings: number;
  tier: {
    current: {
      tier: number;
      nameEn: string;
      nameFa: string;
      minInvites: number;
      bonusPerInvite: number;
      color: string;
    };
    next: {
      tier: number;
      nameEn: string;
      nameFa: string;
      minInvites: number;
      bonusPerInvite: number;
      color: string;
    } | null;
  };
  tiers: {
    tier: number;
    nameEn: string;
    nameFa: string;
    minInvites: number;
    bonusPerInvite: number;
    color: string;
  }[];
  invitedUsers: {
    id: number;
    firstName: string;
    lastName: string | null;
    username: string | null;
    miningLevel: number;
    totalEarned: number;
    createdAt: string;
  }[];
  leaderboard: TopReferrer[];
}

interface MissionsReferralViewProps {
  user: EmpireUser;
  missions: MissionItem[];
  referrals: ReferralsPayload | null;
  lang: Lang;
  initialSubTab: "missions" | "referrals";
  onMissionAction: (mission: MissionItem, step: "start" | "verify" | "claim") => Promise<void>;
  onApplyReferralCode: (code: string) => Promise<void>;
  busyKey: string | null;
}

const MISSION_TYPES = [
  "all",
  "daily",
  "telegram_channel",
  "invite_friends",
  "visit_project",
  "special",
] as const;

export function MissionsReferralView({
  user,
  missions,
  referrals,
  lang,
  initialSubTab,
  onMissionAction,
  onApplyReferralCode,
  busyKey,
}: MissionsReferralViewProps) {
  const t = COPY[lang];
  const [subTab, setSubTab] = useState<"missions" | "referrals">(initialSubTab);
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [inputCode, setInputCode] = useState("");

  React.useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const filteredMissions =
    typeFilter === "all"
      ? missions
      : missions.filter((m) => m.type === typeFilter);

  const copyText = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // fallback
    }
  };

  const shareTelegramUrl = referrals
    ? `https://t.me/share/url?url=${encodeURIComponent(
        referrals.telegramBotLink
      )}&text=${encodeURIComponent(
        lang === "fa"
          ? "🚀 بیا داخل Airdrop Empire Telegram امتیاز استخراج کنیم و ایردراپ‌های تأییدشده بگیریم!"
          : "🚀 Join me on Airdrop Empire Telegram Mini App to mine points & claim verified airdrops!"
      )}`
    : "#";

  return (
    <div className="space-y-5 pb-6">
      {/* Sub-tab Switcher */}
      <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-[#120D22] border border-violet-500/25">
        <button
          type="button"
          onClick={() => setSubTab("missions")}
          className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
            subTab === "missions"
              ? "bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-[0_8px_20px_-6px_rgba(168,85,247,0.8)]"
              : "text-violet-200/75 hover:text-white"
          }`}
        >
          <Gift className="w-4 h-4" />
          <span>{t.missions.tabMissions}</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab("referrals")}
          className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
            subTab === "referrals"
              ? "bg-gradient-to-r from-amber-500 to-yellow-400 text-black shadow-[0_8px_20px_-6px_rgba(245,196,81,0.8)]"
              : "text-violet-200/75 hover:text-white"
          }`}
        >
          <Users className="w-4 h-4" />
          <span>{t.missions.tabReferrals}</span>
        </button>
      </div>

      {/* === MISSIONS PANEL === */}
      {subTab === "missions" && (
        <div className="space-y-4">
          {/* Mission Type Filters */}
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {MISSION_TYPES.map((mt) => {
              const active = typeFilter === mt;
              return (
                <button
                  key={mt}
                  type="button"
                  onClick={() => setTypeFilter(mt)}
                  className={`shrink-0 px-3.5 py-2 rounded-2xl text-xs font-bold border transition-all cursor-pointer ${
                    active
                      ? "bg-violet-600/80 border-amber-300/60 text-white"
                      : "bg-[#141026]/80 border-violet-500/20 text-violet-200/80 hover:border-violet-400/50"
                  }`}
                >
                  {t.missions.types[mt as keyof typeof t.missions.types]}
                </button>
              );
            })}
          </div>

          {/* Missions List */}
          <div className="space-y-3">
            {filteredMissions.map((m) => {
              const pct = Math.min(
                100,
                Math.round((m.progress / Math.max(1, m.targetCount)) * 100)
              );
              return (
                <Tilt3DCard
                  key={m.id}
                  gold={m.status === "completed"}
                  className="p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-600/35 to-amber-500/20 border border-violet-400/40 flex items-center justify-center text-amber-300 shrink-0">
                        <AirdropParachuteIcon category={m.type} className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-extrabold text-white">
                            {lang === "fa" ? m.titleFa : m.title}
                          </h3>
                          <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.08] text-[10px] text-violet-200">
                            {t.missions.types[m.type as keyof typeof t.missions.types] ??
                              m.type}
                          </span>
                        </div>
                        <p className="text-xs text-violet-200/75 mt-1 leading-relaxed">
                          {lang === "fa" ? m.descriptionFa : m.description}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-end">
                      <span className="px-2.5 py-1 rounded-xl bg-amber-400/15 border border-amber-400/35 text-xs font-extrabold font-mono-num text-amber-300 inline-block">
                        +{formatNum(m.rewardPoints, lang)}
                      </span>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-mono-num text-violet-200/80">
                      <span>
                        {formatNum(m.progress, lang)} / {formatNum(m.targetCount, lang)}
                      </span>
                      <span>{formatNum(pct, lang)}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-black/55 overflow-hidden border border-white/10">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          m.status === "claimed"
                            ? "bg-emerald-400"
                            : m.status === "completed"
                              ? "bg-gradient-to-r from-amber-400 to-emerald-400"
                              : "bg-gradient-to-r from-violet-500 to-cyan-400"
                        }`}
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                  </div>

                  {/* Action Row */}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    {m.actionUrl ? (
                      <a
                        href={m.actionUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          if (m.status === "available") {
                            onMissionAction(m, "start");
                          }
                        }}
                        className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1"
                      >
                        <span>
                          {lang === "fa" ? "باز کردن لینک مأموریت" : "Open Mission Link"}
                        </span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    ) : (
                      <span className="text-[11px] text-violet-300/70">
                        {lang === "fa"
                          ? "تأیید خودکار از روی دیتابیس"
                          : "Auto-verified via live DB"}
                      </span>
                    )}

                    <button
                      type="button"
                      disabled={m.status === "claimed" || busyKey === `mission-${m.id}`}
                      onClick={() => {
                        if (m.type === "invite_friends" && m.status !== "completed") {
                          setSubTab("referrals");
                          return;
                        }
                        if (m.status === "available") onMissionAction(m, "start");
                        else if (m.status === "started") onMissionAction(m, "verify");
                        else if (m.status === "completed") onMissionAction(m, "claim");
                      }}
                      className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 ${
                        m.status === "claimed"
                          ? "bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 cursor-default"
                          : m.status === "completed"
                            ? "btn-imperial-gold"
                            : m.status === "started"
                              ? "btn-imperial-violet"
                              : "bg-white/10 hover:bg-white/15 border border-white/15 text-white"
                      }`}
                    >
                      {m.status === "claimed" && <CheckCircle2 className="w-3.5 h-3.5" />}
                      <span>{t.missions.status[m.status]}</span>
                    </button>
                  </div>
                </Tilt3DCard>
              );
            })}
          </div>
        </div>
      )}

      {/* === REFERRALS & LEADERBOARD PANEL === */}
      {subTab === "referrals" && referrals && (
        <div className="space-y-5">
          {/* Unique Telegram Invite Card */}
          <Tilt3DCard gold className="p-5 space-y-4">
            <div className="space-y-1">
              <h2 className="text-base font-black text-white flex items-center gap-2">
                <Send className="w-4 h-4 text-amber-300" />
                <span>{t.missions.referralTitle}</span>
              </h2>
              <p className="text-xs text-violet-100/80 leading-relaxed">
                {t.missions.referralSubtitle}
              </p>
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-black/45 border border-amber-400/25 p-3 text-center">
                <span className="text-lg font-black text-white font-mono-num block">
                  {formatNum(user.referralCount, lang)}
                </span>
                <span className="text-[10px] text-violet-200/75">
                  {t.missions.invitedFriends}
                </span>
              </div>
              <div className="rounded-2xl bg-black/45 border border-emerald-400/25 p-3 text-center">
                <span className="text-lg font-black text-emerald-300 font-mono-num block">
                  +{formatNum(referrals.totalReferralEarnings, lang)}
                </span>
                <span className="text-[10px] text-violet-200/75">
                  {t.missions.totalRefEarned}
                </span>
              </div>
              <div className="rounded-2xl bg-black/45 border border-cyan-400/25 p-3 text-center">
                <span className="text-lg font-black text-cyan-300 font-mono-num block">
                  #{formatNum(referrals.tier.current.tier, lang)}
                </span>
                <span className="text-[10px] text-violet-200/75 truncate block">
                  {lang === "fa"
                    ? referrals.tier.current.nameFa
                    : referrals.tier.current.nameEn}
                </span>
              </div>
            </div>

            {/* Telegram Bot Link */}
            <div className="space-y-2">
              <label className="text-[11px] font-bold text-amber-200/90 block">
                {t.missions.yourInviteLink}
              </label>
              <div className="flex items-center gap-2">
                <div
                  dir="ltr"
                  className="flex-1 truncate rounded-xl bg-black/55 border border-violet-400/30 px-3 py-2.5 text-xs font-mono-num text-cyan-200"
                >
                  {referrals.telegramBotLink}
                </div>
                <button
                  type="button"
                  onClick={() => copyText(referrals.telegramBotLink, "bot")}
                  className="btn-imperial-gold px-3.5 py-2.5 rounded-xl text-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>
                    {copiedField === "bot" ? t.missions.copied : t.missions.copyLink}
                  </span>
                </button>
              </div>
            </div>

            {/* Share via Telegram + Mini App Link */}
            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={shareTelegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-imperial-violet py-2.5 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{t.missions.shareTelegram}</span>
              </a>
              <button
                type="button"
                onClick={() => copyText(referrals.miniAppDirectLink, "app")}
                className="py-2.5 px-3 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>
                  {copiedField === "app" ? t.missions.copied : t.missions.miniAppLink}
                </span>
              </button>
            </div>

            {/* Bind Friend Referral Code (for users who haven't bound one yet) */}
            {!user.referredByUserId && (
              <div className="pt-3 border-t border-white/10 space-y-2">
                <label className="text-[11px] font-bold text-violet-200 block">
                  {t.missions.enterFriendCode}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={inputCode}
                    onChange={(e) => setInputCode(e.target.value.toUpperCase())}
                    placeholder={t.missions.codePlaceholder}
                    className="flex-1 rounded-xl bg-black/50 border border-violet-500/35 focus:border-amber-400 focus:outline-none px-3 py-2 text-xs font-mono-num text-white uppercase"
                  />
                  <button
                    type="button"
                    disabled={!inputCode.trim() || busyKey === "apply-ref"}
                    onClick={async () => {
                      await onApplyReferralCode(inputCode.trim());
                      setInputCode("");
                    }}
                    className="btn-imperial-violet px-4 py-2 rounded-xl text-xs disabled:opacity-50 cursor-pointer"
                  >
                    {t.missions.applyCode}
                  </button>
                </div>
              </div>
            )}
          </Tilt3DCard>

          {/* Referral Tiers Track */}
          <Tilt3DCard className="p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-400" />
              <span>{t.missions.tierProgress}</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              {referrals.tiers.map((tr) => {
                const unlocked = user.referralCount >= tr.minInvites;
                return (
                  <div
                    key={tr.tier}
                    className={`rounded-2xl p-3 border text-center transition-all ${
                      unlocked
                        ? "bg-amber-400/15 border-amber-400/50"
                        : "bg-black/35 border-white/[0.07]"
                    }`}
                  >
                    <div
                      className="w-7 h-7 rounded-full mx-auto flex items-center justify-center text-xs font-black text-black mb-1.5"
                      style={{ backgroundColor: tr.color }}
                    >
                      {tr.tier}
                    </div>
                    <p className="text-[11px] font-bold text-white truncate">
                      {lang === "fa" ? tr.nameFa : tr.nameEn}
                    </p>
                    <p className="text-[10px] text-violet-200/75 font-mono-num mt-0.5">
                      {formatNum(tr.minInvites, lang)}+ {lang === "fa" ? "نفر" : "invites"}
                    </p>
                  </div>
                );
              })}
            </div>
          </Tilt3DCard>

          {/* Invited Friends List */}
          <Tilt3DCard className="p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-cyan-300" />
              <span>
                {t.missions.invitedFriends} ({formatNum(referrals.invitedUsers.length, lang)})
              </span>
            </h3>
            {referrals.invitedUsers.length === 0 ? (
              <p className="text-xs text-violet-200/70 bg-black/30 rounded-2xl p-4 border border-white/[0.06]">
                {t.missions.noInvitesYet}
              </p>
            ) : (
              <div className="space-y-2">
                {referrals.invitedUsers.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-white/[0.03] border border-white/[0.06]"
                  >
                    <div>
                      <p className="text-xs font-bold text-white">
                        {inv.firstName} {inv.lastName || ""}
                      </p>
                      <p className="text-[10px] text-violet-300/75 font-mono-num">
                        Lv.{inv.miningLevel} •{" "}
                        {new Date(inv.createdAt).toLocaleDateString(
                          lang === "fa" ? "fa-IR" : "en-US"
                        )}
                      </p>
                    </div>
                    <span className="text-xs font-bold font-mono-num text-emerald-300">
                      +{formatNum(referrals.rewardPerInvite, lang)} PTS
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Tilt3DCard>

          {/* Top Referrers Leaderboard */}
          <Tilt3DCard className="p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-300" />
              <span>{t.missions.leaderboardTitle}</span>
            </h3>
            <div className="space-y-2">
              {referrals.leaderboard.map((row, idx) => {
                const isMe = row.id === user.id;
                return (
                  <div
                    key={row.id}
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border ${
                      isMe
                        ? "bg-violet-500/20 border-amber-400/50"
                        : "bg-white/[0.03] border-white/[0.06]"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs font-black font-mono-num shrink-0 ${
                          idx === 0
                            ? "bg-amber-400 text-black"
                            : idx === 1
                              ? "bg-slate-300 text-black"
                              : idx === 2
                                ? "bg-amber-700 text-white"
                                : "bg-white/10 text-violet-200"
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">
                          {row.firstName} {isMe ? (lang === "fa" ? "(شما)" : "(You)") : ""}
                        </p>
                        <p className="text-[10px] text-violet-300/75 font-mono-num">
                          Lv.{row.miningLevel} • {formatNum(row.totalEarned, lang)} PTS
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 px-2.5 py-1 rounded-xl bg-cyan-400/15 border border-cyan-400/30 text-xs font-bold font-mono-num text-cyan-200">
                      {formatNum(row.referralCount, lang)} {lang === "fa" ? "دعوت" : "refs"}
                    </span>
                  </div>
                );
              })}
            </div>
          </Tilt3DCard>
        </div>
      )}
    </div>
  );
}
