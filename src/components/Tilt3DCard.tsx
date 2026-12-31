"use client";

import React, { useRef, useState } from "react";

interface Tilt3DCardProps {
  children: React.ReactNode;
  className?: string;
  gold?: boolean;
  intensity?: number;
  onClick?: () => void;
}

export function Tilt3DCard({
  children,
  className = "",
  gold = false,
  intensity = 7,
  onClick,
}: Tilt3DCardProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [style, setStyle] = useState<React.CSSProperties>({
    transform: "perspective(1000px) rotateX(0deg) rotateY(0deg) translateZ(0px)",
  });
  const [glare, setGlare] = useState({ x: 50, y: 50, opacity: 0 });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * intensity;
    const ry = (px - 0.5) * intensity;

    setStyle({
      transform: `perspective(1000px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateZ(4px)`,
      transition: "transform 80ms ease-out",
    });
    setGlare({ x: px * 100, y: py * 100, opacity: 1 });
  };

  const handleLeave = () => {
    setStyle({
      transform: "perspective(1000px) rotateX(0deg) rotateY(0deg) translateZ(0px)",
      transition: "transform 380ms cubic-bezier(0.22, 1, 0.36, 1)",
    });
    setGlare((prev) => ({ ...prev, opacity: 0 }));
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      onClick={onClick}
      style={{ ...style, transformStyle: "preserve-3d" }}
      className={`relative rounded-3xl overflow-hidden ${
        gold ? "empire-card-gold" : "empire-card"
      } ${className}`}
    >
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-300 z-10"
        style={{
          opacity: glare.opacity * 0.42,
          background: `radial-gradient(circle 220px at ${glare.x}% ${glare.y}%, rgba(255, 224, 130, 0.24), rgba(168, 85, 247, 0.14) 45%, transparent 72%)`,
        }}
      />
      <div className="relative z-20">{children}</div>
    </div>
  );
}
