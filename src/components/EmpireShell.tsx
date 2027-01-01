"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bell,
  Gift,
  Globe,
  Home,
  Pickaxe,
  User,
  Volume2,
  VolumeX,
  Wallet as WalletIcon,
} from "lucide-react";
import type {
  DashboardPayload,
  HistoryItem,
  Lang,
  MissionItem,
  SwapRecord,
  TabKey,
  WalletPayload,
  WithdrawRecord,
} from "@/types/empire";
import { COPY, formatNum } from "@/lib/i18n";
import { triggerFeedback } from "@/lib/sound";
import { EmpireCrownLogo } from "./ImperialIcons";
import { AtmosphericBackground } from "./AtmosphericBackground";
import { EmberParticles } from "./EmberParticles";
import { HomeView } from "./HomeView";
import { MiningView } from "./MiningView";
import { WalletView } from "./WalletView";
import {
  MissionsReferralView,
  type ReferralsPayload,
} from "./MissionsReferralView";
import { ProfileView } from "./ProfileView";
import { NotificationsDrawer } from "./NotificationsDrawer";
import { MaintenancePage } from "./MaintenancePage";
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
  const [dailyRewards, setDailyRewards] = useState<number[]>([
    100, 300, 600, 1500, 3000, 4000, 10000,
  ]);
  const [miningHistory, setMiningHistory] = useState<HistoryItem[]>([]);
  const [referrals, setReferrals] = useState<ReferralsPayload | null>(null);
  const [walletData, setWalletData] = useState<WalletPayload | null>(null);
  const [profileData, setProfileData] = useState<{
    summary: { totalUsers: number; completedMissionsCount: number };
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
    const [dashRes, mineRes, refRes, profRes, walletRes] = await Promise.all([
      fetch("/api/dashboard", { cache: "no-store" }),
      fetch("/api/mining", { cache: "no-store" }),
      fetch("/api/referrals", { cache: "no-store" }),
      fetch("/api/profile", { cache: "no-store" }),
      fetch("/api/wallet", { cache: "no-store" }),
    ]);

    const [dashJson, mineJson, refJson, profJson, walletJson] = await Promise.all([
      dashRes.json() as Promise<DashboardPayload>,
      mineRes.json() as Promise<{
        ok: boolean;
        dailyRewards: number[];
        history: HistoryItem[];
      }>,
      refRes.json() as Promise<{ ok: boolean } & ReferralsPayload>,
      profRes.json() as Promise<{
        ok: boolean;
        isAdmin: boolean;
        summary: { totalUsers: number; completedMissionsCount: number };
        history: HistoryItem[];
      }>,
      walletRes.json() as Promise<WalletPayload>,
    ]);

    if (dashJson.ok) setDashboard(dashJson);
    if (mineJson.ok) {
      setDailyRewards(mineJson.dailyRewards);
      setMiningHistory(mineJson.history);
    }
    if (refJson.ok) setReferrals(refJson);
    if (walletJson.ok) setWalletData(walletJson);
    if (profJson.ok) {
      setProfileData({
        summary: profJson.summary,
        history: profJson.history,
      });
      setIsAdminUnlocked(Boolean(profJson.isAdmin));
      // Super Admin (owner by verified Telegram ID) goes straight to the panel
      if (profJson.isAdmin) {
        setAdminMode(true);
      }
    }
  }, []);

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
          tgWebApp.setHeaderColor?.("#000000");
          tgWebApp.setBackgroundColor?.("#000000");

          await fetch("/api/auth/telegram", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              initData: tgWebApp.initData,
              referralCode: refParam,
            }),
          });
        }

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
    action: string
  ): Promise<void> => {
    const key = `mine-${action}`;
    setBusyKey(key);
    try {
      const res = await fetch("/api/mining", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        messageFa?: string;
        messageEn?: string;
        error?: string;
        history?: HistoryItem[];
        user?: DashboardPayload["user"];
      };
      if (res.ok && json.ok) {
        triggerFeedback("claim", soundEnabled);
        if (json.history) setMiningHistory(json.history);
        // Instantly reflect the new mining state (button dims immediately)
        if (json.user) {
          setDashboard((prev) =>
            prev ? { ...prev, user: json.user! } : prev
          );
        }
        if (json.messageFa || json.messageEn) {
          showToast(lang === "fa" ? json.messageFa! : json.messageEn!, "success");
        }
        await fetchCoreData();
      } else {
        triggerFeedback("error", soundEnabled);
        showToast(json.error || "Mining action failed", "error");
        await fetchCoreData();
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

  const handleWalletConnect = async (address: string) => {
    setBusyKey("wallet-connect");
    try {
      const res = await fetch("/api/wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "connect", address }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        messageFa?: string;
        messageEn?: string;
        error?: string;
      };
      if (res.ok && json.ok) {
        triggerFeedback("success", soundEnabled);
        showToast(lang === "fa" ? json.messageFa! : json.messageEn!, "success");
        await fetchCoreData();
      } else {
        triggerFeedback("error", soundEnabled);
        showToast(json.error || "Failed to connect wallet", "error");
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleWalletVerify = async () => {
    setBusyKey("wallet-verify");
    try {
      const res = await fetch("/api/wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify" }),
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
        showToast(json.error || "Verification failed", "error");
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleSwap = async (points: number) => {
    setBusyKey("wallet-swap");
    try {
      const res = await fetch("/api/wallet/swap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ points }),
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
        showToast(json.error || "Swap failed", "error");
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleWithdraw = async (amount: number) => {
    setBusyKey("wallet-withdraw");
    try {
      const res = await fetch("/api/wallet/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount }),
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
        showToast(json.error || "Withdraw failed", "error");
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleLogoutAdmin = async () => {
    await fetch("/api/auth/admin", { method: "DELETE" });
    setIsAdminUnlocked(false);
    showToast(lang === "fa" ? "پنل مدیریت قفل شد" : "Admin panel locked", "info");
  };

  const t = COPY[lang];

  const navItems: { key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: "home", label: t.nav.home, icon: Home },
    { key: "mining", label: t.nav.mining, icon: Pickaxe },
    { key: "missions", label: t.nav.missions, icon: Gift },
    { key: "wallet", label: t.nav.wallet, icon: WalletIcon },
    { key: "profile", label: t.nav.profile, icon: User },
  ];

  return (
    <div className="min-h-dvh empire-grid-bg relative">
      <AtmosphericBackground />
      <EmberParticles />
      <header className="sticky top-0 z-40 bg-black/85 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-3">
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
              <span className="text-[9px] font-mono-num tracking-[0.18em] text-red-400/80 block">
                {t.brandSub}
              </span>
            </div>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleToggleLang}
              className="px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-mono-num font-bold text-white inline-flex items-center gap-1 cursor-pointer"
              title={t.profile.languageLabel}
            >
              <Globe className="w-3.5 h-3.5 text-blue-400" />
              <span>{lang === "fa" ? "EN" : "FA"}</span>
            </button>

            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                soundEnabled
                  ? "bg-red-500/15 border-red-400/35 text-red-300"
                  : "bg-white/[0.05] border-white/10 text-neutral-400"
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

            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              className="relative p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-white cursor-pointer"
              title={t.topBar.notifications}
              aria-label={t.topBar.notifications}
            >
              <Bell className="w-4 h-4" />
              {(dashboard?.unreadNotificationsCount ?? 0) > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center font-mono-num shadow">
                  {dashboard?.unreadNotificationsCount}
                </span>
              )}
            </button>

          </div>
        </div>
      </header>

      {toast && (
        <div className="fixed top-20 inset-x-0 z-50 flex justify-center px-4 pointer-events-none">
          <div
            className={`pointer-events-auto max-w-md w-full rounded-2xl px-4 py-3 text-xs sm:text-sm font-bold shadow-2xl border backdrop-blur-xl flex items-center justify-between gap-2 ${
              toast.tone === "success"
                ? "bg-green-950/90 border-green-400/50 text-green-100"
                : toast.tone === "error"
                  ? "bg-red-950/90 border-red-400/50 text-red-100"
                  : "bg-neutral-900/90 border-white/20 text-white"
            }`}
          >
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      <div className="max-w-6xl mx-auto px-3 sm:px-6 pt-4 pb-24 md:pb-8 flex gap-6">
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
                        ? "bg-gradient-to-r from-red-700 to-red-600 text-white shadow-[0_8px_24px_-8px_rgba(220,38,38,0.85)]"
                        : "text-neutral-300 hover:bg-white/[0.06] hover:text-white"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {dashboard && (
              <div className="empire-card-gold rounded-3xl p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-neutral-400">{t.home.pointsBalance}</span>
                  <span className="px-2 py-0.5 rounded-full bg-red-600/25 text-red-300 font-mono-num font-bold">
                    Lv.{dashboard.user.miningLevel}
                  </span>
                </div>
                <div className="text-2xl font-black gold-gradient-text font-mono-num">
                  {formatNum(dashboard.user.points, lang)}{" "}
                  <span className="text-xs font-bold">{t.home.pts}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono-num">
                  <div className="rounded-xl bg-black/60 p-2 border border-white/10">
                    <span className="text-neutral-400 block">{t.home.hourlyIncome}</span>
                    <span className="text-green-400 font-bold">
                      {formatNum(dashboard.user.miningReward, lang)}/h
                    </span>
                  </div>
                  <div className="rounded-xl bg-black/60 p-2 border border-white/10">
                    <span className="text-neutral-400 block">{t.home.userRank}</span>
                    <span className="text-blue-400 font-bold">
                      #{formatNum(dashboard.user.rank, lang)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </aside>
        )}

        <main
          key={adminMode ? "admin" : activeTab}
          className={`flex-1 min-w-0 page-transition ${adminMode ? "max-w-6xl mx-auto w-full" : "max-w-3xl mx-auto w-full"}`}
        >
          {loading || !dashboard ? (
            <div className="py-20 flex flex-col items-center justify-center gap-4">
              <div className="w-16 h-16 rounded-full border-2 border-white/20 border-t-red-500 animate-spin" />
              <p className="text-sm font-bold text-neutral-400">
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
              onNavigate={handleNavigate}
              onClaimDaily={handleClaimDaily}
              busyKey={busyKey}
            />
          ) : activeTab === "mining" ? (
            <MiningView
              user={dashboard.user}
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
          ) : activeTab === "wallet" && walletData ? (
            <WalletView
              user={dashboard.user}
              wallet={walletData.wallet}
              depositAddress={walletData.depositAddress}
              verifyAmountTon={walletData.verifyAmountTon}
              swaps={walletData.swaps}
              withdrawals={walletData.withdrawals}
              lang={lang}
              onConnect={handleWalletConnect}
              onVerify={handleWalletVerify}
              onSwap={handleSwap}
              onWithdraw={handleWithdraw}
              busyKey={busyKey}
            />
          ) : (
            <ProfileView
              user={dashboard.user}
              lang={lang}
              summary={
                profileData?.summary ?? {
                  totalUsers: dashboard.stats.totalUsersCount,
                  completedMissionsCount: dashboard.stats.completedMissionsCount,
                }
              }
              history={profileData?.history ?? dashboard.recentHistory}
              unreadNotificationsCount={dashboard.unreadNotificationsCount}
              onToggleLang={handleToggleLang}
              onOpenNotifications={() => setNotifOpen(true)}
            />
          )}
        </main>
      </div>

      {!adminMode && (
        <nav
          aria-label="Primary Navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-black/92 backdrop-blur-2xl border-t border-white/10 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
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
                      ? "text-red-400 bg-red-600/15 border border-red-500/40 shadow-[0_0_20px_-4px_rgba(220,38,38,0.5)]"
                      : "text-neutral-400 hover:text-white border border-transparent"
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
