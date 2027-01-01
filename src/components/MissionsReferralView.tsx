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
  milestones: {
    invites: number;
    reward: number;
    missionId: number | null;
    claimed: boolean;
    unlocked: boolean;
  }[];
  invitedUsers: {
    id: number;
    firstName: string;
    lastName: string | null;
    username: string | null;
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
  "telegram_channel",
  "telegram_group",
  "invite_friends",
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
          ? "🚀 بیا داخل TED Token استخراج کنیم و توکن TED بگیریم!"
          : "🚀 Join me on TED Token Telegram Mini App to mine and earn TED tokens!"
      )}`
    : "#";

  const renderMissionAction = (m: MissionItem) => {
    const isJoin = m.type === "telegram_channel" || m.type === "telegram_group";
    const busy = busyKey === `mission-${m.id}`;

    if (m.status === "claimed") {
      return (
        <span className="px-4 py-2 rounded-xl text-xs font-bold bg-green-500/15 border border-green-400/35 text-green-300 inline-flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>{t.missions.status.claimed}</span>
        </span>
      );
    }

    if (isJoin) {
      return (
        <div className="flex items-center gap-2">
          {m.actionUrl && (
            <a
              href={m.actionUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                if (m.status === "available") onMissionAction(m, "start");
              }}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white inline-flex items-center gap-1.5"
            >
              <span>
                {m.type === "telegram_channel" ? t.missions.joinChannel : t.missions.joinGroup}
              </span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => onMissionAction(m, "claim")}
            className="px-3.5 py-2 rounded-xl text-xs font-bold btn-imperial-gold cursor-pointer"
          >
            {t.missions.verifyJoin}
          </button>
        </div>
      );
    }

    return (
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          if (m.type === "invite_friends" && m.status !== "completed") {
            setSubTab("referrals");
            return;
          }
          if (m.status === "available") onMissionAction(m, "start");
          else if (m.status === "started") onMissionAction(m, "verify");
          else if (m.status === "completed") onMissionAction(m, "claim");
        }}
        className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
          m.status === "completed"
            ? "btn-imperial-gold"
            : m.status === "started"
              ? "btn-imperial-violet"
              : "bg-white/10 hover:bg-white/15 border border-white/15 text-white"
        }`}
      >
        {t.missions.status[m.status]}
      </button>
    );
  };

  return (
    <div className="space-y-5 pb-6">
      <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-neutral-950 border border-white/10">
        <button
          type="button"
          onClick={() => setSubTab("missions")}
          className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
            subTab === "missions"
              ? "bg-gradient-to-r from-red-700 to-red-600 text-white shadow-[0_8px_20px_-6px_rgba(220,38,38,0.8)]"
              : "text-neutral-400 hover:text-white"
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
              ? "bg-gradient-to-r from-blue-700 to-blue-600 text-white shadow-[0_8px_20px_-6px_rgba(37,99,235,0.8)]"
              : "text-neutral-400 hover:text-white"
          }`}
        >
          <Users className="w-4 h-4" />
          <span>{t.missions.tabReferrals}</span>
        </button>
      </div>

      {subTab === "missions" && (
        <div className="space-y-4">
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
                      ? "bg-red-700/80 border-red-500/60 text-white"
                      : "bg-neutral-950 border-white/10 text-neutral-400 hover:border-white/30"
                  }`}
                >
                  {t.missions.types[mt as keyof typeof t.missions.types]}
                </button>
              );
            })}
          </div>

          <div className="space-y-3">
            {filteredMissions.map((m) => {
              const pct = Math.min(
                100,
                Math.round((m.progress / Math.max(1, m.targetCount)) * 100)
              );
              const claimed = m.status === "claimed";
              return (
                <Tilt3DCard
                  key={m.id}
                  gold={m.status === "completed"}
                  className={`p-4 space-y-3 ${claimed ? "opacity-45" : ""}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-white/[0.06] border border-white/15 flex items-center justify-center text-red-400 shrink-0">
                        <AirdropParachuteIcon category={m.type} className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-extrabold text-white">
                            {lang === "fa" ? m.titleFa : m.title}
                          </h3>
                          <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.08] text-[10px] text-neutral-300">
                            {t.missions.types[m.type as keyof typeof t.missions.types] ??
                              m.type}
                          </span>
                        </div>
                        <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                          {lang === "fa" ? m.descriptionFa : m.description}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-end">
                      <span className="px-2.5 py-1 rounded-xl bg-green-500/15 border border-green-400/35 text-xs font-extrabold font-mono-num text-green-400 inline-block">
                        +{formatNum(m.rewardPoints, lang)}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-mono-num text-neutral-400">
                      <span>
                        {formatNum(m.progress, lang)} / {formatNum(m.targetCount, lang)}
                      </span>
                      <span>{formatNum(pct, lang)}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-black/70 overflow-hidden border border-white/10">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          claimed
                            ? "bg-green-500"
                            : m.status === "completed"
                              ? "bg-gradient-to-r from-red-500 to-green-500"
                              : "bg-gradient-to-r from-red-600 to-blue-600"
                        }`}
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-neutral-500">
                      {lang === "fa" ? "تأیید خودکار از روی دیتابیس" : "Auto-verified via live DB"}
                    </span>
                    {renderMissionAction(m)}
                  </div>
                </Tilt3DCard>
              );
            })}
          </div>
        </div>
      )}

      {subTab === "referrals" && referrals && (
        <div className="space-y-5">
          <Tilt3DCard gold className="p-5 space-y-4">
            <div className="space-y-1">
              <h2 className="text-base font-black text-white flex items-center gap-2">
                <Send className="w-4 h-4 text-red-400" />
                <span>{t.missions.referralTitle}</span>
              </h2>
              <p className="text-xs text-neutral-300 leading-relaxed">
                {t.missions.referralSubtitle}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-black/60 border border-red-500/25 p-3 text-center">
                <span className="text-lg font-black text-white font-mono-num block">
                  {formatNum(user.referralCount, lang)}
                </span>
                <span className="text-[10px] text-neutral-400">
                  {t.missions.invitedFriends}
                </span>
              </div>
              <div className="rounded-2xl bg-black/60 border border-green-500/25 p-3 text-center">
                <span className="text-lg font-black text-green-400 font-mono-num block">
                  +{formatNum(referrals.rewardPerInvite, lang)}
                </span>
                <span className="text-[10px] text-neutral-400">
                  {t.missions.perInvite}
                </span>
              </div>
              <div className="rounded-2xl bg-black/60 border border-blue-500/25 p-3 text-center">
                <span className="text-lg font-black text-blue-400 font-mono-num block">
                  +{formatNum(referrals.totalReferralEarnings, lang)}
                </span>
                <span className="text-[10px] text-neutral-400">
                  {t.missions.totalRefEarned}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[11px] font-bold text-red-200/90 block">
                {t.missions.yourInviteLink}
              </label>
              <div className="flex items-center gap-2">
                <div
                  dir="ltr"
                  className="flex-1 truncate rounded-xl bg-black/70 border border-white/15 px-3 py-2.5 text-xs font-mono-num text-blue-300"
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
                <Sparkles className="w-3.5 h-3.5 text-red-400" />
                <span>
                  {copiedField === "app" ? t.missions.copied : t.missions.miniAppLink}
                </span>
              </button>
            </div>

            {!user.referredByUserId && (
              <div className="pt-3 border-t border-white/10 space-y-2">
                <label className="text-[11px] font-bold text-neutral-300 block">
                  {t.missions.enterFriendCode}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={inputCode}
                    onChange={(e) => setInputCode(e.target.value.toUpperCase())}
                    placeholder={t.missions.codePlaceholder}
                    className="flex-1 rounded-xl bg-black/70 border border-white/15 focus:border-red-500 focus:outline-none px-3 py-2 text-xs font-mono-num text-white uppercase"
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

          {/* Milestones */}
          <Tilt3DCard className="p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-red-400" />
              <span>{t.missions.milestonesTitle}</span>
            </h3>
            <div className="space-y-2.5">
              {referrals.milestones.map((ms) => {
                const pct = Math.min(100, Math.round((user.referralCount / ms.invites) * 100));
                return (
                  <div
                    key={ms.invites}
                    className={`rounded-2xl p-3.5 border space-y-2 ${
                      ms.claimed
                        ? "bg-green-500/10 border-green-400/30 opacity-60"
                        : ms.unlocked
                          ? "bg-red-600/10 border-red-500/40"
                          : "bg-black/50 border-white/[0.08]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-extrabold text-white">
                          {formatNum(ms.invites, lang)} {lang === "fa" ? "دعوت" : "invites"}
                        </span>
                        <span className="text-xs font-mono-num text-green-400 font-bold block">
                          +{formatNum(ms.reward, lang)} TED
                        </span>
                      </div>
                      {ms.claimed ? (
                        <span className="px-3 py-1.5 rounded-xl text-xs font-bold bg-green-500/15 border border-green-400/35 text-green-300 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {t.missions.status.claimed}
                        </span>
                      ) : ms.unlocked && ms.missionId ? (
                        <button
                          type="button"
                          disabled={busyKey === `mission-${ms.missionId}`}
                          onClick={() => {
                            const mission = missions.find((m) => m.id === ms.missionId);
                            if (mission) onMissionAction(mission, "claim");
                          }}
                          className="px-3.5 py-1.5 rounded-xl text-xs font-bold btn-imperial-gold cursor-pointer"
                        >
                          {t.missions.status.completed}
                        </button>
                      ) : (
                        <span className="text-[11px] font-mono-num text-neutral-500">
                          {formatNum(user.referralCount, lang)}/{formatNum(ms.invites, lang)}
                        </span>
                      )}
                    </div>
                    <div className="h-2 rounded-full bg-black/70 overflow-hidden border border-white/10">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          ms.claimed ? "bg-green-500" : "bg-gradient-to-r from-red-600 to-blue-600"
                        }`}
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </Tilt3DCard>

          {/* Invited friends */}
          <Tilt3DCard className="p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-400" />
              <span>
                {t.missions.invitedFriends} ({formatNum(referrals.invitedUsers.length, lang)})
              </span>
            </h3>
            {referrals.invitedUsers.length === 0 ? (
              <p className="text-xs text-neutral-500 bg-black/50 rounded-2xl p-4 border border-white/[0.06]">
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
                      <p className="text-[10px] text-neutral-500 font-mono-num">
                        {new Date(inv.createdAt).toLocaleDateString(
                          lang === "fa" ? "fa-IR" : "en-US"
                        )}
                      </p>
                    </div>
                    <span className="text-xs font-bold font-mono-num text-green-400">
                      +{formatNum(referrals.rewardPerInvite, lang)} TED
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Tilt3DCard>

          {/* Top 100 leaderboard */}
          <Tilt3DCard className="p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Trophy className="w-4 h-4 text-red-400" />
              <span>{t.missions.leaderboardTitle}</span>
            </h3>
            {referrals.leaderboard.length === 0 ||
            referrals.leaderboard.every((r) => r.referralCount === 0) ? (
              <p className="text-xs text-neutral-500 bg-black/50 rounded-2xl p-4 border border-white/[0.06] text-center">
                {t.missions.noReferrersYet}
              </p>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {referrals.leaderboard.map((row, idx) => {
                  const isMe = row.id === user.id;
                  return (
                    <div
                      key={row.id}
                      className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border ${
                        isMe
                          ? "bg-red-600/15 border-red-500/50"
                          : "bg-white/[0.03] border-white/[0.06]"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs font-black font-mono-num shrink-0 ${
                            idx === 0
                              ? "bg-red-600 text-white"
                              : idx === 1
                                ? "bg-blue-600 text-white"
                                : idx === 2
                                  ? "bg-green-600 text-white"
                                  : "bg-white/10 text-neutral-300"
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">
                            {row.firstName} {isMe ? (lang === "fa" ? "(شما)" : "(You)") : ""}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 px-2.5 py-1 rounded-xl bg-blue-600/15 border border-blue-400/30 text-xs font-bold font-mono-num text-blue-300">
                        {formatNum(row.referralCount, lang)} {lang === "fa" ? "دعوت" : "refs"}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </Tilt3DCard>
        </div>
      )}
    </div>
  );
}
