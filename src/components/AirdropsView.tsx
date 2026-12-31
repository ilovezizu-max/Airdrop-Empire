"use client";

import React, { useMemo, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  ExternalLink,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import type { AirdropItem, Lang } from "@/types/empire";
import { COPY, formatEndDate, formatNum } from "@/lib/i18n";
import { Tilt3DCard } from "./Tilt3DCard";
import { AirdropParachuteIcon, ProjectCrest } from "./ImperialIcons";

const CATEGORIES = [
  "all",
  "free",
  "telegram_mining",
  "testnet",
  "web3",
  "confirmed",
  "potential",
  "claimable",
] as const;

interface AirdropsViewProps {
  airdrops: AirdropItem[];
  lang: Lang;
  onParticipate: (airdropId: number) => Promise<void>;
  busyKey: string | null;
}

export function AirdropsView({
  airdrops,
  lang,
  onParticipate,
  busyKey,
}: AirdropsViewProps) {
  const t = COPY[lang];
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [detailItem, setDetailItem] = useState<AirdropItem | null>(null);

  const filtered = useMemo(() => {
    return airdrops.filter((a) => {
      const catMatch =
        selectedCategory === "all" ||
        a.category === selectedCategory ||
        (selectedCategory === "confirmed" && a.status === "confirmed") ||
        (selectedCategory === "claimable" && a.status === "claim_open");

      if (!catMatch) return false;
      if (!query.trim()) return true;
      const q = query.trim().toLowerCase();
      return (
        a.name.toLowerCase().includes(q) ||
        a.nameFa.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.descriptionFa.toLowerCase().includes(q)
      );
    });
  }, [airdrops, selectedCategory, query]);

  return (
    <div className="space-y-5 pb-6">
      {/* Header */}
      <div className="space-y-1">
        <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-amber-400" />
          <span>{t.airdrops.title}</span>
        </h1>
        <p className="text-xs text-violet-200/75">{t.airdrops.subtitle}</p>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search
          className={`w-4 h-4 text-violet-300/70 absolute top-1/2 -translate-y-1/2 ${
            lang === "fa" ? "right-4" : "left-4"
          }`}
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.airdrops.searchPlaceholder}
          className={`w-full rounded-2xl bg-[#130E24]/90 border border-violet-500/30 focus:border-amber-400/70 focus:outline-none py-3 text-sm text-white placeholder:text-violet-300/50 transition-colors ${
            lang === "fa" ? "pr-11 pl-4" : "pl-11 pr-4"
          }`}
        />
      </div>

      {/* All 7 Required Categories Filter Strip */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {CATEGORIES.map((cat) => {
          const active = selectedCategory === cat;
          const label =
            cat === "all"
              ? t.airdrops.all
              : t.airdrops.categories[cat as keyof typeof t.airdrops.categories];
          const countInCat =
            cat === "all"
              ? airdrops.length
              : airdrops.filter(
                  (a) =>
                    a.category === cat ||
                    (cat === "confirmed" && a.status === "confirmed") ||
                    (cat === "claimable" && a.status === "claim_open")
                ).length;

          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`shrink-0 px-3.5 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border ${
                active
                  ? "bg-gradient-to-r from-violet-600 to-amber-500/90 text-white border-amber-300/60 shadow-[0_6px_20px_-6px_rgba(168,85,247,0.8)]"
                  : "bg-[#141026]/85 text-violet-200/80 border-violet-500/20 hover:border-violet-400/50"
              }`}
            >
              {cat !== "all" && (
                <AirdropParachuteIcon category={cat} className="w-3.5 h-3.5" />
              )}
              <span>{label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono-num ${
                  active ? "bg-black/35 text-amber-200" : "bg-white/10 text-violet-200"
                }`}
              >
                {formatNum(countInCat, lang)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Airdrops Cards List */}
      {filtered.length === 0 ? (
        <div className="empire-card rounded-3xl p-10 text-center text-sm text-violet-200/70">
          {t.airdrops.noResults}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const end = formatEndDate(item.endAt, lang);
            const catLabel =
              t.airdrops.categories[item.category as keyof typeof t.airdrops.categories] ??
              item.category;
            const statusLabel =
              t.airdrops.statuses[item.status as keyof typeof t.airdrops.statuses] ??
              item.status;

            return (
              <Tilt3DCard
                key={item.id}
                gold={item.status === "claim_open"}
                className="p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  {/* Top row: Logo + Name + Status */}
                  <div className="flex items-start gap-3.5">
                    <ProjectCrest
                      symbol={item.logoSymbol}
                      color={item.logoColor}
                      accent={item.logoAccent}
                      size="md"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-base font-extrabold text-white leading-snug">
                          {lang === "fa" ? item.nameFa : item.name}
                        </h3>
                        <span
                          className={`shrink-0 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            item.status === "claim_open"
                              ? "bg-emerald-500/20 border-emerald-400/45 text-emerald-300"
                              : item.status === "confirmed"
                                ? "bg-amber-400/20 border-amber-400/45 text-amber-200"
                                : item.status === "potential"
                                  ? "bg-cyan-400/15 border-cyan-400/40 text-cyan-200"
                                  : "bg-violet-500/20 border-violet-400/40 text-violet-200"
                          }`}
                        >
                          {statusLabel}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 mt-1.5 flex-wrap text-[11px]">
                        <span className="px-2 py-0.5 rounded-lg bg-white/[0.06] text-violet-200 border border-white/[0.08]">
                          {catLabel}
                        </span>
                        <span className="inline-flex items-center gap-1 text-violet-300/80 font-mono-num">
                          <Users className="w-3 h-3" />
                          {formatNum(item.participantsCount, lang)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-amber-300/85">
                          <Calendar className="w-3 h-3" />
                          {end.text} ({formatNum(end.daysLeft, lang)} {t.common.daysLeft})
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Description */}
                  <p className="text-xs text-violet-100/80 leading-relaxed">
                    {lang === "fa" ? item.descriptionFa : item.description}
                  </p>

                  {/* Requirements Preview */}
                  <div className="rounded-2xl bg-black/35 border border-violet-500/20 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-violet-300/80 mb-1">
                      {t.airdrops.requirements}
                    </p>
                    <p className="text-xs text-violet-100/85 leading-relaxed line-clamp-2">
                      {lang === "fa" ? item.requirementsFa : item.requirements}
                    </p>
                  </div>

                  {/* Metrics Grid */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] px-3 py-2">
                      <span className="text-[10px] text-violet-300/75 block">
                        {t.airdrops.estReward}
                      </span>
                      <span className="text-xs sm:text-sm font-extrabold text-amber-300 font-mono-num">
                        {item.estimatedReward}
                      </span>
                    </div>
                    <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] px-3 py-2">
                      <span className="text-[10px] text-violet-300/75 block">
                        {t.airdrops.taskPoints}
                      </span>
                      <span className="text-xs sm:text-sm font-extrabold text-cyan-300 font-mono-num">
                        +{formatNum(item.rewardPoints, lang)} {t.home.pts}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-2 pt-2 border-t border-white/[0.07]">
                  <button
                    type="button"
                    disabled={item.userJoined || busyKey === `drop-${item.id}`}
                    onClick={() => onParticipate(item.id)}
                    className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                      item.userJoined
                        ? "bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 cursor-default"
                        : "btn-imperial-gold"
                    }`}
                  >
                    {item.userJoined ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{t.airdrops.joinedDone}</span>
                      </>
                    ) : (
                      <span>{t.airdrops.joinAndClaim}</span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setDetailItem(item)}
                    className="px-3 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs font-semibold text-violet-100 cursor-pointer transition-colors"
                  >
                    {t.airdrops.details}
                  </button>

                  <a
                    href={item.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2.5 rounded-xl bg-violet-500/20 hover:bg-violet-500/35 border border-violet-400/35 text-violet-100 transition-colors"
                    title={t.airdrops.officialLink}
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              </Tilt3DCard>
            );
          })}
        </div>
      )}

      {/* Project Details Modal */}
      {detailItem && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-3 sm:p-6"
          onClick={() => setDetailItem(null)}
        >
          <div
            className="empire-card-gold w-full max-w-lg rounded-3xl p-6 space-y-4 max-h-[88vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <ProjectCrest
                  symbol={detailItem.logoSymbol}
                  color={detailItem.logoColor}
                  accent={detailItem.logoAccent}
                  size="lg"
                />
                <div>
                  <h2 className="text-lg font-black text-white">
                    {lang === "fa" ? detailItem.nameFa : detailItem.name}
                  </h2>
                  <p className="text-xs text-amber-300 font-mono-num font-bold mt-0.5">
                    {detailItem.estimatedReward} • +{formatNum(detailItem.rewardPoints, lang)}{" "}
                    {t.home.pts}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-violet-100/90 leading-relaxed">
              {lang === "fa" ? detailItem.descriptionFa : detailItem.description}
            </p>

            <div className="rounded-2xl bg-black/45 border border-violet-400/25 p-4 space-y-1.5">
              <p className="text-xs font-bold text-amber-300">
                {t.airdrops.requirements}
              </p>
              <p className="text-xs text-violet-100/85 leading-relaxed">
                {lang === "fa" ? detailItem.requirementsFa : detailItem.requirements}
              </p>
            </div>

            <div className="flex items-center justify-between text-xs text-violet-200/80">
              <span>
                {t.airdrops.deadline}:{" "}
                <strong className="text-white">
                  {formatEndDate(detailItem.endAt, lang).text}
                </strong>
              </span>
              <span>
                {formatNum(detailItem.participantsCount, lang)} {t.airdrops.participants}
              </span>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                disabled={detailItem.userJoined || busyKey === `drop-${detailItem.id}`}
                onClick={async () => {
                  await onParticipate(detailItem.id);
                  setDetailItem(null);
                }}
                className={`flex-1 py-3 rounded-2xl text-xs sm:text-sm font-bold cursor-pointer ${
                  detailItem.userJoined
                    ? "bg-emerald-500/20 border border-emerald-400/40 text-emerald-300"
                    : "btn-imperial-gold"
                }`}
              >
                {detailItem.userJoined ? t.airdrops.joinedDone : t.airdrops.joinAndClaim}
              </button>
              <a
                href={detailItem.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-imperial-violet py-3 px-4 rounded-2xl text-xs sm:text-sm flex items-center gap-1.5"
              >
                <span>{t.airdrops.officialLink}</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
