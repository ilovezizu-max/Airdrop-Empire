"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bell,
  Bot,
  Gift,
  Globe,
  Home,
  Pickaxe,
  Shield,
  Sparkles,
  User,
  Volume2,
  VolumeX,
} from "lucide-react";
import type {
  AirdropItem,
  DashboardPayload,
  HistoryItem,
  Lang,
  MiningUpgradeItem,
  MissionItem,
  TabKey,
} from "@/types/empire";
import { COPY, formatNum } from "@/lib/i18n";
import { triggerFeedback } from "@/lib/sound";
import { EmpireCrownLogo } from "./ImperialIcons";
import { HomeView } from "./HomeView";
import { AirdropsView } from "./AirdropsView";
import { MiningView } from "./MiningView";
import {
  MissionsReferralView,
  type ReferralsPayload,
} from "./MissionsReferralView";
import { ProfileView } from "./ProfileView";
import { NotificationsDrawer } from "./NotificationsDrawer";
import { AdminPanel } from "./AdminPanel";

interface EmpireShellProps {
  initialAdminOpen?: boolean;
}

interface ToastState {
  id: number;
  message: string;
  tone: "success" | "error" | "info";
}

export function EmpireShell({ initialAdminOpen = false }: EmpireShellProps) {
  const [lang, setLang] = useState<Lang>("fa");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>("home");
  const [missionsSubTab, setMissionsSubTab] = useState<"missions" | "referrals">(
    "missions"
  );
  const [adminMode, setAdminMode] = useState(initialAdminOpen);
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false);

  const [loading, setLoading] = useState(true);
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [airdrops, setAirdrops] = useState<AirdropItem[]>([]);
  const [miningUpgrades, setMiningUpgrades] = useState<MiningUpgradeItem[]>([]);
  const [dailyRewards, setDailyRewards] = useState<number[]>([
    500, 750, 1000, 1500, 2200, 3200, 5000,
  ]);
  const [miningHistory, setMiningHistory] = useState<HistoryItem[]>([]);
  const [referrals, setReferrals] = useState<ReferralsPayload | null>(null);
  const [profileData, setProfileData] = useState<{
    summary: { totalUsers: number; joinedAirdropsCount: number; completedMissionsCount: number };
    breakdown: { type: string; points: number }[];
    history: HistoryItem[];
  } | null>(null);

  const [botConnected, setBotConnected] = useState(false);
  const [botUsername, setBotUsername] = useState<string | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback(
    (message: string, tone: "success" | "error" | "info" = "info") => {
      const id = Date.now();
      setToast({ id, message, tone });
      setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 3600);
    },
    []
  );

  // Restore saved language preference & sync document direction
  useEffect(() => {
    const saved = window.localStorage.getItem("empire_lang");
    if (saved === "fa" || saved === "en") {
      setLang(saved);
    }
  }, []);

  useEffect(() => {
    document.documentElement.dir = lang === "fa" ? "rtl" : "ltr";
    document.documentElement.lang = lang;
    window.localStorage.setItem("empire_lang", lang);
  }, [lang]);

  const fetchCoreData = useCallback(async () => {
    const [dashRes, dropsRes, mineRes, refRes, profRes] = await Promise.all([
      fetch("/api/dashboard", { cache: "no-store" }),
      fetch("/api/airdrops", { cache: "no-store" }),
      fetch("/api/mining", { cache: "no-store" }),
      fetch("/api/referrals", { cache: "no-store" }),
      fetch("/api/profile", { cache: "no-store" }),
    ]);

    const [dashJson, dropsJson, mineJson, refJson, profJson] = await Promise.all([
      dashRes.json() as Promise<DashboardPayload>,
      dropsRes.json() as Promise<{ ok: boolean; airdrops: AirdropItem[] }>,
      mineRes.json() as Promise<{
        ok: boolean;
        upgrades: MiningUpgradeItem[];
        dailyRewards: number[];
        history: HistoryItem[];
      }>,
      refRes.json() as Promise<{ ok: boolean } & ReferralsPayload>,
      profRes.json() as Promise<{
        ok: boolean;
        isAdmin: boolean;
        summary: {
          totalUsers: number;
          joinedAirdropsCount: number;
          completedMissionsCount: number;
        };
        breakdown: { type: string; points: number }[];
        history: HistoryItem[];
      }>,
    ]);

    if (dashJson.ok) setDashboard(dashJson);
    if (dropsJson.ok) setAirdrops(dropsJson.airdrops);
    if (mineJson.ok) {
      setMiningUpgrades(mineJson.upgrades);
      setDailyRewards(mineJson.dailyRewards);
      setMiningHistory(mineJson.history);
    }
    if (refJson.ok) setReferrals(refJson);
    if (profJson.ok) {
      setProfileData({
        summary: profJson.summary,
        breakdown: profJson.breakdown,
        history: profJson.history,
      });
      setIsAdminUnlocked(Boolean(profJson.isAdmin));
    }
  }, []);

  // Initial mount: Telegram Mini App auto-detection & server HMAC validation
  useEffect(() => {
    let active = true;
    async function boot() {
      try {
        const tgWebApp = (
          window as unknown as {
            Telegram?: {
              WebApp?: {
                initData?: string;
                ready?: () => void;
                expand?: () => void;
                setHeaderColor?: (color: string) => void;
                setBackgroundColor?: (color: string) => void;
              };
            };
          }
        ).Telegram?.WebApp;

        const urlParams = new URLSearchParams(window.location.search);
        const refParam = urlParams.get("ref") || undefined;

        if (tgWebApp?.initData && tgWebApp.initData.length > 20) {
          tgWebApp.ready?.();
          tgWebApp.expand?.();
          tgWebApp.setHeaderColor?.("#06050b");
          tgWebApp.setBackgroundColor?.("#06050b");

          await fetch("/api/auth/telegram", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              initData: tgWebApp.initData,
              referralCode: refParam,
            }),
          });
        }

        // Fetch live bot connection status + initial dashboard data
        const authRes = await fetch("/api/auth/telegram", { cache: "no-store" });
        const authJson = (await authRes.json()) as {
          ok?: boolean;
          bot?: { connected?: boolean; username?: string | null };
          user?: { languageCode?: string };
        };
        if (active && authJson.ok) {
          setBotConnected(Boolean(authJson.bot?.connected));
          setBotUsername(authJson.bot?.username ?? null);
          if (authJson.user?.languageCode === "en") {
            setLang("en");
          }
        }

        if (refParam) {
          await fetch("/api/referrals", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ referralCode: refParam }),
          }).catch(() => null);
        }

        await fetchCoreData();
      } catch (err) {
        console.error("Boot error:", err);
      } finally {
        if (active) setLoading(false);
      }
    }
    boot();
    return () => {
      active = false;
    };
  }, [fetchCoreData]);

  const handleNavigate = (tab: TabKey, subTab?: "missions" | "referrals") => {
    triggerFeedback("switch", soundEnabled);
    setAdminMode(false);
    setActiveTab(tab);
    if (subTab) setMissionsSubTab(subTab);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleToggleLang = () => {
    triggerFeedback("switch", soundEnabled);
    setLang((prev) => (prev === "fa" ? "en" : "fa"));
  };

  const handleClaimDaily = async () => {
    setBusyKey("daily");
    try {
      const res = await fetch("/api/mining", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "daily" }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        messageFa?: string;
        messageEn?: string;
        error?: string;
      };
      if (res.ok && json.ok) {
        triggerFeedback("claim", soundEnabled);
        showToast(lang === "fa" ? json.messageFa! : json.messageEn!, "success");
        await fetchCoreData();
      } else {
        triggerFeedback("error", soundEnabled);
        showToast(json.error || "Failed to claim daily bonus", "error");
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleMiningAction = async (
    action: string,
    upgradeId?: number
  ): Promise<{ tapYield?: number } | null> => {
    const key = upgradeId ? `upg-${upgradeId}` : `mine-${action}`;
    setBusyKey(key);
    try {
      const res = await fetch("/api/mining", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, upgradeId }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        messageFa?: string;
        messageEn?: string;
        error?: string;
        tapYield?: number;
        upgrades?: MiningUpgradeItem[];
        dailyRewards?: number[];
        history?: HistoryItem[];
      };
      if (res.ok && json.ok) {
        triggerFeedback(
          action === "tap"
            ? "tap"
            : action === "upgrade" || action === "level_up"
              ? "upgrade"
              : "claim",
          soundEnabled
        );
        if (json.upgrades) setMiningUpgrades(json.upgrades);
        if (json.history) setMiningHistory(json.history);
        if (action !== "tap" && (json.messageFa || json.messageEn)) {
          showToast(lang === "fa" ? json.messageFa! : json.messageEn!, "success");
        }
        await fetchCoreData();
        return { tapYield: json.tapYield };
      } else {
        triggerFeedback("error", soundEnabled);
        showToast(json.error || "Mining action failed", "error");
        return null;
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleParticipateAirdrop = async (airdropId: number) => {
    setBusyKey(`drop-${airdropId}`);
    try {
      const res = await fetch(`/api/airdrops/${airdropId}/participate`, {
        method: "POST",
      });
      const json = (await res.json()) as {
        ok?: boolean;
        rewardAwarded?: number;
        error?: string;
      };
      if (res.ok && json.ok) {
        triggerFeedback("claim", soundEnabled);
        showToast(
          lang === "fa"
            ? `شرکت در ایردراپ ثبت شد! +${formatNum(json.rewardAwarded || 0, lang)} امتیاز`
            : `Participation verified! +${formatNum(json.rewardAwarded || 0, lang)} PTS`,
          "success"
        );
        await fetchCoreData();
      } else {
        triggerFeedback("error", soundEnabled);
        showToast(json.error || "Could not participate", "error");
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleMissionAction = async (
    mission: MissionItem,
    step: "start" | "verify" | "claim"
  ) => {
    setBusyKey(`mission-${mission.id}`);
    try {
      const res = await fetch(`/api/missions/${mission.id}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        messageFa?: string;
        messageEn?: string;
        error?: string;
      };
      if (res.ok && json.ok) {
        triggerFeedback(step === "claim" ? "claim" : "switch", soundEnabled);
        if (json.messageFa || json.messageEn) {
          showToast(lang === "fa" ? json.messageFa! : json.messageEn!, "success");
        }
        await fetchCoreData();
      } else {
        triggerFeedback("error", soundEnabled);
        showToast(json.error || "Mission verification failed", "error");
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleApplyReferralCode = async (code: string) => {
    setBusyKey("apply-ref");
    try {
      const res = await fetch("/api/referrals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ referralCode: code }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        messageFa?: string;
        messageEn?: string;
        error?: string;
      };
      if (res.ok && json.ok) {
        triggerFeedback("claim", soundEnabled);
        showToast(lang === "fa" ? json.messageFa! : json.messageEn!, "success");
        await fetchCoreData();
      } else {
        triggerFeedback("error", soundEnabled);
        showToast(json.error || "Invalid referral code", "error");
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    await fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    await fetchCoreData();
  };

  const handleLogoutAdmin = async () => {
    await fetch("/api/auth/admin", { method: "DELETE" });
    setIsAdminUnlocked(false);
    showToast(lang === "fa" ? "پنل مدیریت قفل شد" : "Admin panel locked", "info");
  };

  const t = COPY[lang];

  const navItems: { key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: "home", label: t.nav.home, icon: Home },
    { key: "airdrops", label: t.nav.airdrops, icon: Sparkles },
    { key: "mining", label: t.nav.mining, icon: Pickaxe },
    { key: "missions", label: t.nav.missions, icon: Gift },
    { key: "profile", label: t.nav.profile, icon: User },
  ];

  return (
    <div className="min-h-dvh empire-grid-bg relative">
      {/* Top Sticky Imperial Bar */}
      <header className="sticky top-0 z-40 bg-[#07050F]/85 backdrop-blur-xl border-b border-violet-500/20">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand */}
          <button
            type="button"
            onClick={() => handleNavigate("home")}
            className="flex items-center gap-2.5 cursor-pointer text-start"
          >
            <EmpireCrownLogo className="w-9 h-9 shrink-0" />
            <div className="leading-tight">
              <span className="text-sm sm:text-base font-black gold-gradient-text block">
                {t.brandName}
              </span>
              <span className="text-[9px] font-mono-num tracking-[0.18em] text-violet-300/80 block">
                {t.brandSub}
              </span>
            </div>
          </button>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Live Bot Connection Badge */}
            <button
              type="button"
              onClick={() => {
                triggerFeedback("switch", soundEnabled);
                setAdminMode(true);
              }}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/12 border border-emerald-400/30 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20 transition-colors cursor-pointer"
            >
              <Bot className="w-3.5 h-3.5" />
              <span>{botUsername ? `@${botUsername}` : t.topBar.botOnline}</span>
            </button>

            {/* Language Toggle FA/EN */}
            <button
              type="button"
              onClick={handleToggleLang}
              className="px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-mono-num font-bold text-violet-100 inline-flex items-center gap-1 cursor-pointer"
              title={t.profile.languageLabel}
            >
              <Globe className="w-3.5 h-3.5 text-cyan-300" />
              <span>{lang === "fa" ? "EN" : "FA"}</span>
            </button>

            {/* Sound Toggle */}
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                soundEnabled
                  ? "bg-amber-400/15 border-amber-400/35 text-amber-300"
                  : "bg-white/[0.05] border-white/10 text-violet-300/70"
              }`}
              title={soundEnabled ? t.topBar.soundOn : t.topBar.soundOff}
              aria-label={soundEnabled ? t.topBar.soundOn : t.topBar.soundOff}
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </button>

            {/* Notifications Bell */}
            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              className="relative p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-violet-100 cursor-pointer"
              title={t.topBar.notifications}
              aria-label={t.topBar.notifications}
            >
              <Bell className="w-4 h-4" />
              {(dashboard?.unreadNotificationsCount ?? 0) > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center font-mono-num shadow">
                  {dashboard?.unreadNotificationsCount}
                </span>
              )}
            </button>

            {/* Admin Panel Shortcut */}
            <button
              type="button"
              onClick={() => {
                triggerFeedback("switch", soundEnabled);
                setAdminMode((v) => !v);
              }}
              className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-all ${
                adminMode
                  ? "bg-amber-400 text-black border-amber-300"
                  : "bg-violet-500/20 hover:bg-violet-500/35 border-violet-400/35 text-violet-100"
              }`}
              title={t.nav.admin}
            >
              <Shield className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t.nav.admin}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Toast Feedback Banner */}
      {toast && (
        <div className="fixed top-20 inset-x-0 z-50 flex justify-center px-4 pointer-events-none">
          <div
            className={`pointer-events-auto max-w-md w-full rounded-2xl px-4 py-3 text-xs sm:text-sm font-bold shadow-2xl border backdrop-blur-xl flex items-center justify-between gap-2 ${
              toast.tone === "success"
                ? "bg-emerald-950/90 border-emerald-400/50 text-emerald-100"
                : toast.tone === "error"
                  ? "bg-rose-950/90 border-rose-400/50 text-rose-100"
                  : "bg-violet-950/90 border-violet-400/50 text-violet-100"
            }`}
          >
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* MAIN LAYOUT: Desktop Dual-Pane Command Center + Mobile-First Mini App */}
      <div className="max-w-6xl mx-auto px-3 sm:px-6 pt-4 pb-24 md:pb-8 flex gap-6">
        {/* Desktop Side Rail Navigation */}
        {!adminMode && (
          <aside className="hidden md:flex flex-col w-64 shrink-0 sticky top-20 h-fit space-y-4">
            <div className="empire-card rounded-3xl p-3 space-y-1.5">
              {navItems.map(({ key, label, icon: Icon }) => {
                const active = activeTab === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleNavigate(key)}
                    className={`w-full px-4 py-3 rounded-2xl text-sm font-bold flex items-center gap-3 transition-all cursor-pointer ${
                      active
                        ? "bg-gradient-to-r from-violet-600/90 to-amber-500/85 text-white shadow-[0_8px_24px_-8px_rgba(168,85,247,0.85)]"
                        : "text-violet-200/80 hover:bg-white/[0.06] hover:text-white"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{label}</span>
                  </button>
                );
              })}

              <div className="pt-2 mt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setAdminMode(true)}
                  className="w-full px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2.5 text-amber-200 hover:bg-amber-400/15 transition-colors cursor-pointer"
                >
                  <Shield className="w-4 h-4 text-amber-300" />
                  <span>{t.nav.admin}</span>
                </button>
              </div>
            </div>

            {/* Live User Quick Summary Widget on Desktop */}
            {dashboard && (
              <div className="empire-card-gold rounded-3xl p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-violet-200/80">{t.home.pointsBalance}</span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 font-mono-num font-bold">
                    Lv.{dashboard.user.miningLevel}
                  </span>
                </div>
                <div className="text-2xl font-black gold-gradient-text font-mono-num">
                  {formatNum(dashboard.user.points, lang)}{" "}
                  <span className="text-xs font-bold">{t.home.pts}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono-num">
                  <div className="rounded-xl bg-black/40 p-2">
                    <span className="text-violet-300/75 block">{t.mining.energyLabel}</span>
                    <span className="text-cyan-300 font-bold">
                      {formatNum(dashboard.user.energy, lang)}/{formatNum(dashboard.user.maxEnergy, lang)}
                    </span>
                  </div>
                  <div className="rounded-xl bg-black/40 p-2">
                    <span className="text-violet-300/75 block">{t.home.userRank}</span>
                    <span className="text-amber-300 font-bold">
                      #{formatNum(dashboard.user.rank, lang)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </aside>
        )}

        {/* Active Main View */}
        <main className={`flex-1 min-w-0 ${adminMode ? "max-w-6xl mx-auto w-full" : "max-w-3xl mx-auto w-full"}`}>
          {loading || !dashboard ? (
            <div className="py-20 flex flex-col items-center justify-center gap-4">
              <div className="w-16 h-16 rounded-full border-2 border-violet-500/30 border-t-amber-400 animate-spin" />
              <p className="text-sm font-bold text-violet-200/80">
                {t.common.loading}
              </p>
            </div>
          ) : adminMode ? (
            <AdminPanel
              lang={lang}
              isAdminUnlocked={isAdminUnlocked}
              onUnlocked={() => setIsAdminUnlocked(true)}
              onLogoutAdmin={handleLogoutAdmin}
              onBack={() => setAdminMode(false)}
              onNotify={(msg, tone) => showToast(msg, tone)}
              onRefreshApp={fetchCoreData}
            />
          ) : activeTab === "home" ? (
            <HomeView
              data={dashboard}
              lang={lang}
              botConnected={botConnected}
              botUsername={botUsername}
              onNavigate={handleNavigate}
              onClaimDaily={handleClaimDaily}
              onParticipateAirdrop={handleParticipateAirdrop}
              busyKey={busyKey}
            />
          ) : activeTab === "airdrops" ? (
            <AirdropsView
              airdrops={airdrops}
              lang={lang}
              onParticipate={handleParticipateAirdrop}
              busyKey={busyKey}
            />
          ) : activeTab === "mining" ? (
            <MiningView
              user={dashboard.user}
              upgrades={miningUpgrades}
              dailyRewards={dailyRewards}
              history={miningHistory}
              lang={lang}
              onAction={handleMiningAction}
              busyKey={busyKey}
            />
          ) : activeTab === "missions" ? (
            <MissionsReferralView
              user={dashboard.user}
              missions={dashboard.missions}
              referrals={referrals}
              lang={lang}
              initialSubTab={missionsSubTab}
              onMissionAction={handleMissionAction}
              onApplyReferralCode={handleApplyReferralCode}
              busyKey={busyKey}
            />
          ) : (
            <ProfileView
              user={dashboard.user}
              lang={lang}
              isAdminUnlocked={isAdminUnlocked}
              summary={
                profileData?.summary ?? {
                  totalUsers: dashboard.stats.totalUsersCount,
                  joinedAirdropsCount: dashboard.stats.joinedAirdropsCount,
                  completedMissionsCount: dashboard.stats.completedMissionsCount,
                }
              }
              breakdown={profileData?.breakdown ?? []}
              history={profileData?.history ?? dashboard.recentHistory}
              unreadNotificationsCount={dashboard.unreadNotificationsCount}
              onToggleLang={handleToggleLang}
              onOpenNotifications={() => setNotifOpen(true)}
              onOpenAdmin={() => setAdminMode(true)}
            />
          )}
        </main>
      </div>

      {/* MOBILE-FIRST BOTTOM NAVIGATION DOCK */}
      {!adminMode && (
        <nav
          aria-label="Primary Navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#090714]/92 backdrop-blur-2xl border-t border-violet-500/25 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
        >
          <div className="max-w-md mx-auto grid grid-cols-5 gap-1">
            {navItems.map(({ key, label, icon: Icon }) => {
              const active = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleNavigate(key)}
                  className={`relative py-1.5 px-1 rounded-2xl flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                    active
                      ? "text-amber-300 bg-violet-500/20 border border-amber-400/35 shadow-[0_0_20px_-4px_rgba(245,196,81,0.45)]"
                      : "text-violet-300/75 hover:text-white border border-transparent"
                  }`}
                >
                  <Icon className={`w-5 h-5 ${active ? "scale-110" : ""} transition-transform`} />
                  <span className="text-[10px] font-bold truncate max-w-full">
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Notifications Drawer */}
      <NotificationsDrawer
        open={notifOpen}
        notifications={dashboard?.notifications ?? []}
        lang={lang}
        onClose={() => setNotifOpen(false)}
        onMarkAllRead={handleMarkAllNotificationsRead}
      />
    </div>
  );
}
