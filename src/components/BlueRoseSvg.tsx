import React from "react";

export function BlueRoseSvg({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="roseOuter" cx="45%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#60a5fa" />
          <stop offset="60%" stopColor="#1d4ed8" />
          <stop offset="100%" stopColor="#0f172a" />
        </radialGradient>
        <radialGradient id="roseInner" cx="45%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#bae6fd" />
          <stop offset="65%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#1e3a8a" />
        </radialGradient>
      </defs>
      {/* Stem & leaves */}
      <path
        d="M32 39V59"
        stroke="#16a34a"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M32 48C39 45 45 47 47 51C41 53 35 52 32 48Z"
        fill="#15803d"
      />
      <path
        d="M32 51C25 48 19 50 17 54C23 56 29 55 32 51Z"
        fill="#15803d"
      />
      {/* Outer petals */}
      <path
        d="M16 24C13 13 28 8 32 17C36 8 51 13 48 24C53 35 41 44 32 39C23 44 11 35 16 24Z"
        fill="url(#roseOuter)"
        stroke="#93c5fd"
        strokeWidth="1"
        strokeOpacity="0.45"
      />
      {/* Middle petals */}
      <path
        d="M21 25C19 17 29 14 32 21C35 14 45 17 43 25C46 32 38 38 32 34C26 38 18 32 21 25Z"
        fill="url(#roseInner)"
      />
      {/* Center bud */}
      <circle cx="32" cy="26" r="4.5" fill="#e0f2fe" opacity="0.9" />
      {/* Gold Christmas sparkle */}
      <path
        d="M52 10L53.5 13.5L57 15L53.5 16.5L52 20L50.5 16.5L47 15L50.5 13.5L52 10Z"
        fill="#f5c451"
      />
    </svg>
  );
}
