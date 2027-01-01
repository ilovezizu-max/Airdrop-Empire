"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  CheckCircle2,
  Copy,
  ExternalLink,
  History,
  ShieldCheck,
  Unplug,
  Wallet as WalletIcon,
} from "lucide-react";
import {
  useTonAddress,
  useTonConnectUI,
  useTonWallet,
} from "@tonconnect/ui-react";
import type { EmpireUser, Lang, SwapRecord, WithdrawRecord } from "@/types/empire";
import { COPY, formatNum } from "@/lib/i18n";
import { Tilt3DCard } from "./Tilt3DCard";

interface WalletViewProps {
  user: EmpireUser;
  wallet: {
    address: string | null;
    verified: boolean;
    verifiedAt: string | null;
  };
  depositAddress: string;
  verifyAmountTon: number;
  swaps: SwapRecord[];
  withdrawals: WithdrawRecord[];
  lang: Lang;
  onConnect: (address: string) => Promise<void>;
  onVerify: () => Promise<void>;
  onSwap: (points: number) => Promise<void>;
  onWithdraw: (amount: number) => Promise<void>;
  busyKey: string | null;
}

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-amber-500/15 border-amber-400/40 text-amber-300",
  processing: "bg-blue-500/15 border-blue-400/40 text-blue-300",
  completed: "bg-green-500/15 border-green-400/40 text-green-300",
  rejected: "bg-red-500/15 border-red-400/40 text-red-300",
};

export function WalletView({
  user,
  wallet,
  depositAddress,
  verifyAmountTon,
  swaps,
  withdrawals,
  lang,
  onConnect,
  onVerify,
  onSwap,
  onWithdraw,
  busyKey,
}: WalletViewProps) {
  const t = COPY[lang];
  const [tonConnectUI] = useTonConnectUI();
  const tonAddress = useTonAddress();
  const tonWallet = useTonWallet();
  const [swapPoints, setSwapPoints] = useState("");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);

  // Auto-save the connected wallet address to the account
  useEffect(() => {
    if (tonAddress && tonAddress !== wallet.address && !wallet.verified) {
      onConnect(tonAddress);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tonAddress]);

  const swapTokens = Math.floor(Number(swapPoints || 0) / 100);
  const canSwap =
    wallet.verified && Number(swapPoints) >= 100 && Number(swapPoints) <= user.points;

  const copyText = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(field);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      // fallback
    }
  };

  const handlePay = async () => {
    setPaying(true);
    try {
      await tonConnectUI.sendTransaction({
        validUntil: Math.floor(Date.now() / 1000) + 300,
        messages: [
          {
            address: depositAddress,
            amount: "350000000", // 0.35 TON in nanotons
          },
        ],
      });
      // Transaction sent from wallet — now verify on-chain via server
      await onVerify();
    } catch {
      // User rejected or error — nothing verified
    } finally {
      setPaying(false);
    }
  };

  const handleDisconnect = async () => {
    await tonConnectUI.disconnect();
  };

  return (
    <div className="space-y-5 pb-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
          <WalletIcon className="w-5 h-5 text-blue-400" />
          <span>{t.wallet.title}</span>
        </h1>
        <p className="text-xs text-neutral-400 mt-0.5">{t.wallet.subtitle}</p>
      </div>

      {/* Balances */}
      <div className="grid grid-cols-2 gap-3">
        <Tilt3DCard className="p-4">
          <span className="text-[11px] text-neutral-400 block">{t.wallet.pointsBalance}</span>
          <span className="text-2xl font-black text-white font-mono-num block mt-1">
            {formatNum(user.points, lang)}
          </span>
          <span className="text-[10px] text-neutral-500">{t.wallet.pointsLabel}</span>
        </Tilt3DCard>
        <Tilt3DCard gold className="p-4">
          <span className="text-[11px] text-neutral-400 block">{t.wallet.tokensBalance}</span>
          <span className="text-2xl font-black gold-gradient-text font-mono-num block mt-1">
            {formatNum(user.tokens, lang)}
          </span>
          <span className="text-[10px] text-neutral-500">{t.wallet.tokensLabel}</span>
        </Tilt3DCard>
      </div>

      {/* Wallet connection & verification */}
      <Tilt3DCard className="p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-green-400" />
            <span>{t.wallet.connectTitle}</span>
          </h2>
          {wallet.verified ? (
            <span className="px-2.5 py-1 rounded-full bg-green-500/15 border border-green-400/40 text-[10px] font-bold text-green-300 inline-flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" />
              {t.wallet.verified}
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-full bg-red-500/15 border border-red-400/40 text-[10px] font-bold text-red-300">
              {t.wallet.notVerified}
            </span>
          )}
        </div>

        {/* Connected wallet info */}
        {(tonAddress || wallet.address) && (
          <div className="rounded-2xl bg-black/60 border border-white/10 p-3">
            <span className="text-[10px] text-neutral-500 block mb-1">{t.wallet.connectedAddress}</span>
            <div className="flex items-center gap-2">
              <span dir="ltr" className="flex-1 truncate text-xs font-mono-num text-blue-300">
                {tonAddress || wallet.address}
              </span>
              <button
                type="button"
                onClick={() => copyText(tonAddress || wallet.address || "", "addr")}
                className="p-1.5 rounded-lg bg-white/10 text-white cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              {!wallet.verified && tonWallet && (
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="p-1.5 rounded-lg bg-red-500/20 text-red-300 cursor-pointer"
                  title={lang === "fa" ? "قطع اتصال" : "Disconnect"}
                >
                  <Unplug className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {tonWallet && (
              <span className="text-[10px] text-green-400 mt-1 block">
                {lang === "fa" ? "کیف پول متصل است" : "Wallet connected"}
              </span>
            )}
          </div>
        )}

        {!wallet.verified && (
          <div className="space-y-3">
            {!tonAddress ? (
              <button
                type="button"
                onClick={() => tonConnectUI.openModal()}
                className="w-full btn-imperial-violet py-3.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <WalletIcon className="w-4 h-4" />
                {t.wallet.connectBtn}
              </button>
            ) : (
              <div className="rounded-2xl bg-black/60 border border-red-500/25 p-4 space-y-3">
                <p className="text-xs text-neutral-300 leading-relaxed">
                  {t.wallet.verifyDesc}{" "}
                  <strong className="text-red-300 font-mono-num">
                    {verifyAmountTon} TON
                  </strong>
                </p>

                <div>
                  <span className="text-[10px] text-neutral-500 block mb-1">{t.wallet.depositLabel}</span>
                  <div className="flex items-center gap-2">
                    <span dir="ltr" className="flex-1 truncate rounded-xl bg-black/80 border border-white/10 px-3 py-2 text-[11px] font-mono-num text-blue-300">
                      {depositAddress}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText(depositAddress, "dep")}
                      className="btn-imperial-gold px-3 py-2 rounded-xl text-xs flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      {copied === "dep" ? t.missions.copied : t.missions.copyLink}
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={paying || busyKey === "wallet-verify"}
                  onClick={handlePay}
                  className="w-full btn-imperial-gold py-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <ShieldCheck className="w-4 h-4" />
                  {paying ? t.common.loading : t.wallet.verifyBtn}
                </button>
              </div>
            )}
          </div>
        )}
      </Tilt3DCard>

      {/* Swap */}
      <Tilt3DCard className="p-5 space-y-3">
        <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
          <ArrowLeftRight className="w-4 h-4 text-green-400" />
          <span>{t.wallet.swapTitle}</span>
        </h2>
        {!wallet.verified ? (
          <p className="text-xs text-neutral-500 bg-black/50 rounded-2xl p-4 border border-white/[0.06]">
            {t.wallet.swapLocked}
          </p>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[10px] text-neutral-500 block mb-1">{t.wallet.pointsLabel}</label>
                <input
                  type="number"
                  min={100}
                  value={swapPoints}
                  onChange={(e) => setSwapPoints(e.target.value)}
                  placeholder="1000"
                  className="w-full rounded-xl bg-black/70 border border-white/15 focus:border-green-500 focus:outline-none px-3 py-2.5 text-sm font-mono-num text-white"
                />
              </div>
              <div>
                <label className="text-[10px] text-neutral-500 block mb-1">{t.wallet.tokensLabel}</label>
                <div className="rounded-xl bg-black/70 border border-green-500/30 px-3 py-2.5 text-sm font-mono-num text-green-400 font-bold">
                  {formatNum(swapTokens, lang)}
                </div>
              </div>
            </div>
            <p className="text-[11px] text-neutral-500">{t.wallet.swapRate}</p>
            <button
              type="button"
              disabled={!canSwap || busyKey === "wallet-swap"}
              onClick={() => onSwap(Number(swapPoints))}
              className="w-full btn-imperial-gold py-3 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-40"
            >
              {t.wallet.swapBtn}
            </button>
          </div>
        )}
      </Tilt3DCard>

      {/* Withdraw */}
      <Tilt3DCard className="p-5 space-y-3">
        <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
          <ArrowDownToLine className="w-4 h-4 text-blue-400" />
          <span>{t.wallet.withdrawTitle}</span>
        </h2>
        {!wallet.verified ? (
          <p className="text-xs text-neutral-500 bg-black/50 rounded-2xl p-4 border border-white/[0.06]">
            {t.wallet.withdrawLocked}
          </p>
        ) : (
          <div className="space-y-3">
            <div>
              <label className="text-[10px] text-neutral-500 block mb-1">{t.wallet.withdrawAmount}</label>
              <input
                type="number"
                min={1000}
                max={10000}
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                placeholder="1000 - 10000"
                className="w-full rounded-xl bg-black/70 border border-white/15 focus:border-blue-500 focus:outline-none px-3 py-2.5 text-sm font-mono-num text-white"
              />
              <p className="text-[10px] text-neutral-500 mt-1">{t.wallet.withdrawLimits}</p>
            </div>
            <button
              type="button"
              disabled={
                !withdrawAmount ||
                Number(withdrawAmount) < 1000 ||
                Number(withdrawAmount) > 10000 ||
                Number(withdrawAmount) > user.tokens ||
                busyKey === "wallet-withdraw"
              }
              onClick={() => onWithdraw(Number(withdrawAmount))}
              className="w-full btn-imperial-violet py-3 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-40"
            >
              {t.wallet.withdrawBtn}
            </button>
          </div>
        )}
      </Tilt3DCard>

      {/* History */}
      <Tilt3DCard className="p-5 space-y-4">
        <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
          <History className="w-4 h-4 text-red-400" />
          <span>{t.wallet.historyTitle}</span>
        </h2>

        {swaps.length > 0 && (
          <div className="space-y-2">
            <p className="text-[11px] font-bold text-green-400">{t.wallet.swapHistory}</p>
            {swaps.slice(0, 8).map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-white/[0.03] border border-white/[0.06]">
                <span className="text-xs text-neutral-300 font-mono-num">
                  {formatNum(s.pointsSpent, lang)} → {formatNum(s.tokensReceived, lang)} TED
                </span>
                <span className="text-[10px] text-neutral-500 font-mono-num">
                  {new Date(s.createdAt).toLocaleDateString(lang === "fa" ? "fa-IR" : "en-US")}
                </span>
              </div>
            ))}
          </div>
        )}

        {withdrawals.length > 0 && (
          <div className="space-y-2">
            <p className="text-[11px] font-bold text-blue-400">{t.wallet.withdrawHistory}</p>
            {withdrawals.slice(0, 8).map((w) => (
              <div key={w.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-white/[0.03] border border-white/[0.06]">
                <div className="min-w-0">
                  <span className="text-xs text-white font-mono-num font-bold">
                    {formatNum(w.amount, lang)} TED
                  </span>
                  <span dir="ltr" className="text-[10px] text-neutral-500 font-mono-num block truncate">
                    {w.walletAddress}
                  </span>
                </div>
                <span className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold border ${STATUS_STYLES[w.status] || STATUS_STYLES.pending}`}>
                  {w.status.toUpperCase()}
                </span>
              </div>
            ))}
          </div>
        )}

        {swaps.length === 0 && withdrawals.length === 0 && (
          <p className="text-xs text-neutral-500 text-center py-4">{t.mining.noHistory}</p>
        )}
      </Tilt3DCard>

      <div className="rounded-2xl bg-blue-600/10 border border-blue-500/25 p-4 flex items-start gap-3">
        <ExternalLink className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
        <p className="text-[11px] text-neutral-300 leading-relaxed">{t.wallet.tonHint}</p>
      </div>
    </div>
  );
}
