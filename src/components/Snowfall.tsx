"use client";

import React from "react";

const FLAKES = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  left: `${(i * 4.3 + (i % 3) * 2.1) % 98}%`,
  size: `${4 + (i % 4) * 2}px`,
  duration: `${10 + (i % 7) * 2.5}s`,
  delay: `${-((i * 1.7) % 14)}s`,
  opacity: 0.25 + (i % 4) * 0.12,
}));

export function Snowfall() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[1] overflow-hidden">
      {FLAKES.map((f) => (
        <span
          key={f.id}
          className="snowflake"
          style={{
            left: f.left,
            width: f.size,
            height: f.size,
            animationDuration: f.duration,
            animationDelay: f.delay,
            opacity: f.opacity,
          }}
        />
      ))}
    </div>
  );
}
