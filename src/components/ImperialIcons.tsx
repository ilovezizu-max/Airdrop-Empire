"use client";

import React from "react";

export function EmpireCrownLogo({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <defs>
        <linearGradient id="empireGold" x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF0B3" />
          <stop offset="48%" stopColor="#F5C451" />
          <stop offset="100%" stopColor="#B87A14" />
        </linearGradient>
        <linearGradient id="empireViolet" x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#5B21B6" />
        </linearGradient>
      </defs>
      <polygon
        points="24,2 43,13 43,35 24,46 5,35 5,13"
        fill="#0D091A"
        stroke="url(#empireGold)"
        strokeWidth="2"
      />
      <polygon
        points="24,6 39,15 39,33 24,42 9,33 9,15"
        fill="url(#empireViolet)"
        fillOpacity="0.22"
        stroke="#A855F7"
        strokeOpacity="0.45"
        strokeWidth="1"
      />
      <path
        d="M13 30L16 18L21.5 23L24 14L26.5 23L32 18L35 30H13Z"
        fill="url(#empireGold)"
        stroke="#FFF4CC"
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
      <rect x="14" y="32.5" width="20" height="2.6" rx="1.3" fill="url(#empireGold)" />
      <circle cx="24" cy="11.5" r="2.1" fill="#22D3EE" />
    </svg>
  );
}

export function AirdropParachuteIcon({
  category,
  className = "w-4 h-4",
}: {
  category: string;
  className?: string;
}) {
  switch (category) {
    case "telegram_mining":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className}>
          <path
            d="M21 4L3 11.2L10.2 13.8L17.5 7.5L12.3 15.2L17.8 19.5L21 4Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "testnet":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className}>
          <path
            d="M9 3H15M10 3V8.5L5.2 17.5C4.5 18.8 5.4 20.5 6.9 20.5H17.1C18.6 20.5 19.5 18.8 18.8 17.5L14 8.5V3"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M7.5 15H16.5" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case "claimable":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className}>
          <path
            d="M12 3L14.8 8.6L21 9.5L16.5 13.8L17.6 20L12 17L6.4 20L7.5 13.8L3 9.5L9.2 8.6L12 3Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "confirmed":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className}>
          <path
            d="M12 3L19.5 6.2V11.8C19.5 16.5 16.3 20.2 12 21.5C7.7 20.2 4.5 16.5 4.5 11.8V6.2L12 3Z"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M8.8 12.2L11 14.4L15.4 9.8"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "potential":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className}>
          <path
            d="M13 2L4 14H11L10 22L20 10H13L13 2Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "free":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className}>
          <rect x="3.5" y="8" width="17" height="4" rx="1.2" stroke="currentColor" strokeWidth="1.7" />
          <path d="M5 12V20H19V12M12 8V20" stroke="currentColor" strokeWidth="1.7" />
          <path
            d="M12 8C10 5 7 4.5 6.5 6.5C6 8 9.5 8 12 8ZM12 8C14 5 17 4.5 17.5 6.5C18 8 14.5 8 12 8Z"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className}>
          <polygon
            points="12,2.5 20.5,7.2 20.5,16.8 12,21.5 3.5,16.8 3.5,7.2"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
  }
}

export function ProjectCrest({
  symbol,
  color,
  accent,
  size = "md",
}: {
  symbol: string;
  color: string;
  accent: string;
  size?: "sm" | "md" | "lg";
}) {
  const dims =
    size === "sm"
      ? "w-10 h-10 text-xs"
      : size === "lg"
        ? "w-16 h-16 text-lg"
        : "w-13 h-13 text-sm";
  return (
    <div
      className={`${dims} relative shrink-0 rounded-2xl flex items-center justify-center font-extrabold tracking-wider text-white select-none overflow-hidden`}
      style={{
        background: `linear-gradient(135deg, ${color} 0%, #140E26 72%, ${accent}55 100%)`,
        boxShadow: `0 10px 24px -8px ${color}99, inset 0 1px 1px rgba(255,255,255,0.38)`,
        border: `1px solid ${accent}66`,
      }}
    >
      <div
        className="absolute inset-0 opacity-30"
        style={{
          background: `radial-gradient(circle at 28% 22%, ${accent}, transparent 62%)`,
        }}
      />
      <svg
        viewBox="0 0 40 40"
        className="absolute inset-0 w-full h-full opacity-25"
        fill="none"
      >
        <polygon points="20,3 36,12 36,28 20,37 4,28 4,12" stroke={accent} strokeWidth="1.2" />
      </svg>
      <span className="relative z-10 drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]">
        {symbol}
      </span>
    </div>
  );
}
