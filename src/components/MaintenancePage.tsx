"use client";

import React from "react";
import { ExternalLink, Wrench } from "lucide-react";
import type { Lang, MaintenanceInfo } from "@/types/empire";
import { EmpireCrownLogo } from "./ImperialIcons";

interface MaintenancePageProps {
  maintenance: MaintenanceInfo;
  lang: Lang;
}

export function MaintenancePage({ maintenance, lang }: MaintenancePageProps) {
  return (
    <div className="min-h-dvh flex items-center justify-center px-4 py-10 relative">
      {/* Red light beams */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/4 w-40 h-96 bg-red-600/15 blur-3xl rotate-12" />
        <div className="absolute -top-40 right-1/4 w-40 h-96 bg-red-600/10 blur-3xl -rotate-12" />
      </div>

      <div className="relative max-w-md w-full text-center space-y-6">
        <div className="flex justify-center">
          <div className="relative">
            <div className="absolute -inset-4 rounded-full bg-red-600/30 blur-2xl animate-pulse-aura" />
            <EmpireCrownLogo className="w-20 h-20 relative animate-float" />
          </div>
        </div>

        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-red-600/15 border border-red-500/40 text-[11px] font-bold text-red-300">
          <Wrench className="w-3.5 h-3.5" />
          <span>MAINTENANCE</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-black tracking-wide text-white">
          {maintenance.title}
        </h1>

        <p className="text-sm text-neutral-300 leading-relaxed whitespace-pre-line">
          {maintenance.text}
        </p>

        {maintenance.channelUrl && (
          <a
            href={maintenance.channelUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 btn-imperial-gold px-6 py-3.5 rounded-2xl text-sm font-bold"
          >
            <span>{maintenance.buttonText}</span>
            <ExternalLink className="w-4 h-4" />
          </a>
        )}

        <p className="text-[10px] text-neutral-600 font-mono-num tracking-widest">
          TED TOKEN • {lang === "fa" ? "به‌زودی برمی‌گردیم" : "BACK SOON"}
        </p>
      </div>
    </div>
  );
}
