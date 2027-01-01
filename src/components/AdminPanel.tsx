"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Bell,
  Bot,
  CheckCircle2,
  Edit3,
  Gift,
  KeyRound,
  LogOut,
  Plus,
  RefreshCw,
  Save,
  Send,
  Shield,
  ShieldAlert,
  Trash2,
  Users,
  Webhook,
  Wrench,
} from "lucide-react";
import type { AirdropItem, Lang, MissionItem, NotificationItem } from "@/types/empire";
import { COPY, formatNum } from "@/lib/i18n";
import { ActivityAreaBarChart, CategoryDonutChart } from "./AnalyticsCharts";

interface AdminUserRow {
  id: number;
  telegramId: string;
  username: string | null;
  firstName: string;
  lastName: string | null;
  points: number;
  totalEarned: number;
  miningRatePerHour: number;
  miningLevel: number;
  referralCount: number;
  isAdmin: boolean;
  isBanned: boolean;
  authSource: string;
  createdAt: string;
}

interface AdminOverviewPayload {
  ok: boolean;
  kpis: {
    totalUsers: number;
    realTelegramUsers: number;
    activeAirdrops: number;
    totalMissions: number;
    totalParticipations: number;
    totalMissionCompletions: number;
    totalPointsCirculating: number;
  };
  botStatus: {
    tokenConfigured: boolean;
    maskedToken: string;
    connected: boolean;
    botInfo: { id: number; username: string; first_name: string } | null;
    botError: string | null;
    webhook: {
      url: string;
      pending_update_count: number;
      last_error_message?: string;
    } | null;
  };
  settings: {
    referralRewardPoints: number;
    dailyBaseReward: number;
    channelUrl: string;
    webappUrl: string;
    miningSessionHours: number;
  };
  charts: {
    dailyActivity: { date: string; label: string; pointsAwarded: number; eventsCount: number }[];
    categoryDistribution: { category: string; count: number }[];
  };
  users: AdminUserRow[];
  airdrops: AirdropItem[];
  missions: MissionItem[];
  notifications: NotificationItem[];
}

interface AdminPanelProps {
  lang: Lang;
  isAdminUnlocked: boolean;
  onUnlocked: () => void;
  onLogoutAdmin: () => void;
  onBack: () => void;
  onNotify: (msg: string, tone?: "success" | "error") => void;
  onRefreshApp: () => Promise<void>;
}

type AdminTab = "overview" | "airdrops" | "missions" | "users" | "bot";

const EMPTY_AIRDROP_FORM = {
  id: 0,
  name: "",
  nameFa: "",
  description: "",
  descriptionFa: "",
  category: "web3",
  status: "active",
  estimatedReward: "$200 - $1,000",
  rewardPoints: 800,
  requirements: "",
  requirementsFa: "",
  officialUrl: "https://",
  logoColor: "#8B5CF6",
  logoAccent: "#F5C451",
  logoSymbol: "AE",
  endAt: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
  featured: false,
};

const EMPTY_MISSION_FORM = {
  id: 0,
  title: "",
  titleFa: "",
  description: "",
  descriptionFa: "",
  type: "daily",
  rewardPoints: 600,
  targetCount: 1,
  actionUrl: "",
};

export function AdminPanel({
  lang,
  isAdminUnlocked,
  onUnlocked,
  onLogoutAdmin,
  onBack,
  onNotify,
  onRefreshApp,
}: AdminPanelProps) {
  const t = COPY[lang];
  const [pin, setPin] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const [tab, setTab] = useState<AdminTab>("overview");
  const [loading, setLoading] = useState(false);
  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);

  // Airdrop CRUD form state
  const [airdropForm, setAirdropForm] = useState(EMPTY_AIRDROP_FORM);
  const [savingAirdrop, setSavingAirdrop] = useState(false);

  // Mission CRUD form state
  const [missionForm, setMissionForm] = useState(EMPTY_MISSION_FORM);
  const [savingMission, setSavingMission] = useState(false);

  // Users filter & adjustment
  const [userSearch, setUserSearch] = useState("");
  const [pointsDeltaMap, setPointsDeltaMap] = useState<Record<number, string>>({});

  // Bot & Notification state
  const [appUrlInput, setAppUrlInput] = useState("");
  const [testChatId, setTestChatId] = useState("");
  const [botBusy, setBotBusy] = useState<string | null>(null);
  const [notifForm, setNotifForm] = useState({
    titleFa: "",
    title: "",
    messageFa: "",
    message: "",
    alsoSendTelegram: true,
  });
  const [settingsForm, setSettingsForm] = useState({
    referralRewardPoints: 5000,
    dailyBaseReward: 100,
    channelUrl: "https://t.me/Ted_Ecosystem",
    webappUrl: "",
    miningSessionHours: 12,
    miningEnabled: true,
    dailyEnabled: true,
    paymentAmountTon: "0.35",
    paymentAddress: "UQCmcDKfmjaN5shbs2S_1VGkhS2e-GLcp7qSbkjG_u4WQDxN",
    paymentEnabled: true,
  });

  const [leagueForm, setLeagueForm] = useState({
    names: ["Bronze", "Silver", "Gold", "Platinum", "Diamond", "Master", "Elite", "Champion", "Legend", "MAX"],
    minPoints: [0, 10000, 50000, 150000, 350000, 700000, 1200000, 2000000, 3500000, 6000000],
  });

  const [maintenanceForm, setMaintenanceForm] = useState({
    active: false,
    title: "SYSTEM UPDATE IN PROGRESS",
    text: "ایردراپ امپایر در حال به‌روزرسانی است. ما در حال ارتقای سیستم و اضافه کردن امکانات جدید هستیم. برای اطلاع از آخرین اخبار و زمان بازگشایی، کانال رسمی ما را دنبال کنید.",
    channelUrl: "https://t.me/Ted_Ecosystem",
    buttonText: "FOLLOW OFFICIAL CHANNEL",
  });

  const [rewardsForm, setRewardsForm] = useState({
    mining: [1000, 2500, 5000, 7500, 12500, 17600, 26000, 59000, 74000, 100000],
    daily: [100, 300, 600, 1500, 3000, 4000, 10000],
  });

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      const data = (await res.json()) as AdminOverviewPayload & { error?: string };
      if (res.ok && data.ok) {
        setOverview(data);
        setSettingsForm((prev) => ({ ...prev, ...data.settings }));
        if (!appUrlInput && data.settings.webappUrl) {
          setAppUrlInput(data.settings.webappUrl);
        } else if (!appUrlInput && typeof window !== "undefined") {
          setAppUrlInput(window.location.origin);
        }
      } else {
        onNotify(data.error || "Failed to load admin data", "error");
      }
    } catch {
      onNotify("Network error loading admin overview", "error");
    } finally {
      setLoading(false);
    }
  }, [appUrlInput, onNotify]);

  useEffect(() => {
    if (isAdminUnlocked) {
      loadOverview();
    }
  }, [isAdminUnlocked, loadOverview]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) return;
    setUnlocking(true);
    try {
      const res = await fetch("/api/auth/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: pin.trim() }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (res.ok && json.ok) {
        setPin("");
        onUnlocked();
        onNotify(
          lang === "fa" ? "ورود به پنل مدیریت تأیید شد" : "Admin access granted",
          "success"
        );
      } else {
        onNotify(json.error || "Invalid PIN", "error");
      }
    } finally {
      setUnlocking(false);
    }
  };

  const handleSaveAirdrop = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAirdrop(true);
    try {
      const isEdit = airdropForm.id > 0;
      const url = isEdit
        ? `/api/admin/airdrops/${airdropForm.id}`
        : "/api/admin/airdrops";
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...airdropForm,
          endAt: new Date(airdropForm.endAt).toISOString(),
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (res.ok && json.ok) {
        setAirdropForm(EMPTY_AIRDROP_FORM);
        await loadOverview();
        await onRefreshApp();
        onNotify(
          isEdit
            ? lang === "fa"
              ? "پروژه ایردراپ ویرایش شد"
              : "Airdrop updated"
            : lang === "fa"
              ? "پروژه ایردراپ جدید اضافه شد"
              : "Airdrop created",
          "success"
        );
      } else {
        onNotify(json.error || "Failed to save airdrop", "error");
      }
    } finally {
      setSavingAirdrop(false);
    }
  };

  const handleDeleteAirdrop = async (id: number) => {
    const res = await fetch(`/api/admin/airdrops/${id}`, { method: "DELETE" });
    if (res.ok) {
      await loadOverview();
      await onRefreshApp();
      onNotify(lang === "fa" ? "پروژه حذف شد" : "Airdrop deleted", "success");
    }
  };

  const handleSaveMission = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMission(true);
    try {
      const isEdit = missionForm.id > 0;
      const url = isEdit
        ? `/api/admin/missions/${missionForm.id}`
        : "/api/admin/missions";
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(missionForm),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (res.ok && json.ok) {
        setMissionForm(EMPTY_MISSION_FORM);
        await loadOverview();
        await onRefreshApp();
        onNotify(
          isEdit
            ? lang === "fa"
              ? "مأموریت ویرایش شد"
              : "Mission updated"
            : lang === "fa"
              ? "مأموریت جدید ثبت شد"
              : "Mission created",
          "success"
        );
      } else {
        onNotify(json.error || "Failed to save mission", "error");
      }
    } finally {
      setSavingMission(false);
    }
  };

  const handleDeleteMission = async (id: number) => {
    const res = await fetch(`/api/admin/missions/${id}`, { method: "DELETE" });
    if (res.ok) {
      await loadOverview();
      await onRefreshApp();
      onNotify(lang === "fa" ? "مأموریت حذف شد" : "Mission deleted", "success");
    }
  };

  const handleUserPatch = async (
    userId: number,
    payload: { pointsDelta?: number; isBanned?: boolean; isAdmin?: boolean }
  ) => {
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, ...payload }),
    });
    if (res.ok) {
      setPointsDeltaMap((prev) => ({ ...prev, [userId]: "" }));
      await loadOverview();
      await onRefreshApp();
      onNotify(
        lang === "fa" ? "تغییرات کاربر ذخیره شد" : "User updated successfully",
        "success"
      );
    }
  };

  const handleBotAction = async (
    action: string,
    extra: Record<string, unknown> = {}
  ) => {
    setBotBusy(action);
    try {
      const res = await fetch("/api/admin/bot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        messageFa?: string;
        messageEn?: string;
        error?: string;
        botInfo?: { username?: string };
        directSend?: { ok?: boolean; description?: string };
      };
      if (res.ok && json.ok) {
        if (json.messageFa || json.messageEn) {
          onNotify(lang === "fa" ? json.messageFa! : json.messageEn!, "success");
        } else if (action === "test_ping") {
          const pingMsg = json.directSend
            ? json.directSend.ok
              ? lang === "fa"
                ? "پیام تست با موفقیت به تلگرام ارسال شد!"
                : "Test Telegram message delivered!"
              : `Telegram: ${json.directSend.description}`
            : `Bot @${json.botInfo?.username || "bot"} is LIVE via Telegram Bot API!`;
          onNotify(pingMsg, "success");
        }
        if (action === "send_notification") {
          setNotifForm({
            titleFa: "",
            title: "",
            messageFa: "",
            message: "",
            alsoSendTelegram: true,
          });
        }
        await loadOverview();
        await onRefreshApp();
      } else {
        onNotify(json.error || "Bot operation failed", "error");
      }
    } finally {
      setBotBusy(null);
    }
  };

  // LOCKED GATE
  if (!isAdminUnlocked) {
    return (
      <div className="max-w-md mx-auto py-8 px-2">
        <button
          type="button"
          onClick={onBack}
          className="mb-5 inline-flex items-center gap-2 text-xs font-bold text-violet-200 hover:text-amber-300 cursor-pointer"
        >
          <ArrowRight className={`w-4 h-4 ${lang === "en" ? "rotate-180" : ""}`} />
          <span>{t.admin.backToApp}</span>
        </button>

        <div className="empire-card-gold rounded-3xl p-6 sm:p-8 space-y-5 text-center">
          <div className="w-16 h-16 rounded-2xl mx-auto bg-gradient-to-br from-violet-600 to-amber-400 flex items-center justify-center text-black shadow-[0_12px_30px_rgba(245,196,81,0.4)]">
            <Shield className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-black text-white">{t.admin.unlockTitle}</h1>
            <p className="text-xs text-violet-200/80 leading-relaxed">
              {t.admin.unlockDesc}
            </p>
          </div>

          <form onSubmit={handleUnlock} className="space-y-3">
            <div className="relative">
              <KeyRound
                className={`w-4 h-4 text-amber-300 absolute top-1/2 -translate-y-1/2 ${
                  lang === "fa" ? "right-3.5" : "left-3.5"
                }`}
              />
              <input
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder={t.admin.pinPlaceholder}
                className={`w-full rounded-2xl bg-black/55 border border-violet-400/35 focus:border-amber-400 focus:outline-none py-3 text-sm text-white text-center font-mono-num ${
                  lang === "fa" ? "pr-10 pl-4" : "pl-10 pr-4"
                }`}
              />
            </div>
            <button
              type="submit"
              disabled={unlocking || !pin.trim()}
              className="w-full btn-imperial-gold py-3 rounded-2xl text-sm cursor-pointer disabled:opacity-50"
            >
              {unlocking ? t.common.loading : t.admin.unlockBtn}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const filteredUsers = (overview?.users ?? []).filter((u) => {
    if (!userSearch.trim()) return true;
    const q = userSearch.toLowerCase();
    return (
      u.firstName.toLowerCase().includes(q) ||
      (u.username?.toLowerCase().includes(q) ?? false) ||
      u.telegramId.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5 pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="px-3 py-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowRight className={`w-4 h-4 ${lang === "en" ? "rotate-180" : ""}`} />
            <span>{t.admin.backToApp}</span>
          </button>
          <div>
            <h1 className="text-lg sm:text-xl font-black gold-gradient-text">
              {t.admin.title}
            </h1>
            <p className="text-[11px] text-violet-200/75">{t.admin.subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadOverview}
            className="p-2.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-violet-100 cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={onLogoutAdmin}
            className="px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-xs font-bold text-rose-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{lang === "fa" ? "قفل پنل" : "Lock"}</span>
          </button>
        </div>
      </div>

      {/* Admin Navigation Tabs */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {(
          [
            { id: "overview", icon: BarChart3 },
            { id: "airdrops", icon: Shield },
            { id: "missions", icon: Gift },
            { id: "users", icon: Users },
            { id: "bot", icon: Bot },
          ] as const
        ).map(({ id, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`shrink-0 px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 border transition-all cursor-pointer ${
              tab === id
                ? "bg-gradient-to-r from-violet-600 to-amber-500/90 text-white border-amber-300/60 shadow-lg"
                : "bg-[#130E24] text-violet-200/80 border-violet-500/20 hover:border-violet-400/45"
            }`}
          >
            <Icon className="w-4 h-4" />
            <span>{t.admin.tabs[id]}</span>
          </button>
        ))}
      </div>

      {/* === TAB 1: OVERVIEW & ANALYTICS === */}
      {tab === "overview" && overview && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="empire-card rounded-2xl p-4">
              <span className="text-[11px] text-violet-300/80 block">
                {lang === "fa" ? "کل کاربران ثبت‌شده" : "Total Users"}
              </span>
              <span className="text-2xl font-black text-white font-mono-num">
                {formatNum(overview.kpis.totalUsers, lang)}
              </span>
              <span className="text-[10px] text-emerald-300 block mt-1">
                {formatNum(overview.kpis.realTelegramUsers, lang)}{" "}
                {lang === "fa" ? "کاربر واقعی تلگرام" : "Telegram Verified"}
              </span>
            </div>

            <div className="empire-card rounded-2xl p-4">
              <span className="text-[11px] text-violet-300/80 block">
                {lang === "fa" ? "ایردراپ‌های فعال" : "Active Airdrops"}
              </span>
              <span className="text-2xl font-black text-amber-300 font-mono-num">
                {formatNum(overview.kpis.activeAirdrops, lang)}
              </span>
              <span className="text-[10px] text-cyan-300 block mt-1">
                {formatNum(overview.kpis.totalParticipations, lang)}{" "}
                {lang === "fa" ? "مشارکت ثبت‌شده" : "Participations"}
              </span>
            </div>

            <div className="empire-card rounded-2xl p-4">
              <span className="text-[11px] text-violet-300/80 block">
                {lang === "fa" ? "مأموریت‌های فعال" : "Active Missions"}
              </span>
              <span className="text-2xl font-black text-fuchsia-300 font-mono-num">
                {formatNum(overview.kpis.totalMissions, lang)}
              </span>
              <span className="text-[10px] text-emerald-300 block mt-1">
                {formatNum(overview.kpis.totalMissionCompletions, lang)}{" "}
                {lang === "fa" ? "تکمیل‌شده" : "Completed"}
              </span>
            </div>

            <div className="empire-card rounded-2xl p-4">
              <span className="text-[11px] text-violet-300/80 block">
                {lang === "fa" ? "مجموع امتیاز در گردش" : "Points Circulating"}
              </span>
              <span className="text-2xl font-black text-cyan-300 font-mono-num">
                {formatNum(overview.kpis.totalPointsCirculating, lang)}
              </span>
              <span className="text-[10px] text-violet-200/75 block mt-1">
                PostgreSQL Live Ledger
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <ActivityAreaBarChart
              data={overview.charts.dailyActivity}
              lang={lang}
              title={
                lang === "fa"
                  ? "نمودار واقعی امتیازات و رویدادهای ۷ روز اخیر"
                  : "Live 7-Day Points & Activity Analytics"
              }
            />
            <CategoryDonutChart
              data={overview.charts.categoryDistribution}
              lang={lang}
              title={
                lang === "fa"
                  ? "توزیع پروژه‌های ایردراپ بر اساس دسته‌بندی"
                  : "Airdrop Projects by Category"
              }
            />
          </div>
        </div>
      )}

      {/* === TAB 2: AIRDROPS CRUD === */}
      {tab === "airdrops" && overview && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Form */}
          <form
            onSubmit={handleSaveAirdrop}
            className="lg:col-span-5 empire-card-gold rounded-3xl p-5 space-y-3 h-fit"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-amber-300" />
                <span>
                  {airdropForm.id
                    ? lang === "fa"
                      ? "ویرایش پروژه ایردراپ"
                      : "Edit Airdrop"
                    : lang === "fa"
                      ? "افزودن پروژه جدید"
                      : "Add New Airdrop"}
                </span>
              </h2>
              {airdropForm.id > 0 && (
                <button
                  type="button"
                  onClick={() => setAirdropForm(EMPTY_AIRDROP_FORM)}
                  className="text-xs text-violet-200 hover:text-white cursor-pointer"
                >
                  {t.common.cancel}
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <input
                required
                value={airdropForm.nameFa}
                onChange={(e) => setAirdropForm({ ...airdropForm, nameFa: e.target.value })}
                placeholder="نام فارسی پروژه"
                className="rounded-xl bg-black/50 border border-violet-500/30 px-3 py-2 text-xs text-white"
              />
              <input
                required
                value={airdropForm.name}
                onChange={(e) => setAirdropForm({ ...airdropForm, name: e.target.value })}
                placeholder="English Name"
                className="rounded-xl bg-black/50 border border-violet-500/30 px-3 py-2 text-xs text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={airdropForm.category}
                onChange={(e) => setAirdropForm({ ...airdropForm, category: e.target.value })}
                className="rounded-xl bg-[#120D24] border border-violet-500/30 px-3 py-2 text-xs text-white"
              >
                <option value="free">Free / رایگان</option>
                <option value="telegram_mining">Telegram Mining / استخراج تلگرامی</option>
                <option value="testnet">Testnet / تست‌نت</option>
                <option value="web3">Web3 / وب ۳</option>
                <option value="confirmed">Confirmed / تأییدشده</option>
                <option value="potential">Potential / احتمالی</option>
                <option value="claimable">Claimable / دارای Claim</option>
              </select>
              <select
                value={airdropForm.status}
                onChange={(e) => setAirdropForm({ ...airdropForm, status: e.target.value })}
                className="rounded-xl bg-[#120D24] border border-violet-500/30 px-3 py-2 text-xs text-white"
              >
                <option value="active">Active / فعال</option>
                <option value="confirmed">Confirmed / تأییدشده</option>
                <option value="potential">Potential / احتمالی</option>
                <option value="claim_open">Claim Open / Claim باز</option>
                <option value="ending_soon">Ending Soon / رو به پایان</option>
                <option value="completed">Completed / تکمیل‌شده</option>
              </select>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <input
                value={airdropForm.estimatedReward}
                onChange={(e) =>
                  setAirdropForm({ ...airdropForm, estimatedReward: e.target.value })
                }
                placeholder="$300 - $1200"
                className="rounded-xl bg-black/50 border border-violet-500/30 px-3 py-2 text-xs text-white font-mono-num"
              />
              <input
                type="number"
                value={airdropForm.rewardPoints}
                onChange={(e) =>
                  setAirdropForm({
                    ...airdropForm,
                    rewardPoints: Number(e.target.value),
                  })
                }
                placeholder="PTS"
                className="rounded-xl bg-black/50 border border-violet-500/30 px-3 py-2 text-xs text-amber-300 font-mono-num"
              />
              <input
                type="date"
                value={airdropForm.endAt}
                onChange={(e) => setAirdropForm({ ...airdropForm, endAt: e.target.value })}
                className="rounded-xl bg-black/50 border border-violet-500/30 px-2 py-2 text-xs text-white font-mono-num"
              />
            </div>

            <input
              value={airdropForm.officialUrl}
              onChange={(e) =>
                setAirdropForm({ ...airdropForm, officialUrl: e.target.value })
              }
              placeholder="https://official-project-url.xyz"
              className="w-full rounded-xl bg-black/50 border border-violet-500/30 px-3 py-2 text-xs text-cyan-200 font-mono-num"
            />

            <textarea
              rows={2}
              value={airdropForm.descriptionFa}
              onChange={(e) =>
                setAirdropForm({ ...airdropForm, descriptionFa: e.target.value })
              }
              placeholder="توضیحات فارسی پروژه"
              className="w-full rounded-xl bg-black/50 border border-violet-500/30 px-3 py-2 text-xs text-white"
            />
            <textarea
              rows={2}
              value={airdropForm.description}
              onChange={(e) =>
                setAirdropForm({ ...airdropForm, description: e.target.value })
              }
              placeholder="English project description"
              className="w-full rounded-xl bg-black/50 border border-violet-500/30 px-3 py-2 text-xs text-white"
            />
            <textarea
              rows={2}
              value={airdropForm.requirementsFa}
              onChange={(e) =>
                setAirdropForm({ ...airdropForm, requirementsFa: e.target.value })
              }
              placeholder="شرایط شرکت در پروژه (فارسی)"
              className="w-full rounded-xl bg-black/50 border border-violet-500/30 px-3 py-2 text-xs text-white"
            />
            <textarea
              rows={2}
              value={airdropForm.requirements}
              onChange={(e) =>
                setAirdropForm({ ...airdropForm, requirements: e.target.value })
              }
              placeholder="Requirements (English)"
              className="w-full rounded-xl bg-black/50 border border-violet-500/30 px-3 py-2 text-xs text-white"
            />

            <div className="grid grid-cols-3 gap-2 items-center">
              <input
                value={airdropForm.logoSymbol}
                onChange={(e) =>
                  setAirdropForm({ ...airdropForm, logoSymbol: e.target.value.toUpperCase() })
                }
                maxLength={3}
                placeholder="SYM"
                className="rounded-xl bg-black/50 border border-violet-500/30 px-3 py-2 text-xs text-center font-mono-num text-white"
              />
              <label className="flex items-center gap-1.5 text-[11px] text-violet-200">
                <span>BG</span>
                <input
                  type="color"
                  value={airdropForm.logoColor}
                  onChange={(e) =>
                    setAirdropForm({ ...airdropForm, logoColor: e.target.value })
                  }
                  className="w-8 h-8 rounded bg-transparent border-0 cursor-pointer"
                />
              </label>
              <label className="flex items-center gap-1.5 text-[11px] text-violet-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={airdropForm.featured}
                  onChange={(e) =>
                    setAirdropForm({ ...airdropForm, featured: e.target.checked })
                  }
                  className="accent-amber-400"
                />
                <span>Featured</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={savingAirdrop}
              className="w-full btn-imperial-gold py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>
                {savingAirdrop
                  ? t.common.loading
                  : airdropForm.id
                    ? t.common.save
                    : t.common.create}
              </span>
            </button>
          </form>

          {/* Existing Airdrops List */}
          <div className="lg:col-span-7 space-y-2.5">
            {overview.airdrops.map((a) => (
              <div
                key={a.id}
                className="empire-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-extrabold text-white">
                      {lang === "fa" ? a.nameFa : a.name}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-violet-500/20 text-[10px] text-violet-200">
                      {a.category}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-400/15 text-[10px] font-mono-num text-amber-300">
                      +{a.rewardPoints} PTS
                    </span>
                  </div>
                  <p className="text-[11px] text-violet-300/75 mt-1 truncate">
                    {a.estimatedReward} • {a.officialUrl}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setAirdropForm({
                        id: a.id,
                        name: a.name,
                        nameFa: a.nameFa,
                        description: a.description,
                        descriptionFa: a.descriptionFa,
                        category: a.category,
                        status: a.status,
                        estimatedReward: a.estimatedReward,
                        rewardPoints: a.rewardPoints,
                        requirements: a.requirements,
                        requirementsFa: a.requirementsFa,
                        officialUrl: a.officialUrl,
                        logoColor: a.logoColor,
                        logoAccent: a.logoAccent,
                        logoSymbol: a.logoSymbol,
                        endAt: new Date(a.endAt).toISOString().slice(0, 10),
                        featured: a.featured,
                      })
                    }
                    className="p-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-400/30 cursor-pointer"
                    title={t.common.edit}
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteAirdrop(a.id)}
                    className="p-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-400/30 cursor-pointer"
                    title={t.common.delete}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* === TAB 3: MISSIONS & REWARDS CRUD === */}
      {tab === "missions" && overview && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleSaveMission}
            className="lg:col-span-5 empire-card-gold rounded-3xl p-5 space-y-3 h-fit"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-amber-300" />
                <span>
                  {missionForm.id
                    ? lang === "fa"
                      ? "ویرایش مأموریت"
                      : "Edit Mission"
                    : lang === "fa"
                      ? "ایجاد مأموریت جدید"
                      : "Create Mission"}
                </span>
              </h2>
              {missionForm.id > 0 && (
                <button
                  type="button"
                  onClick={() => setMissionForm(EMPTY_MISSION_FORM)}
                  className="text-xs text-violet-200 hover:text-white cursor-pointer"
                >
                  {t.common.cancel}
                </button>
              )}
            </div>

            <input
              required
              value={missionForm.titleFa}
              onChange={(e) => setMissionForm({ ...missionForm, titleFa: e.target.value })}
              placeholder="عنوان مأموریت (فارسی)"
              className="w-full rounded-xl bg-black/50 border border-violet-500/30 px-3 py-2 text-xs text-white"
            />
            <input
              required
              value={missionForm.title}
              onChange={(e) => setMissionForm({ ...missionForm, title: e.target.value })}
              placeholder="Mission Title (English)"
              className="w-full rounded-xl bg-black/50 border border-violet-500/30 px-3 py-2 text-xs text-white"
            />

            <div className="grid grid-cols-3 gap-2">
              <select
                value={missionForm.type}
                onChange={(e) => setMissionForm({ ...missionForm, type: e.target.value })}
                className="rounded-xl bg-[#120D24] border border-violet-500/30 px-2 py-2 text-xs text-white"
              >
                <option value="daily">Daily / روزانه</option>
                <option value="telegram_channel">Telegram Channel</option>
                <option value="invite_friends">Invite Friends</option>
                <option value="visit_project">Visit Project</option>
                <option value="special">Special / ویژه</option>
              </select>
              <input
                type="number"
                value={missionForm.rewardPoints}
                onChange={(e) =>
                  setMissionForm({ ...missionForm, rewardPoints: Number(e.target.value) })
                }
                placeholder="Reward PTS"
                className="rounded-xl bg-black/50 border border-violet-500/30 px-3 py-2 text-xs text-amber-300 font-mono-num"
              />
              <input
                type="number"
                min={1}
                value={missionForm.targetCount}
                onChange={(e) =>
                  setMissionForm({ ...missionForm, targetCount: Number(e.target.value) })
                }
                placeholder="Target"
                className="rounded-xl bg-black/50 border border-violet-500/30 px-3 py-2 text-xs text-white font-mono-num"
              />
            </div>

            <input
              value={missionForm.actionUrl}
              onChange={(e) =>
                setMissionForm({ ...missionForm, actionUrl: e.target.value })
              }
              placeholder="Action URL (optional)"
              className="w-full rounded-xl bg-black/50 border border-violet-500/30 px-3 py-2 text-xs text-cyan-200 font-mono-num"
            />

            <textarea
              rows={2}
              value={missionForm.descriptionFa}
              onChange={(e) =>
                setMissionForm({ ...missionForm, descriptionFa: e.target.value })
              }
              placeholder="توضیحات فارسی"
              className="w-full rounded-xl bg-black/50 border border-violet-500/30 px-3 py-2 text-xs text-white"
            />
            <textarea
              rows={2}
              value={missionForm.description}
              onChange={(e) =>
                setMissionForm({ ...missionForm, description: e.target.value })
              }
              placeholder="English description"
              className="w-full rounded-xl bg-black/50 border border-violet-500/30 px-3 py-2 text-xs text-white"
            />

            <button
              type="submit"
              disabled={savingMission}
              className="w-full btn-imperial-gold py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{missionForm.id ? t.common.save : t.common.create}</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-2.5">
            {overview.missions.map((m) => (
              <div
                key={m.id}
                className="empire-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-extrabold text-white">
                      {lang === "fa" ? m.titleFa : m.title}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-violet-500/20 text-[10px] text-violet-200">
                      {m.type}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-400/15 text-[10px] font-mono-num text-amber-300">
                      +{m.rewardPoints} PTS
                    </span>
                  </div>
                  <p className="text-[11px] text-violet-300/75 mt-1">
                    Target: {m.targetCount} • {lang === "fa" ? m.descriptionFa : m.description}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setMissionForm({
                        id: m.id,
                        title: m.title,
                        titleFa: m.titleFa,
                        description: m.description,
                        descriptionFa: m.descriptionFa,
                        type: m.type,
                        rewardPoints: m.rewardPoints,
                        targetCount: m.targetCount,
                        actionUrl: m.actionUrl || "",
                      })
                    }
                    className="p-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-400/30 cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteMission(m.id)}
                    className="p-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-400/30 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* === TAB 4: USERS MANAGEMENT === */}
      {tab === "users" && overview && (
        <div className="space-y-4">
          <input
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
            placeholder={
              lang === "fa"
                ? "جستجوی کاربر بر اساس نام، یوزرنیم یا شناسه تلگرام..."
                : "Search user by name, username, or Telegram ID..."
            }
            className="w-full rounded-2xl bg-[#130E24] border border-violet-500/30 px-4 py-3 text-xs sm:text-sm text-white"
          />

          <div className="space-y-2.5">
            {filteredUsers.map((u) => {
              const deltaVal = pointsDeltaMap[u.id] || "";
              return (
                <div
                  key={u.id}
                  className={`empire-card rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                    u.isBanned ? "border-rose-500/50 opacity-75" : ""
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-extrabold text-white">
                        {u.firstName} {u.lastName || ""}
                      </span>
                      {u.username && (
                        <span className="text-xs font-mono-num text-cyan-300">
                          @{u.username}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-full bg-white/[0.06] text-[10px] font-mono-num text-violet-200">
                        ID: {u.telegramId}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-400/15 text-[10px] font-mono-num text-amber-300">
                        Lv.{u.miningLevel}
                      </span>
                      {u.isBanned && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-[10px] text-rose-300 font-bold">
                          BANNED
                        </span>
                      )}
                      {u.isAdmin && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-[10px] text-emerald-300 font-bold">
                          ADMIN
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-4 text-xs font-mono-num text-violet-200/80">
                      <span>
                        Balance: <strong className="text-white">{formatNum(u.points, lang)}</strong>
                      </span>
                      <span>
                        Earned: <strong className="text-emerald-300">{formatNum(u.totalEarned, lang)}</strong>
                      </span>
                      <span>
                        Refs: <strong className="text-cyan-300">{formatNum(u.referralCount, lang)}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        value={deltaVal}
                        onChange={(e) =>
                          setPointsDeltaMap((prev) => ({
                            ...prev,
                            [u.id]: e.target.value,
                          }))
                        }
                        placeholder="+/- PTS"
                        className="w-24 rounded-xl bg-black/55 border border-violet-500/35 px-2.5 py-1.5 text-xs font-mono-num text-amber-200"
                      />
                      <button
                        type="button"
                        disabled={!deltaVal || Number(deltaVal) === 0}
                        onClick={() =>
                          handleUserPatch(u.id, { pointsDelta: Number(deltaVal) })
                        }
                        className="btn-imperial-gold px-3 py-1.5 rounded-xl text-xs cursor-pointer disabled:opacity-40"
                      >
                        {lang === "fa" ? "اعمال" : "Apply"}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleUserPatch(u.id, { isBanned: !u.isBanned })}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer inline-flex items-center gap-1 ${
                        u.isBanned
                          ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-300"
                          : "bg-rose-500/15 border-rose-400/40 text-rose-300"
                      }`}
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>
                        {u.isBanned
                          ? lang === "fa"
                            ? "رفع مسدودی"
                            : "Unban"
                          : lang === "fa"
                            ? "مسدود"
                            : "Ban"}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* === TAB 5: TELEGRAM BOT CONTROL & REAL NOTIFICATIONS === */}
      {tab === "bot" && overview && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Bot Diagnostics & Webhook Setup */}
          <div className="empire-card-gold rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-black text-white flex items-center gap-2">
                <Bot className="w-4 h-4 text-cyan-300" />
                <span>
                  {lang === "fa"
                    ? "وضعیت اتصال مستقیم Telegram Bot API"
                    : "Live Telegram Bot API Status"}
                </span>
              </h2>
              <span
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold border inline-flex items-center gap-1 ${
                  overview.botStatus.connected
                    ? "bg-emerald-500/20 border-emerald-400/45 text-emerald-300"
                    : "bg-rose-500/20 border-rose-400/45 text-rose-300"
                }`}
              >
                <CheckCircle2 className="w-3 h-3" />
                {overview.botStatus.connected ? "CONNECTED" : "CHECK"}
              </span>
            </div>

            <div className="rounded-2xl bg-black/45 border border-violet-500/25 p-3.5 space-y-1.5 text-xs font-mono-num">
              <div className="flex justify-between gap-2">
                <span className="text-violet-300/75">Bot Account:</span>
                <span className="text-cyan-200 font-bold">
                  {overview.botStatus.botInfo
                    ? `@${overview.botStatus.botInfo.username} (${overview.botStatus.botInfo.first_name})`
                    : overview.botStatus.botError || "Unavailable"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-violet-300/75">Server Token:</span>
                <span className="text-amber-200">
                  {overview.botStatus.maskedToken} (Server-Only)
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-violet-300/75">Webhook URL:</span>
                <span className="text-white truncate max-w-[220px]" dir="ltr">
                  {overview.botStatus.webhook?.url || "Not registered yet"}
                </span>
              </div>
            </div>

            {/* Setup Webhook & Menu Button */}
            <div className="space-y-2.5">
              <label className="text-xs font-bold text-violet-100 block">
                {lang === "fa"
                  ? "آدرس عمومی HTTPS مینی‌اپ (برای Webhook و دکمه Start)"
                  : "Public HTTPS Mini App URL (for Webhook & Start Button)"}
              </label>
              <input
                dir="ltr"
                value={appUrlInput}
                onChange={(e) => setAppUrlInput(e.target.value)}
                placeholder="https://your-domain.com"
                className="w-full rounded-xl bg-black/55 border border-violet-500/35 px-3 py-2.5 text-xs font-mono-num text-cyan-200"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={botBusy === "setup_webhook"}
                  onClick={() =>
                    handleBotAction("setup_webhook", { appUrl: appUrlInput })
                  }
                  className="btn-imperial-gold py-2.5 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Webhook className="w-4 h-4" />
                  <span>
                    {botBusy === "setup_webhook"
                      ? t.common.loading
                      : lang === "fa"
                        ? "تنظیم Webhook + دکمه Mini App"
                        : "Set Webhook + Mini App"}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={botBusy === "test_ping"}
                  onClick={() =>
                    handleBotAction("test_ping", { testChatId })
                  }
                  className="btn-imperial-violet py-2.5 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${botBusy === "test_ping" ? "animate-spin" : ""}`}
                  />
                  <span>
                    {lang === "fa" ? "آزمایش اتصال واقعی ربات" : "Test Live Bot API"}
                  </span>
                </button>
              </div>

              <input
                dir="ltr"
                value={testChatId}
                onChange={(e) => setTestChatId(e.target.value)}
                placeholder={
                  lang === "fa"
                    ? "اختیاری: شناسه عددی چت تلگرام برای ارسال پیام تست مستقیم"
                    : "Optional: Telegram numeric chat ID for live test message"
                }
                className="w-full rounded-xl bg-black/45 border border-white/10 px-3 py-2 text-xs font-mono-num text-white"
              />
            </div>

            {/* Platform Settings Form */}
            <div className="pt-3 border-t border-white/10 space-y-2.5">
              <h3 className="text-xs font-extrabold text-amber-200">
                {lang === "fa" ? "تنظیمات پاداش‌ها و کانال" : "Rewards & Channel Settings"}
              </h3>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[10px] text-violet-300 block mb-1">
                    {lang === "fa" ? "پاداش دعوت" : "Referral PTS"}
                  </label>
                  <input
                    type="number"
                    value={settingsForm.referralRewardPoints}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        referralRewardPoints: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl bg-black/50 border border-violet-500/30 px-2.5 py-1.5 text-xs font-mono-num text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-violet-300 block mb-1">
                    {lang === "fa" ? "پاداش روزانه" : "Daily PTS"}
                  </label>
                  <input
                    type="number"
                    value={settingsForm.dailyBaseReward}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        dailyBaseReward: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl bg-black/50 border border-violet-500/30 px-2.5 py-1.5 text-xs font-mono-num text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-violet-300 block mb-1">
                    {lang === "fa" ? "ساعت استخراج" : "Mine Hours"}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={settingsForm.miningSessionHours}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        miningSessionHours: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl bg-black/50 border border-violet-500/30 px-2.5 py-1.5 text-xs font-mono-num text-white"
                  />
                </div>
              </div>

              {/* Enable / Disable toggles */}
              <div className="grid grid-cols-3 gap-2 pt-1">
                <label className="flex items-center gap-1.5 text-[11px] text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsForm.miningEnabled}
                    onChange={(e) => setSettingsForm({ ...settingsForm, miningEnabled: e.target.checked })}
                    className="accent-green-500"
                  />
                  <span>{lang === "fa" ? "استخراج فعال" : "Mining On"}</span>
                </label>
                <label className="flex items-center gap-1.5 text-[11px] text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsForm.dailyEnabled}
                    onChange={(e) => setSettingsForm({ ...settingsForm, dailyEnabled: e.target.checked })}
                    className="accent-blue-500"
                  />
                  <span>{lang === "fa" ? "روزانه فعال" : "Daily On"}</span>
                </label>
                <label className="flex items-center gap-1.5 text-[11px] text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsForm.paymentEnabled}
                    onChange={(e) => setSettingsForm({ ...settingsForm, paymentEnabled: e.target.checked })}
                    className="accent-red-500"
                  />
                  <span>{lang === "fa" ? "پرداخت فعال" : "Payment On"}</span>
                </label>
              </div>

              {/* Payment settings */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-violet-300 block mb-1">
                    {lang === "fa" ? "مبلغ پرداخت (TON)" : "Payment (TON)"}
                  </label>
                  <input
                    value={settingsForm.paymentAmountTon}
                    onChange={(e) => setSettingsForm({ ...settingsForm, paymentAmountTon: e.target.value })}
                    className="w-full rounded-xl bg-black/50 border border-violet-500/30 px-2.5 py-1.5 text-xs font-mono-num text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-violet-300 block mb-1">
                    {lang === "fa" ? "آدرس دریافت" : "Deposit Address"}
                  </label>
                  <input
                    dir="ltr"
                    value={settingsForm.paymentAddress}
                    onChange={(e) => setSettingsForm({ ...settingsForm, paymentAddress: e.target.value })}
                    className="w-full rounded-xl bg-black/50 border border-violet-500/30 px-2.5 py-1.5 text-[10px] font-mono-num text-blue-300"
                  />
                </div>
              </div>

              {/* League editor */}
              <div className="pt-1">
                <h4 className="text-[11px] font-extrabold text-amber-300 mb-2">
                  {lang === "fa" ? "لیگ‌ها (نام و حداقل امتیاز)" : "Leagues (Name & Min Points)"}
                </h4>
                <div className="grid grid-cols-2 gap-1.5">
                  {leagueForm.names.map((name, i) => (
                    <div key={i} className="flex items-center gap-1">
                      <span className="text-[9px] text-neutral-500 w-6 shrink-0 text-center">Lv{i + 1}</span>
                      <input
                        value={name}
                        onChange={(e) => {
                          const next = [...leagueForm.names];
                          next[i] = e.target.value;
                          setLeagueForm({ ...leagueForm, names: next });
                        }}
                        className="flex-1 min-w-0 rounded-lg bg-black/50 border border-white/15 px-1.5 py-1 text-[10px] text-white"
                      />
                      <input
                        type="number"
                        value={leagueForm.minPoints[i]}
                        onChange={(e) => {
                          const next = [...leagueForm.minPoints];
                          next[i] = Number(e.target.value);
                          setLeagueForm({ ...leagueForm, minPoints: next });
                        }}
                        className="w-20 shrink-0 rounded-lg bg-black/50 border border-white/15 px-1.5 py-1 text-[10px] font-mono-num text-amber-300"
                      />
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={botBusy === "update_settings"}
                  onClick={() =>
                    handleBotAction("update_settings", {
                      leagueNames: leagueForm.names,
                      leagueMinPoints: leagueForm.minPoints,
                    })
                  }
                  className="w-full mt-2 py-2 rounded-xl bg-amber-700 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {lang === "fa" ? "ذخیره لیگ‌ها" : "Save Leagues"}
                </button>
              </div>

              <button
                type="button"
                disabled={botBusy === "update_settings"}
                onClick={() =>
                  handleBotAction("update_settings", {
                    ...settingsForm,
                    webappUrl: appUrlInput,
                  })
                }
                className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white cursor-pointer"
              >
                {lang === "fa" ? "ذخیره تنظیمات پاداش" : "Save Platform Settings"}
              </button>
            </div>

            {/* Mining & Daily Rewards Editor */}
            <div className="pt-3 border-t border-white/10 space-y-3">
              <h3 className="text-xs font-extrabold text-green-300">
                {lang === "fa" ? "پاداش استخراج هر لیگ (۱۲ ساعت)" : "Mining Reward per League (12h)"}
              </h3>
              <div className="grid grid-cols-5 gap-1.5">
                {rewardsForm.mining.map((v, i) => (
                  <div key={i}>
                    <label className="text-[9px] text-neutral-500 block text-center mb-0.5">Lv{i + 1}</label>
                    <input
                      type="number"
                      value={v}
                      onChange={(e) => {
                        const next = [...rewardsForm.mining];
                        next[i] = Number(e.target.value);
                        setRewardsForm({ ...rewardsForm, mining: next });
                      }}
                      className="w-full rounded-lg bg-black/50 border border-white/15 px-1.5 py-1.5 text-[11px] font-mono-num text-white text-center"
                    />
                  </div>
                ))}
              </div>
              <h3 className="text-xs font-extrabold text-blue-300 pt-1">
                {lang === "fa" ? "پاداش روزانه (۷ روز)" : "Daily Rewards (7 days)"}
              </h3>
              <div className="grid grid-cols-7 gap-1.5">
                {rewardsForm.daily.map((v, i) => (
                  <div key={i}>
                    <label className="text-[9px] text-neutral-500 block text-center mb-0.5">D{i + 1}</label>
                    <input
                      type="number"
                      value={v}
                      onChange={(e) => {
                        const next = [...rewardsForm.daily];
                        next[i] = Number(e.target.value);
                        setRewardsForm({ ...rewardsForm, daily: next });
                      }}
                      className="w-full rounded-lg bg-black/50 border border-white/15 px-1.5 py-1.5 text-[11px] font-mono-num text-white text-center"
                    />
                  </div>
                ))}
              </div>
              <button
                type="button"
                disabled={botBusy === "update_settings"}
                onClick={() =>
                  handleBotAction("update_settings", {
                    miningRewards: rewardsForm.mining,
                    dailyRewards: rewardsForm.daily,
                  })
                }
                className="w-full py-2 rounded-xl bg-green-700 hover:bg-green-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {lang === "fa" ? "ذخیره پاداش‌ها" : "Save Rewards"}
              </button>
            </div>

            {/* Maintenance Mode */}
            <div className="pt-3 border-t border-white/10 space-y-3">
              <h3 className="text-xs font-extrabold text-red-300 flex items-center gap-2">
                <Wrench className="w-3.5 h-3.5" />
                {lang === "fa" ? "حالت تعمیرات (Maintenance Mode)" : "Maintenance Mode"}
              </h3>
              <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={maintenanceForm.active}
                  onChange={(e) =>
                    setMaintenanceForm({ ...maintenanceForm, active: e.target.checked })
                  }
                  className="accent-red-500"
                />
                <span>
                  {lang === "fa"
                    ? "فعال‌سازی حالت تعمیرات (مخفی شدن ایردراپ از کاربران)"
                    : "Enable maintenance (hide app from users)"}
                </span>
              </label>
              <input
                value={maintenanceForm.title}
                onChange={(e) =>
                  setMaintenanceForm({ ...maintenanceForm, title: e.target.value })
                }
                placeholder="SYSTEM UPDATE IN PROGRESS"
                className="w-full rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white"
              />
              <textarea
                rows={3}
                value={maintenanceForm.text}
                onChange={(e) =>
                  setMaintenanceForm({ ...maintenanceForm, text: e.target.value })
                }
                placeholder={lang === "fa" ? "متن صفحه تعمیرات" : "Maintenance text"}
                className="w-full rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white"
              />
              <input
                dir="ltr"
                value={maintenanceForm.channelUrl}
                onChange={(e) =>
                  setMaintenanceForm({ ...maintenanceForm, channelUrl: e.target.value })
                }
                placeholder="https://t.me/..."
                className="w-full rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-blue-300 font-mono-num"
              />
              <input
                value={maintenanceForm.buttonText}
                onChange={(e) =>
                  setMaintenanceForm({ ...maintenanceForm, buttonText: e.target.value })
                }
                placeholder="FOLLOW OFFICIAL CHANNEL"
                className="w-full rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white"
              />
              <button
                type="button"
                disabled={botBusy === "maintenance"}
                onClick={() =>
                  handleBotAction("maintenance", {
                    maintenanceActive: maintenanceForm.active,
                    maintenanceTitle: maintenanceForm.title,
                    maintenanceText: maintenanceForm.text,
                    maintenanceChannelUrl: maintenanceForm.channelUrl,
                    maintenanceButtonText: maintenanceForm.buttonText,
                  })
                }
                className="w-full py-2.5 rounded-xl bg-red-700 hover:bg-red-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {lang === "fa" ? "اعمال حالت تعمیرات" : "Apply Maintenance"}
              </button>
            </div>
          </div>

          {/* Real Notification / Telegram Broadcast Composer */}
          <div className="empire-card rounded-3xl p-5 space-y-4">
            <h2 className="text-sm font-black text-white flex items-center gap-2">
              <Bell className="w-4 h-4 text-amber-300" />
              <span>
                {lang === "fa"
                  ? "ارسال اعلان همگانی (مینی‌اپ + ربات تلگرام)"
                  : "Broadcast Alert (Mini App + Telegram Bot)"}
              </span>
            </h2>

            <div className="space-y-2.5">
              <input
                value={notifForm.titleFa}
                onChange={(e) =>
                  setNotifForm({ ...notifForm, titleFa: e.target.value })
                }
                placeholder={lang === "fa" ? "عنوان اعلان (فارسی)" : "Alert Title (FA)"}
                className="w-full rounded-xl bg-black/50 border border-violet-500/30 px-3 py-2 text-xs text-white"
              />
              <input
                value={notifForm.title}
                onChange={(e) =>
                  setNotifForm({ ...notifForm, title: e.target.value })
                }
                placeholder="Alert Title (EN)"
                className="w-full rounded-xl bg-black/50 border border-violet-500/30 px-3 py-2 text-xs text-white"
              />
              <textarea
                rows={3}
                value={notifForm.messageFa}
                onChange={(e) =>
                  setNotifForm({ ...notifForm, messageFa: e.target.value })
                }
                placeholder={
                  lang === "fa" ? "متن پیام اعلان (فارسی)" : "Alert Message (FA)"
                }
                className="w-full rounded-xl bg-black/50 border border-violet-500/30 px-3 py-2 text-xs text-white"
              />
              <textarea
                rows={2}
                value={notifForm.message}
                onChange={(e) =>
                  setNotifForm({ ...notifForm, message: e.target.value })
                }
                placeholder="Alert Message (EN)"
                className="w-full rounded-xl bg-black/50 border border-violet-500/30 px-3 py-2 text-xs text-white"
              />

              <label className="flex items-center gap-2 text-xs text-violet-100 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifForm.alsoSendTelegram}
                  onChange={(e) =>
                    setNotifForm({
                      ...notifForm,
                      alsoSendTelegram: e.target.checked,
                    })
                  }
                  className="accent-amber-400"
                />
                <span>
                  {lang === "fa"
                    ? "ارسال هم‌زمان از طریق Telegram Bot API به کاربران تلگرامی"
                    : "Also deliver live via Telegram Bot API to Telegram users"}
                </span>
              </label>

              <button
                type="button"
                disabled={
                  botBusy === "send_notification" ||
                  (!notifForm.messageFa.trim() && !notifForm.message.trim())
                }
                onClick={() => handleBotAction("send_notification", notifForm)}
                className="w-full btn-imperial-gold py-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45"
              >
                <Send className="w-4 h-4" />
                <span>
                  {botBusy === "send_notification"
                    ? t.common.loading
                    : lang === "fa"
                      ? "ارسال اعلان واقعی"
                      : "Send Real Notification"}
                </span>
              </button>
            </div>

            {/* Sent History */}
            <div className="pt-3 border-t border-white/10 space-y-2 max-h-48 overflow-y-auto">
              <p className="text-[11px] font-bold text-violet-300">
                {lang === "fa" ? "آخرین اعلان‌های ارسال‌شده" : "Recent Broadcasts"}
              </p>
              {overview.notifications.slice(0, 5).map((n) => (
                <div
                  key={n.id}
                  className="rounded-xl bg-black/35 border border-white/[0.06] p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white truncate">
                      {lang === "fa" ? n.titleFa : n.title}
                    </span>
                    {n.sentViaTelegram && (
                      <span className="text-[10px] text-cyan-300 font-mono-num">
                        TG:{n.telegramSuccessCount}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-violet-200/75 truncate mt-0.5">
                    {lang === "fa" ? n.messageFa : n.message}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
