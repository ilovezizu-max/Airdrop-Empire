"use client";

import React from "react";

/**
 * Cinematic dark atmosphere for TED Token:
 * realistic watching eyes, electrical energy lines, red light beams,
 * mechanical HUD interfaces, distant silhouettes and energy barriers.
 */

function RealisticEye({
  className = "",
  irisColor = "#dc2626",
  pupilColor = "#000000",
}: {
  className?: string;
  irisColor?: string;
  pupilColor?: string;
}) {
  return (
    <svg viewBox="0 0 220 120" className={className} fill="none" aria-hidden="true">
      <defs>
        <radialGradient id={`eyeball-${irisColor}`} cx="50%" cy="45%" r="65%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor="#f5f5f5" />
          <stop offset="85%" stopColor="#d4d4d4" />
          <stop offset="100%" stopColor="#a3a3a3" />
        </radialGradient>
        <radialGradient id={`iris-${irisColor}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={pupilColor} />
          <stop offset="35%" stopColor={irisColor} />
          <stop offset="75%" stopColor={irisColor} />
          <stop offset="100%" stopColor="#7f1d1d" />
        </radialGradient>
      </defs>
      {/* Eye shape */}
      <path
        d="M8 60 C42 18, 82 10, 110 10 C138 10, 178 18, 212 60 C178 102, 138 110, 110 110 C82 110, 42 102, 8 60 Z"
        fill={`url(#eyeball-${irisColor})`}
        stroke="#525252"
        strokeWidth="1.5"
      />
      {/* Iris */}
      <g className="animate-eye-track">
        <circle cx="110" cy="60" r="30" fill={`url(#iris-${irisColor})`} />
        {/* Iris striations */}
        {Array.from({ length: 12 }).map((_, i) => {
          const angle = (i * 30 * Math.PI) / 180;
          const x1 = 110 + Math.cos(angle) * 14;
          const y1 = 60 + Math.sin(angle) * 14;
          const x2 = 110 + Math.cos(angle) * 28;
          const y2 = 60 + Math.sin(angle) * 28;
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="#000000"
              strokeWidth="1"
              opacity="0.35"
            />
          );
        })}
        {/* Pupil */}
        <circle cx="110" cy="60" r="13" fill={pupilColor} />
        {/* Reflections */}
        <circle cx="118" cy="50" r="4" fill="#ffffff" opacity="0.85" />
        <circle cx="103" cy="68" r="2" fill="#ffffff" opacity="0.4" />
      </g>
      {/* Eyelid crease */}
      <path
        d="M20 48 C50 16, 84 8, 110 8 C136 8, 170 16, 200 48"
        stroke="#404040"
        strokeWidth="1"
        opacity="0.6"
      />
      {/* Lower lid line */}
      <path
        d="M24 72 C54 102, 86 108, 110 108 C134 108, 166 102, 196 72"
        stroke="#404040"
        strokeWidth="1"
        opacity="0.5"
      />
    </svg>
  );
}

export function AtmosphericBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {/* Deep black base with red core glow */}
      <div className="absolute inset-0 bg-black" />
      <div className="absolute left-1/2 top-1/3 -translate-x-1/2 w-[700px] h-[700px] rounded-full bg-red-950/25 blur-[140px]" />
      <div className="absolute -left-40 top-0 w-[420px] h-[420px] rounded-full bg-red-900/15 blur-[120px]" />
      <div className="absolute -right-40 bottom-0 w-[420px] h-[420px] rounded-full bg-blue-950/15 blur-[120px]" />

      {/* Dramatic red light beams from above */}
      <div className="absolute -top-40 left-[10%] w-28 h-[520px] bg-gradient-to-b from-red-600/25 via-red-600/8 to-transparent blur-2xl rotate-[10deg] animate-beam-pulse" />
      <div className="absolute -top-40 left-[38%] w-16 h-[460px] bg-gradient-to-b from-red-500/18 to-transparent blur-xl rotate-[4deg]" />
      <div className="absolute -top-40 right-[16%] w-36 h-[540px] bg-gradient-to-b from-red-600/20 via-red-600/6 to-transparent blur-3xl -rotate-[12deg] animate-beam-pulse" />
      <div className="absolute -top-32 right-[42%] w-10 h-[400px] bg-gradient-to-b from-white/8 to-transparent blur-lg" />

      {/* Main watching eye — upper left */}
      <div className="absolute top-[13%] left-[3%] animate-eye-drift">
        <RealisticEye className="w-36 opacity-[0.16]" irisColor="#dc2626" />
      </div>

      {/* Secondary eye — lower right, fainter */}
      <div className="absolute top-[62%] right-[2%] animate-eye-drift-slow">
        <RealisticEye className="w-24 opacity-[0.10]" irisColor="#991b1b" />
      </div>

      {/* Electrical energy lines */}
      <svg viewBox="0 0 1200 800" className="absolute inset-0 w-full h-full opacity-30" preserveAspectRatio="none">
        <path
          d="M0 180 L220 180 L260 150 L420 150 L460 200 L700 200 L740 170 L980 170 L1020 210 L1200 210"
          stroke="#ef4444"
          strokeWidth="1"
          fill="none"
          className="animate-electric"
        />
        <path
          d="M0 620 L180 620 L220 590 L480 590 L520 640 L820 640 L860 610 L1200 610"
          stroke="#dc2626"
          strokeWidth="1"
          fill="none"
          className="animate-electric-slow"
        />
        <path
          d="M120 0 L120 240 L160 280 L160 520 L200 560 L200 800"
          stroke="#ef4444"
          strokeWidth="0.8"
          fill="none"
          opacity="0.6"
          className="animate-electric"
        />
        <path
          d="M1050 0 L1050 200 L1010 240 L1010 480 L970 520 L970 800"
          stroke="#f87171"
          strokeWidth="0.8"
          fill="none"
          opacity="0.5"
          className="animate-electric-slow"
        />
        {/* Energy nodes */}
        <circle cx="260" cy="150" r="3" fill="#ef4444" className="animate-node-pulse" />
        <circle cx="740" cy="170" r="3" fill="#ef4444" className="animate-node-pulse" />
        <circle cx="220" cy="590" r="3" fill="#dc2626" className="animate-node-pulse" />
        <circle cx="860" cy="610" r="3" fill="#dc2626" className="animate-node-pulse" />
      </svg>

      {/* Horizontal energy barriers */}
      <div className="absolute left-0 right-0 top-[34%] h-px bg-gradient-to-r from-transparent via-red-500/50 to-transparent" />
      <div className="absolute left-0 right-0 top-[34%] h-10 bg-gradient-to-b from-red-600/6 to-transparent" />
      <div className="absolute left-0 right-0 top-[72%] h-px bg-gradient-to-r from-transparent via-blue-500/30 to-transparent" />

      {/* Mechanical HUD interface — bottom left */}
      <svg viewBox="0 0 180 180" className="absolute bottom-[5%] left-[1%] w-36 opacity-[0.12] animate-orbit-slow" fill="none">
        <circle cx="90" cy="90" r="80" stroke="#ef4444" strokeWidth="1" strokeDasharray="6 8" />
        <circle cx="90" cy="90" r="60" stroke="#ef4444" strokeWidth="1" strokeDasharray="2 6" />
        <circle cx="90" cy="90" r="42" stroke="#f87171" strokeWidth="1.5" />
        <circle cx="90" cy="90" r="10" fill="#ef4444" className="animate-pulse-aura" />
        <path d="M90 10 L90 34 M90 146 L90 170 M10 90 L34 90 M146 90 L170 90" stroke="#ef4444" strokeWidth="1.5" />
        <path d="M30 30 L44 44 M136 136 L150 150 M150 30 L136 44 M44 136 L30 150" stroke="#ef4444" strokeWidth="1" />
      </svg>

      {/* Mechanical HUD interface — top right */}
      <svg viewBox="0 0 180 180" className="absolute top-[7%] right-[5%] w-28 opacity-[0.09] animate-orbit-slow-rev" fill="none">
        <circle cx="90" cy="90" r="80" stroke="#3b82f6" strokeWidth="1" strokeDasharray="6 8" />
        <circle cx="90" cy="90" r="56" stroke="#3b82f6" strokeWidth="1" strokeDasharray="2 6" />
        <circle cx="90" cy="90" r="12" fill="#3b82f6" className="animate-pulse-aura" />
      </svg>

      {/* Distant human silhouettes */}
      <svg viewBox="0 0 1200 200" className="absolute bottom-0 left-0 w-full opacity-[0.14]" preserveAspectRatio="none">
        <g fill="#000000" stroke="#1a1a1a" strokeWidth="1">
          {/* Figure 1 */}
          <circle cx="180" cy="70" r="14" />
          <path d="M180 84 L180 150 L168 200 L192 200 L180 150" />
          <path d="M180 95 L155 130 M180 95 L205 125" strokeWidth="6" />
          {/* Figure 2 */}
          <circle cx="320" cy="85" r="12" />
          <path d="M320 97 L320 155 L310 200 L330 200 L320 155" />
          <path d="M320 108 L298 140 M320 108 L342 138" strokeWidth="5" />
          {/* Figure 3 */}
          <circle cx="880" cy="75" r="13" />
          <path d="M880 88 L880 148 L869 200 L891 200 L880 148" />
          <path d="M880 99 L857 132 M880 99 L903 130" strokeWidth="6" />
          {/* Figure 4 */}
          <circle cx="1020" cy="88" r="11" />
          <path d="M1020 99 L1020 152 L1011 200 L1029 200 L1020 152" />
          <path d="M1020 110 L1000 140 M1020 110 L1040 138" strokeWidth="5" />
        </g>
      </svg>

      {/* Fog banks */}
      <div className="absolute inset-x-0 bottom-0 h-80 bg-gradient-to-t from-black via-black/70 to-transparent" />
      <div className="absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-red-950/25 to-transparent" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,rgba(0,0,0,0.55)_100%)]" />
    </div>
  );
}
