"use client";

import React, { useMemo } from "react";

interface Particle {
  left: number;
  size: number;
  delay: number;
  duration: number;
  color: string;
  drift: number;
  glow: number;
}

const COLORS = [
  "#ef4444",
  "#dc2626",
  "#f87171",
  "#b91c1c",
  "#3b82f6",
  "#22c55e",
  "#ffffff",
];

/**
 * Ambient floating embers & energy particles — slow drifting red/blue/green
 * motes that give the dark cinematic environment its depth and life.
 */
export function EmberParticles({ count = 42 }: { count?: number }) {
  const particles = useMemo<Particle[]>(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: (i * 23.7 + 7) % 100,
        size: 1.5 + ((i * 7) % 4),
        delay: -((i * 1.13) % 16),
        duration: 12 + ((i * 2.1) % 12),
        color: COLORS[i % COLORS.length],
        drift: ((i * 13) % 50) - 25,
        glow: 2 + ((i * 3) % 4),
      })),
    [count]
  );

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {particles.map((p, i) => (
        <span
          key={i}
          className="ember-particle absolute rounded-full"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.size,
            backgroundColor: p.color,
            boxShadow: `0 0 ${p.size * p.glow}px ${p.color}`,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            ["--drift" as string]: `${p.drift}px`,
          }}
        />
      ))}
    </div>
  );
}
