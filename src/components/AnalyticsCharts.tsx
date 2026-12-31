"use client";

import React, { useState } from "react";
import type { Lang } from "@/types/empire";
import { formatNum } from "@/lib/i18n";

const SERIES_PALETTE = [
  { hex: "#F5C451", patternId: "pat-gold", en: "Mining", fa: "استخراج" },
  { hex: "#A855F7", patternId: "pat-violet", en: "Missions", fa: "مأموریت‌ها" },
  { hex: "#22D3EE", patternId: "pat-cyan", en: "Airdrops", fa: "ایردراپ‌ها" },
  { hex: "#10B981", patternId: "pat-emerald", en: "Referrals", fa: "دعوت دوستان" },
  { hex: "#EC4899", patternId: "pat-magenta", en: "Daily Bonus", fa: "پاداش روزانه" },
  { hex: "#F59E0B", patternId: "pat-amber", en: "Welcome/Admin", fa: "خوش‌آمد / مدیریت" },
];

const CATEGORY_COLORS: Record<string, { color: string; en: string; fa: string }> = {
  free: { color: "#22D3EE", en: "Free", fa: "رایگان" },
  telegram_mining: { color: "#10B981", en: "TG Mining", fa: "استخراج تلگرام" },
  testnet: { color: "#8B5CF6", en: "Testnet", fa: "تست‌نت" },
  web3: { color: "#F5C451", en: "Web3", fa: "وب ۳" },
  confirmed: { color: "#3B82F6", en: "Confirmed", fa: "تأییدشده" },
  potential: { color: "#F59E0B", en: "Potential", fa: "احتمالی" },
  claimable: { color: "#EC4899", en: "Claimable", fa: "دارای Claim" },
};

export function ActivityAreaBarChart({
  data,
  lang,
  title,
}: {
  data: { label: string; pointsAwarded: number; eventsCount: number }[];
  lang: Lang;
  title: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const maxVal = Math.max(100, ...data.map((d) => d.pointsAwarded));
  const width = 460;
  const height = 190;
  const padX = 28;
  const padY = 24;
  const chartW = width - padX * 2;
  const chartH = height - padY * 2 - 16;

  const stepX = data.length > 1 ? chartW / (data.length - 1) : chartW;
  const points = data.map((d, i) => {
    const x = padX + i * stepX;
    const y = padY + chartH - (d.pointsAwarded / maxVal) * chartH;
    return { ...d, x, y };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padY + chartH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padY + chartH).toFixed(1)} Z`
      : "";

  const active = hoverIdx !== null ? points[hoverIdx] : points[points.length - 1];

  return (
    <div className="empire-card rounded-3xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 className="text-sm font-bold text-white">{title}</h3>
        {active && (
          <div className="flex items-center gap-3 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-200 font-mono-num">
              {active.label}: +{formatNum(active.pointsAwarded, lang)} {lang === "fa" ? "امتیاز" : "PTS"}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-cyan-400/15 border border-cyan-400/30 text-cyan-200 font-mono-num">
              {formatNum(active.eventsCount, lang)} {lang === "fa" ? "رویداد" : "events"}
            </span>
          </div>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-48 overflow-visible"
        role="img"
        aria-label={title}
      >
        <defs>
          <linearGradient id="empireAreaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F5C451" stopOpacity="0.48" />
            <stop offset="55%" stopColor="#8B5CF6" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#06050B" stopOpacity="0.02" />
          </linearGradient>
          <linearGradient id="empireLineStroke" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#22D3EE" />
            <stop offset="50%" stopColor="#A855F7" />
            <stop offset="100%" stopColor="#F5C451" />
          </linearGradient>
          <pattern id="barStripe" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="6" stroke="#A855F7" strokeOpacity="0.45" strokeWidth="2" />
          </pattern>
        </defs>

        {/* Horizontal Guide Lines */}
        {[0, 0.33, 0.66, 1].map((t) => {
          const y = padY + chartH * (1 - t);
          return (
            <g key={t}>
              <line
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke="rgba(168, 85, 247, 0.16)"
                strokeDasharray="3 4"
              />
              <text
                x={padX - 4}
                y={y + 3}
                textAnchor="end"
                fill="#8B80AD"
                fontSize="9"
                className="font-mono-num"
              >
                {formatNum(Math.round(maxVal * t), lang)}
              </text>
            </g>
          );
        })}

        {/* Patterned Bars */}
        {points.map((p, i) => {
          const barH = Math.max(4, (p.pointsAwarded / maxVal) * chartH);
          const isHov = hoverIdx === i;
          return (
            <g
              key={p.label}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              className="cursor-pointer"
            >
              <rect
                x={p.x - 14}
                y={padY + chartH - barH}
                width={28}
                height={barH}
                rx={6}
                fill={isHov ? "rgba(245, 196, 81, 0.25)" : "url(#barStripe)"}
                stroke={isHov ? "#F5C451" : "rgba(168, 85, 247, 0.35)"}
                strokeWidth={isHov ? 1.5 : 1}
              />
              <text
                x={p.x}
                y={height - 4}
                textAnchor="middle"
                fill={isHov ? "#FFE082" : "#9E93BF"}
                fontSize="10"
                className="font-mono-num"
              >
                {p.label}
              </text>
            </g>
          );
        })}

        {/* Multi-hue Area + Glowing Line */}
        {areaPath && <path d={areaPath} fill="url(#empireAreaFill)" />}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke="url(#empireLineStroke)"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Interactive Data Nodes with Direct Values */}
        {points.map((p, i) => {
          const isHov = hoverIdx === i;
          return (
            <g key={`pt-${p.label}`}>
              <circle
                cx={p.x}
                cy={p.y}
                r={isHov ? 6 : 4}
                fill={isHov ? "#FFE082" : "#22D3EE"}
                stroke="#06050B"
                strokeWidth="2"
              />
              {p.pointsAwarded > 0 && (
                <text
                  x={p.x}
                  y={p.y - 10}
                  textAnchor="middle"
                  fill="#F7F4FF"
                  fontSize="9.5"
                  fontWeight="700"
                  className="font-mono-num"
                >
                  +{formatNum(p.pointsAwarded, lang)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function BreakdownBarChart({
  items,
  lang,
  title,
}: {
  items: { type: string; points: number }[];
  lang: Lang;
  title: string;
}) {
  const total = Math.max(1, items.reduce((s, x) => s + x.points, 0));
  const labels: Record<string, { fa: string; en: string; color: string }> = {
    mining_claim: { fa: "استخراج راکتور", en: "Reactor Mining", color: "#F5C451" },
    daily_reward: { fa: "پاداش روزانه", en: "Daily Check-In", color: "#EC4899" },
    airdrop: { fa: "ایردراپ‌ها", en: "Airdrops", color: "#22D3EE" },
    mission: { fa: "مأموریت‌ها", en: "Missions", color: "#A855F7" },
    referral: { fa: "دعوت دوستان", en: "Referrals", color: "#10B981" },
    signup: { fa: "خوش‌آمدگویی", en: "Starter Bonus", color: "#F59E0B" },
  };

  return (
    <div className="empire-card rounded-3xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-white">{title}</h3>
        <span className="text-xs font-mono-num text-amber-300">
          {formatNum(total, lang)} {lang === "fa" ? "امتیاز" : "PTS"}
        </span>
      </div>

      {/* Stacked Patterned Progress Strip */}
      <div className="h-3.5 rounded-full overflow-hidden flex bg-black/50 border border-violet-500/20">
        {items.map((item, idx) => {
          const meta = labels[item.type] ?? {
            fa: item.type,
            en: item.type,
            color: SERIES_PALETTE[idx % SERIES_PALETTE.length].hex,
          };
          const pct = (item.points / total) * 100;
          if (pct <= 0) return null;
          return (
            <div
              key={item.type}
              style={{ width: `${pct}%`, backgroundColor: meta.color }}
              className="h-full transition-all duration-500 border-r border-black/40 last:border-r-0"
              title={`${lang === "fa" ? meta.fa : meta.en}: ${formatNum(item.points, lang)}`}
            />
          );
        })}
      </div>

      {/* Direct Labeled Legend Rows */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {items.map((item, idx) => {
          const meta = labels[item.type] ?? {
            fa: item.type,
            en: item.type,
            color: SERIES_PALETTE[idx % SERIES_PALETTE.length].hex,
          };
          const pct = Math.round((item.points / total) * 100);
          return (
            <div
              key={item.type}
              className="rounded-2xl bg-white/[0.03] border border-white/[0.07] px-3 py-2 flex flex-col gap-1"
            >
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: meta.color, boxShadow: `0 0 8px ${meta.color}` }}
                />
                <span className="text-[11px] text-violet-100/85 truncate">
                  {lang === "fa" ? meta.fa : meta.en}
                </span>
              </div>
              <div className="flex items-baseline justify-between font-mono-num">
                <span className="text-xs font-bold text-white">
                  +{formatNum(item.points, lang)}
                </span>
                <span className="text-[10px] text-violet-300/75">{pct}%</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function CategoryDonutChart({
  data,
  lang,
  title,
}: {
  data: { category: string; count: number }[];
  lang: Lang;
  title: string;
}) {
  const total = Math.max(1, data.reduce((s, d) => s + d.count, 0));
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let offsetAcc = 0;

  return (
    <div className="empire-card rounded-3xl p-5">
      <h3 className="text-sm font-bold text-white mb-4">{title}</h3>
      <div className="flex flex-col sm:flex-row items-center gap-6">
        <div className="relative w-36 h-36 shrink-0">
          <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="15"
            />
            {data.map((d) => {
              if (d.count <= 0) return null;
              const pct = d.count / total;
              const dash = pct * circumference;
              const color = CATEGORY_COLORS[d.category]?.color ?? "#8B5CF6";
              const seg = (
                <circle
                  key={d.category}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke={color}
                  strokeWidth="15"
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={-offsetAcc}
                  strokeLinecap="butt"
                />
              );
              offsetAcc += dash;
              return seg;
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-xl font-extrabold text-amber-300 font-mono-num">
              {formatNum(total, lang)}
            </span>
            <span className="text-[10px] text-violet-200/70">
              {lang === "fa" ? "کل پروژه‌ها" : "Projects"}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 flex-1 w-full">
          {data.map((d) => {
            const meta = CATEGORY_COLORS[d.category] ?? {
              color: "#8B5CF6",
              en: d.category,
              fa: d.category,
            };
            return (
              <div
                key={d.category}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.06]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: meta.color }}
                  />
                  <span className="text-xs text-violet-100 truncate">
                    {lang === "fa" ? meta.fa : meta.en}
                  </span>
                </div>
                <span className="text-xs font-bold font-mono-num text-white">
                  {formatNum(d.count, lang)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
