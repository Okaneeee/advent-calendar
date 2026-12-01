"use client";

import React from "react";

const FLAKES = Array.from({ length: 26 }, (_, i) => ({
  id: i,
  left: `${(i * 4.1 + (i % 3) * 2.3) % 97}%`,
  size: 11 + (i % 5) * 3,
  duration: `${11 + (i % 7) * 2.4}s`,
  delay: `${-((i * 1.9) % 15)}s`,
  opacity: 0.18 + (i % 4) * 0.08,
  variant: i % 3,
  reverse: i % 2 === 1,
}));

function SnowflakeShape({ variant, size }: { variant: number; size: number }) {
  if (variant === 0) {
    // Classic 6-branch crystal
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
        <path d="M12 2v20M3.34 7l17.32 10M20.66 7L3.34 17" />
        <path d="M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5" />
        <path d="M4.2 10l3.2-.8-.8-3.2M19.8 14l-3.2.8.8 3.2" />
        <path d="M19.8 10l-3.2-.8.8-3.2M4.2 14l3.2.8-.8 3.2" />
      </svg>
    );
  }
  if (variant === 1) {
    // Geometric star crystal with center hexagon
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2v20M3.34 7l17.32 10M20.66 7L3.34 17" />
        <polygon points="12,8 15.5,10 15.5,14 12,16 8.5,14 8.5,10" />
      </svg>
    );
  }
  // Delicate 6-point diamond-tip crystal
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" />
      <circle cx="12" cy="3" r="1" fill="currentColor" />
      <circle cx="12" cy="21" r="1" fill="currentColor" />
      <circle cx="4.2" cy="7.5" r="1" fill="currentColor" />
      <circle cx="19.8" cy="16.5" r="1" fill="currentColor" />
      <circle cx="19.8" cy="7.5" r="1" fill="currentColor" />
      <circle cx="4.2" cy="16.5" r="1" fill="currentColor" />
    </svg>
  );
}

export function Snowfall() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[1] overflow-hidden">
      {FLAKES.map((f) => (
        <span
          key={f.id}
          className={`snowflake text-sky-100 ${f.reverse ? "snowflake-reverse" : ""}`}
          style={{
            left: f.left,
            animationDuration: f.duration,
            animationDelay: f.delay,
            opacity: f.opacity,
          }}
        >
          <SnowflakeShape variant={f.variant} size={f.size} />
        </span>
      ))}
    </div>
  );
}
