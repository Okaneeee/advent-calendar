"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Eye,
  Film,
  Gift,
  Image as ImageIcon,
  Lock,
  Music,
  Sparkles,
  XCircle,
} from "lucide-react";
import adoBlueRose from "@/assets/ado_blue_rose.png";
import { Navbar, NavbarUser } from "./Navbar";

interface DaySummary {
  day: number;
  type: "image" | "audio" | "video";
  answerMode: "autocomplete" | "free-text";
  title: string;
  availability: "LOCKED" | "ACTIVE" | "PRACTICE";
  canPlay: boolean;
  unlockAt: string;
  windowEndAt: string;
  progress: {
    currentStep: number;
    status: "IN_PROGRESS" | "WON" | "LOST";
    score: number;
    isPractice: boolean;
    isInvalidated?: boolean;
  } | null;
}

interface BonusSummary {
  day: number;
  title: string;
  unlocked: boolean;
  expired?: boolean;
  canPlay: boolean;
  unlockAt: string;
  claimStatus: "OPEN" | "PENDING_CHOICE" | "CLAIMED";
  solvedByUser: boolean;
  claimedByUser: boolean;
}

interface CalendarPayload {
  user: NavbarUser | null;
  isAdminPreview: boolean;
  adventYear: number;
  parisNow: string;
  totalScore: number;
  completedCount: number;
  days: DaySummary[];
  bonuses?: BonusSummary[];
}

function TypeIcon({ type }: { type: DaySummary["type"] }) {
  if (type === "image") return <ImageIcon className="h-4 w-4 text-sky-300" />;
  if (type === "audio") return <Music className="h-4 w-4 text-blue-300" />;
  return <Film className="h-4 w-4 text-indigo-300" />;
}

const GARLAND_COLORS = [
  { bg: "#f5c451", glow: "rgba(245,196,81,0.85)" },
  { bg: "#38bdf8", glow: "rgba(56,189,248,0.85)" },
  { bg: "#ef4444", glow: "rgba(239,68,68,0.85)" },
  { bg: "#22c55e", glow: "rgba(34,197,94,0.85)" },
];

function formatParisClock(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function AdventCalendar() {
  const [data, setData] = useState<CalendarPayload | null>(null);
  const [previewMode, setPreviewMode] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [liveTime, setLiveTime] = useState<string>(() => formatParisClock());

  useEffect(() => {
    if (sessionStorage.getItem("ado_admin_preview") === "1") {
      setPreviewMode(true);
    }
  }, []);

  const [expandedBonus, setExpandedBonus] = useState<Record<number, boolean>>({});
  const [unwrappingBonus, setUnwrappingBonus] = useState<Record<number, boolean>>({});

  useEffect(() => {
    if (!data?.bonuses) return;
    const ownerKey = data.user?.userId ?? "guest";
    const map: Record<number, boolean> = {};
    for (const b of data.bonuses) {
      if (
        localStorage.getItem(`ado_bonus_unwrapped_${ownerKey}_${b.day}`) ===
        "1"
      ) {
        map[b.day] = true;
      }
    }
    setExpandedBonus(map);
  }, [data?.user, data?.bonuses]);

  const handleUnwrapBonus = (day: number) => {
    if (unwrappingBonus[day]) return;
    const ownerKey = data?.user?.userId ?? "guest";
    setUnwrappingBonus((prev) => ({ ...prev, [day]: true }));
    setTimeout(() => {
      localStorage.setItem(
        `ado_bonus_unwrapped_${ownerKey}_${day}`,
        "1"
      );
      setExpandedBonus((prev) => ({ ...prev, [day]: true }));
      setUnwrappingBonus((prev) => ({ ...prev, [day]: false }));
    }, 720);
  };

  const togglePreviewMode = () => {
    setPreviewMode((prev) => {
      const next = !prev;
      sessionStorage.setItem("ado_admin_preview", next ? "1" : "0");
      return next;
    });
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const err = params.get("authError");
    if (err) {
      setAuthError(err);
    }
  }, []);

  useEffect(() => {
    setLiveTime(formatParisClock());
    const id = setInterval(() => {
      setLiveTime(formatParisClock());
    }, 10000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/calendar${previewMode ? "?preview=1" : ""}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((json: CalendarPayload) => {
        if (active) {
          setData(json);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [previewMode]);

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar
        user={data?.user ?? null}
        totalScore={data?.totalScore ?? 0}
        completedCount={data?.completedCount ?? 0}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {authError && (
          <div className="mb-6 rounded-2xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
            <strong>Erreur de connexion Discord ({authError})</strong> : vérifie que{" "}
            <code className="rounded bg-rose-900/60 px-1.5 py-0.5">
              https://advent.owokane.xyz/api/auth/callback
            </code>{" "}
            est bien ajouté dans le Discord Developer Portal (OAuth2 → Redirects) et consultez{" "}
            <code className="rounded bg-rose-900/60 px-1.5 py-0.5">pm2 logs ado-advent</code>.
          </div>
        )}
        {/* Hero Banner */}
        <section className="relative mb-8 overflow-hidden rounded-3xl border border-amber-400/25 bg-gradient-to-br from-[#0c183c] via-[#08112b] to-[#060b1d] shadow-2xl">
          {/* Festive twinkling Christmas garland */}
          <div
            aria-hidden="true"
            className="relative flex items-center justify-between px-4 pt-2"
          >
            <div className="pointer-events-none absolute inset-x-0 top-2 h-px bg-slate-500/35" />
            {Array.from({ length: 24 }, (_, idx) => {
              const color = GARLAND_COLORS[idx % GARLAND_COLORS.length];
              return (
                <span
                  key={idx}
                  className="garland-bulb relative z-10 h-2.5 w-2 rounded-full"
                  style={{
                    backgroundColor: color.bg,
                    boxShadow: `0 0 8px ${color.glow}`,
                    animationDelay: `${(idx % 4) * 0.55}s`,
                  }}
                />
              );
            })}
          </div>

          <div className="relative p-6 sm:p-10">
            <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
              <div className="max-w-2xl">
                <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-500/10 px-3.5 py-1 text-xs font-semibold text-amber-200">
                  <Sparkles className="h-3.5 w-3.5 text-[#f5c451]" />
                  <span>Édition Noël {data?.adventYear ?? 2026}</span>
                </div>
                <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                  Calendrier de l&apos;Avent{" "}
                  <span className="bg-gradient-to-r from-sky-300 via-blue-400 to-[#f5c451] bg-clip-text text-transparent">
                    Ado
                  </span>{" "}
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
                  Chaque jour à <strong className="text-white">00h00 (Paris)</strong>, une nouvelle case
                  s&apos;ouvre: image zoomée, extrait audio ou extrait vidéo. Trouve la réponse en un minimum
                  d&apos;essais pour marquer des points ! Les meilleurs auront un cadeau le 25 👀
                </p>

                {!data?.user && !loading && (
                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <a
                      href="/api/auth/login"
                      className="inline-flex items-center gap-2 rounded-xl bg-[#5865F2] px-5 py-2.5 text-sm font-bold text-white shadow-[0_0_24px_rgba(88,101,242,0.5)] transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.03] hover:bg-[#4752C4] hover:shadow-[0_0_32px_rgba(88,101,242,0.75)] active:translate-y-0"
                    >
                      Se connecter avec Discord pour jouer
                    </a>
                    <span className="text-xs text-slate-400">
                      Optionnel — connecte-toi pour sauvegarder ton score.
                    </span>
                  </div>
                )}
              </div>

              <div className="animate-float-slow hidden shrink-0 md:flex md:flex-col md:items-center">
                <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-2xl border border-amber-400/30 bg-[#071029]/80 p-2 shadow-xl">
                  <img
                    src={adoBlueRose.src}
                    alt="Ado Blue Rose"
                    className="h-full w-full object-contain"
                    draggable={false}
                  />
                </div>
                <span className="mt-2.5 rounded-full border border-blue-400/20 bg-[#060c1f]/80 px-3 py-0.5 text-[11px] font-medium text-blue-200/90">
                  {liveTime}
                </span>
              </div>
            </div>

            {/* Admin Preview Toggle */}
            {data?.user?.isAdmin && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/25 bg-[#071029]/80 px-4 py-3">
                <div className="flex items-center gap-2 text-xs text-blue-200 sm:text-sm">
                  <Eye className="h-4 w-4 text-[#f5c451]" />
                  <span>
                    <strong>Mode Preview Admin</strong> : teste toutes les cases (même futures) sans attendre décembre.
                  </span>
                </div>
                <button
                  onClick={togglePreviewMode}
                  className={`rounded-xl px-4 py-1.5 text-xs font-bold transition ${
                    previewMode
                      ? "bg-[#f5c451] text-slate-950 shadow-md"
                      : "border border-blue-400/40 bg-blue-900/50 text-blue-100 hover:bg-blue-800/60"
                  }`}
                >
                  {previewMode ? "Preview Activée" : "Activer Preview"}
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Legend */}
        <div className="mb-5 flex flex-wrap items-center gap-3 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-400/35 bg-blue-500/15 px-3 py-1">
            <span className="h-2 w-2 rounded-full bg-sky-400" /> Disponible
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1">
            <span className="h-2 w-2 rounded-full bg-emerald-400" /> Réussi
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/35 bg-rose-500/15 px-3 py-1">
            <span className="h-2 w-2 rounded-full bg-rose-400" /> Échoué
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-1">
            <span className="h-2 w-2 rounded-full bg-amber-400" /> Terminé
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-600/40 bg-slate-800/40 px-3 py-1">
            <span className="h-2 w-2 rounded-full bg-slate-500" /> Verrouillé
          </span>
        </div>

        {/* 24-Day Grid */}
        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {Array.from({ length: 24 }, (_, i) => (
              <div
                key={i}
                className="h-36 animate-pulse rounded-2xl border border-blue-500/15 bg-[#0b1430]/60"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {data?.days.map((d) => {
              const status = d.progress?.status;
              const isInvalidated = Boolean(d.progress?.isInvalidated);
              const isWon = !isInvalidated && status === "WON";
              const isLost = !isInvalidated && status === "LOST";
              const isPractice =
                d.availability === "PRACTICE" || Boolean(d.progress?.isPractice);
              const isLocked = !d.canPlay;

              let cardClasses =
                "border-slate-700/50 bg-[#080f24]/75 text-slate-400";
              if (isInvalidated) {
                cardClasses =
                  "border-rose-500/60 bg-gradient-to-br from-rose-950/65 to-[#0b1430] text-rose-100 hover:border-rose-400";
              } else if (isWon) {
                cardClasses =
                  "border-emerald-400/45 bg-gradient-to-br from-emerald-950/60 to-[#0b1430] text-white shadow-[0_0_20px_rgba(16,185,129,0.18)] hover:border-emerald-300";
              } else if (isLost) {
                cardClasses =
                  "border-rose-500/40 bg-gradient-to-br from-rose-950/45 to-[#0b1430] text-slate-200 hover:border-rose-400";
              } else if (!isLocked && d.availability === "ACTIVE") {
                cardClasses =
                  "border-blue-400/60 bg-gradient-to-br from-blue-900/55 via-[#0c1a42] to-[#081029] text-white shadow-[0_0_24px_rgba(37,99,235,0.3)] hover:border-[#f5c451] hover:-translate-y-0.5";
              } else if (!isLocked && isPractice) {
                cardClasses =
                  "border-amber-400/45 bg-gradient-to-br from-amber-950/35 to-[#0b1430] text-slate-100 hover:border-amber-300 hover:-translate-y-0.5";
              }

              const href = `/day/${d.day}`;

              const inner = (
                <div
                  className={`advent-door relative flex h-36 flex-col justify-between overflow-hidden rounded-2xl border p-3.5 transition-all duration-200 ${cardClasses}`}
                >
                  {/* Top row: Day number & Type/Status */}
                  <div className="flex items-start justify-between">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-black/20 text-xl font-extrabold tracking-tight">
                      {d.day}
                    </span>
                    <div className="flex items-center gap-1 rounded-lg bg-black/20 p-1.5">
                      {isLocked ? (
                        <Lock className="h-4 w-4 text-slate-500" />
                      ) : (
                        <TypeIcon type={d.type} />
                      )}
                    </div>
                  </div>

                  {/* Center / Bottom status */}
                  <div>
                    {isInvalidated ? (
                      <div className="flex items-center justify-between text-xs font-bold text-rose-300">
                        <span className="inline-flex items-center gap-1">
                          <XCircle className="h-4 w-4" /> Invalidée
                        </span>
                        <span>0 pt</span>
                      </div>
                    ) : isWon ? (
                      <div className="flex items-center justify-between text-xs font-bold text-emerald-300">
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="h-4 w-4" /> Réussi
                        </span>
                        <span className="rounded-md bg-emerald-500/20 px-1.5 py-0.5 text-[#f5c451]">
                          {d.progress?.isPractice ? "0 pt" : `+${d.progress?.score} pts`}
                        </span>
                      </div>
                    ) : isLost ? (
                      <div className="flex items-center justify-between text-xs font-bold text-rose-300">
                        <span className="inline-flex items-center gap-1">
                          <XCircle className="h-4 w-4" /> Échoué
                        </span>
                        <span>0 pt</span>
                      </div>
                    ) : isLocked ? (
                      <div className="text-[11px] text-slate-500">
                        {!data.user && d.availability !== "LOCKED" ? (
                          <span className="text-blue-300/80">Connexion requise</span>
                        ) : (
                          <span>{d.day} déc. • 00h00</span>
                        )}
                      </div>
                    ) : isPractice ? (
                      <div className="flex items-center gap-1 text-[11px] font-semibold text-amber-300">
                        <Clock className="h-3.5 w-3.5" />
                        <span>Terminé (0 pt)</span>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between text-xs font-bold text-sky-300">
                        <span>À jouer</span>
                        <span className="text-[#f5c451]">
                          {d.progress ? `Indice ${d.progress.currentStep}/5` : "5 pts"}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );

              if (isLocked) {
                return <div key={d.day}>{inner}</div>;
              }

              return (
                <Link key={d.day} href={href} className="block focus:outline-none">
                  {inner}
                </Link>
              );
            })}
          </div>
        )}

        {/* Bonus Levels Section (7, 14, 21 Dec at 18:30) */}
        {!loading && data?.bonuses && data.bonuses.length > 0 && (
          <section className="mt-10">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-white">
                <Gift className="h-5 w-5 text-[#f5c451]" />
                Cases Bonus - Cadeaux Supplémentaires
              </h2>
              <span className="text-xs text-slate-400">
                7, 14 &amp; 21 déc. à 18h30 • Hors classement • Cadeau au 1er gagnant
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {data.bonuses.map((b) => {
                const isUnwrapped = Boolean(expandedBonus[b.day]);
                const isFalling = Boolean(unwrappingBonus[b.day]);

                if (!b.canPlay) {
                  return (
                    <div
                      key={b.day}
                      className="advent-door relative flex h-36 flex-col justify-between overflow-hidden rounded-2xl border border-slate-700/50 bg-[#080f24]/75 p-4 text-slate-400"
                    >
                      <div className="flex items-start justify-between">
                        <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/20 px-2.5 py-1 text-sm font-extrabold">
                          Bonus {b.day} déc.
                        </span>
                        <Lock className="h-4 w-4 text-slate-500" />
                      </div>
                      <div className="text-xs text-slate-500">
                        {!data.user && b.unlocked
                          ? "Connexion requise"
                          : `${b.day} déc. • 18h30`}
                      </div>
                    </div>
                  );
                }

                if (!isUnwrapped) {
                  return (
                    <button
                      key={b.day}
                      type="button"
                      onClick={() => handleUnwrapBonus(b.day)}
                      className="advent-door group relative flex h-36 flex-col justify-between overflow-hidden rounded-2xl border border-amber-400/55 bg-gradient-to-br from-rose-950/80 via-[#1f0c24] to-[#0b1430] p-4 text-left text-white shadow-lg transition hover:-translate-y-0.5 hover:border-[#f5c451]"
                    >
                      {/* Gift Wrapping Ribbon Overlay */}
                      <div
                        className={`pointer-events-none absolute inset-0 ${
                          isFalling ? "animate-gift-fall" : ""
                        }`}
                      >
                        <div className="absolute inset-y-0 left-1/2 w-4 -translate-x-1/2 bg-gradient-to-b from-amber-300/80 via-[#f5c451]/85 to-amber-500/80 shadow" />
                        <div className="absolute inset-x-0 top-1/2 h-4 -translate-y-1/2 bg-gradient-to-r from-amber-300/80 via-[#f5c451]/85 to-amber-500/80 shadow" />
                        <div className="absolute left-1/2 top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-amber-200 bg-[#f5c451] text-slate-950 shadow-md transition-transform group-hover:scale-110">
                          <Gift className="h-5 w-5" />
                        </div>
                      </div>

                      <div className="relative z-10 flex w-full items-start justify-between">
                        <span className="rounded-xl bg-black/45 px-2.5 py-1 text-xs font-extrabold text-[#f5c451] backdrop-blur-sm">
                          Bonus {b.day} déc.
                        </span>
                      </div>
                      <span className="relative z-10 rounded-lg bg-black/45 px-2.5 py-1 text-[11px] font-bold text-amber-100 backdrop-blur-sm">
                        Clique pour déballer le cadeau !
                      </span>
                    </button>
                  );
                }

                return (
                  <Link
                    key={b.day}
                    href={`/bonus/${b.day}`}
                    className="advent-door relative flex h-36 flex-col justify-between overflow-hidden rounded-2xl border border-amber-400/60 bg-gradient-to-br from-amber-950/40 via-[#12193b] to-[#081029] p-4 text-white shadow-lg transition hover:-translate-y-0.5 hover:border-[#f5c451]"
                  >
                    <div className="flex items-start justify-between">
                      <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/30 bg-black/25 px-2.5 py-1 text-sm font-extrabold text-[#f5c451]">
                        Bonus {b.day} décembre
                      </span>
                      <Gift className="h-5 w-5 text-[#f5c451]" />
                    </div>

                    <div className="flex items-center justify-between text-xs font-bold">
                      {b.claimedByUser ? (
                        <span className="text-emerald-300">Cadeau récupéré !</span>
                      ) : b.solvedByUser ? (
                        <span className="text-emerald-300">Résolu</span>
                      ) : b.expired ? (
                        <span className="text-amber-300">Terminé • Voir la réponse</span>
                      ) : b.claimStatus === "CLAIMED" ? (
                        <span className="text-slate-300">Cadeau déjà pris • Jouable</span>
                      ) : (
                        <span className="text-amber-200">Cadeau disponible !</span>
                      )}
                      <span className="text-sky-300">Ouvrir →</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
