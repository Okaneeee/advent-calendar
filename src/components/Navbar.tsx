"use client";

import Link from "next/link";
import { LogOut, Shield, Sparkles } from "lucide-react";
import adoBlueRose from "@/assets/ado_blue_rose.png";

export interface NavbarUser {
  userId: string;
  discordId: string;
  username: string;
  globalName: string | null;
  avatar: string | null;
  isAdmin: boolean;
  totalScore?: number;
  completedCount?: number;
}

interface NavbarProps {
  user: NavbarUser | null;
  totalScore?: number;
  completedCount?: number;
}

function getAvatarSrc(discordId: string, avatar: string | null): string {
  if (!avatar) {
    const idx = Number(BigInt(discordId) >> BigInt(22)) % 6;
    return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
  }
  const ext = avatar.startsWith("a_") ? "gif" : "png";
  return `https://cdn.discordapp.com/avatars/${discordId}/${avatar}.${ext}?size=128`;
}

export function Navbar({ user, totalScore, completedCount }: NavbarProps) {
  const displayScore = totalScore ?? user?.totalScore ?? 0;
  const displayCompleted = completedCount ?? user?.completedCount ?? 0;

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  };

  return (
    <header className="sticky top-0 z-30 border-b border-blue-500/20 bg-[#050918]/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link href="/" className="group flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-blue-400/30 bg-blue-950/60 shadow-[0_0_20px_rgba(37,99,235,0.35)] transition-transform group-hover:scale-105">
            <img
              src={adoBlueRose.src}
              alt="Ado Blue Rose"
              className="h-8 w-8 object-contain"
              draggable={false}
            />
          </div>
          <div>
            <span className="block text-base font-extrabold tracking-tight text-white sm:text-lg">
              Calendrier de l&apos;Avent
            </span>
            <span className="block text-[11px] font-medium text-blue-300/80">
              Du 1er au 24 Décembre 2026
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          {user ? (
            <>
              <div className="hidden items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-200 sm:flex">
                <Sparkles className="h-3.5 w-3.5 text-[#f5c451]" />
                <span>{displayScore} pts</span>
                <span className="text-amber-300/60">•</span>
                <span>{displayCompleted}/24</span>
              </div>

              {user.isAdmin && (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-400/35 bg-blue-600/20 px-3 py-1.5 text-xs font-semibold text-blue-200 transition hover:bg-blue-600/35"
                >
                  <Shield className="h-3.5 w-3.5 text-[#f5c451]" />
                  <span>Admin</span>
                </Link>
              )}

              <div className="flex items-center gap-2 rounded-full border border-blue-500/25 bg-[#0b1430]/90 py-1 pl-1.5 pr-3">
                <img
                  src={getAvatarSrc(user.discordId, user.avatar)}
                  alt={user.username}
                  className="h-7 w-7 rounded-full border border-blue-400/40 object-cover"
                />
                <span className="max-w-[110px] truncate text-xs font-semibold text-slate-100">
                  {user.globalName || user.username}
                </span>
                <button
                  onClick={handleLogout}
                  title="Se déconnecter"
                  className="ml-1 rounded-full p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            </>
          ) : (
            <a
              href="/api/auth/login"
              className="inline-flex items-center gap-2 rounded-xl bg-[#5865F2] px-4 py-2 text-xs font-bold text-white shadow-[0_0_20px_rgba(88,101,242,0.45)] transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.03] hover:bg-[#4752C4] hover:shadow-[0_0_28px_rgba(88,101,242,0.7)] active:translate-y-0 sm:text-sm"
            >
              Connexion Discord
            </a>
          )}
        </div>
      </div>
    </header>
  );
}
