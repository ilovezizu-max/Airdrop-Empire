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
        <linearGradient id="tedRed" x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FCA5A5" />
          <stop offset="48%" stopColor="#EF4444" />
          <stop offset="100%" stopColor="#991B1B" />
        </linearGradient>
        <linearGradient id="tedBlue" x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
      </defs>
      <polygon
        points="24,2 43,13 43,35 24,46 5,35 5,13"
        fill="#000000"
        stroke="url(#tedRed)"
        strokeWidth="2"
      />
      <polygon
        points="24,6 39,15 39,33 24,42 9,33 9,15"
        fill="url(#tedBlue)"
        fillOpacity="0.25"
        stroke="#3B82F6"
        strokeOpacity="0.5"
        strokeWidth="1"
      />
      <path
        d="M13 30L16 18L21.5 23L24 14L26.5 23L32 18L35 30H13Z"
        fill="url(#tedRed)"
        stroke="#FECACA"
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
      <rect x="14" y="32.5" width="20" height="2.6" rx="1.3" fill="url(#tedRed)" />
      <circle cx="24" cy="11.5" r="2.1" fill="#22C55E" />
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
    case "telegram_channel":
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
    case "telegram_group":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className}>
          <circle cx="9" cy="8" r="3.2" stroke="currentColor" strokeWidth="1.8" />
          <path d="M3.5 19C3.5 15.8 5.9 13.5 9 13.5C12.1 13.5 14.5 15.8 14.5 19" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="17" cy="9" r="2.4" stroke="currentColor" strokeWidth="1.6" />
          <path d="M15.5 13.8C18 14.2 20 16 20 18.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case "invite_friends":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className}>
          <circle cx="9" cy="8" r="3.2" stroke="currentColor" strokeWidth="1.8" />
          <path d="M3.5 19C3.5 15.8 5.9 13.5 9 13.5C12.1 13.5 14.5 15.8 14.5 19" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M18 8V14M15 11H21" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case "special":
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
        background: `linear-gradient(135deg, ${color} 0%, #000000 72%, ${accent}55 100%)`,
        boxShadow: `0 10px 24px -8px ${color}99, inset 0 1px 1px rgba(255,255,255,0.3)`,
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
      <span className="relative z-10 drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]">
        {symbol}
      </span>
    </div>
  );
}
