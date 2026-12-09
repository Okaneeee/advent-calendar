"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  RotateCcw,
  Send,
  SkipForward,
  Sparkles,
  XCircle,
} from "lucide-react";
import { CustomAudioPlayer, CustomVideoPlayer } from "./CustomMediaPlayers";
import { Navbar, NavbarUser } from "./Navbar";

interface SongItem {
  id: string;
  title: string;
  aliases: string[];
}

interface AttemptItem {
  step: number;
  guess: string;
  isSkip: boolean;
  isCorrect: boolean;
  createdAt: string;
}

interface DayPayload {
  day: number;
  type: "image" | "audio" | "video";
  answerMode: "autocomplete" | "free-text";
  title: string;
  prompt: string;
  availability: "LOCKED" | "ACTIVE" | "PRACTICE";
  isAdminPreview: boolean;
  progress: {
    currentStep: number;
    status: "IN_PROGRESS" | "WON" | "LOST";
    score: number;
    isPractice: boolean;
    isInvalidated?: boolean;
    invalidationReason?: string | null;
    solvedAt: string | null;
  };
  attempts: AttemptItem[];
  songs: SongItem[];
  revealLabel: string | null;
  error?: string;
}

export function DayGame({
  day,
  initialUser,
}: {
  day: number;
  initialUser: NavbarUser | null;
}) {
  const [preview, setPreview] = useState<boolean>(false);
  const [previewReady, setPreviewReady] = useState<boolean>(false);
  const [data, setData] = useState<DayPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewedStep, setViewedStep] = useState<number | "reveal">(1);
  const [inputValue, setInputValue] = useState("");
  const [selectedSongId, setSelectedSongId] = useState<string | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [navScore, setNavScore] = useState(initialUser?.totalScore ?? 0);
  const [navCompleted, setNavCompleted] = useState(initialUser?.completedCount ?? 0);

  const previewQuery = preview ? "?preview=1" : "";

  const loadDay = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/day/${day}${previewQuery}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as DayPayload;
      if (!res.ok) {
        setError(json.error ?? "Impossible de charger cette case.");
        setLoading(false);
        return;
      }
      setData(json);
      const isFinished =
        json.progress.status === "WON" || json.progress.status === "LOST";
      setViewedStep(isFinished ? "reveal" : json.progress.currentStep);
    } catch {
      setError("Erreur réseau lors du chargement.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const isPrev =
      Boolean(initialUser?.isAdmin) &&
      sessionStorage.getItem("ado_admin_preview") === "1";
    setPreview(isPrev);
    setPreviewReady(true);
  }, [initialUser?.isAdmin]);

  useEffect(() => {
    if (!previewReady) return;
    loadDay();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, preview, previewReady]);

  const songTitleById = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of data?.songs ?? []) {
      map.set(s.id, s.title);
    }
    return map;
  }, [data?.songs]);

  const guessedSongIds = useMemo(() => {
    const set = new Set<string>();
    for (const a of data?.attempts ?? []) {
      if (!a.isSkip) set.add(a.guess);
    }
    return set;
  }, [data?.attempts]);

  const filteredSongs = useMemo(() => {
    if (!data || data.answerMode !== "autocomplete") return [];
    const q = inputValue.trim().toLowerCase();
    if (q.length < 1) return [];
    return data.songs
      .filter(
        (s) =>
          !guessedSongIds.has(s.id) &&
          (s.title.toLowerCase().includes(q) ||
            s.aliases.some((a) => a.toLowerCase().includes(q)))
      )
      .slice(0, 10);
  }, [data, inputValue, guessedSongIds]);

  const submitGuess = async (skip: boolean) => {
    if (!data || submitting) return;
    const guessToSend =
      data.answerMode === "autocomplete"
        ? selectedSongId ?? ""
        : inputValue.trim();

    if (!skip && !guessToSend) return;

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/day/${day}/guess`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guess: skip ? undefined : guessToSend,
          skip,
          preview,
          previewStep: data.progress.currentStep,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Erreur lors de la validation.");
        setSubmitting(false);
        return;
      }

      setData((prev) => {
        if (!prev) return prev;
        const nextAttempts = json.previewOnly
          ? [
              ...prev.attempts,
              {
                step: prev.progress.currentStep,
                guess: skip ? "[SKIP]" : guessToSend,
                isSkip: skip,
                isCorrect: Boolean(json.isCorrect),
                createdAt: new Date().toISOString(),
              },
            ]
          : json.attempts;

        return {
          ...prev,
          progress: json.progress,
          attempts: nextAttempts,
          revealLabel: json.revealLabel,
        };
      });
      setInputValue("");
      setSelectedSongId(null);
      setShowSuggestions(false);

      const isFinished =
        json.progress.status === "WON" || json.progress.status === "LOST";
      if (isFinished && !json.previewOnly) {
        setNavScore((s) => s + (json.progress.score ?? 0));
        setNavCompleted((c) => c + 1);
      }
      setViewedStep(isFinished ? "reveal" : json.progress.currentStep);
    } catch {
      setError("Erreur réseau.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminReset = async () => {
    if (!data?.isAdminPreview) return;
    await fetch("/api/admin/reset-preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ day }),
    });
    await loadDay();
  };

  const isFinished =
    data?.progress.status === "WON" || data?.progress.status === "LOST";
  const maxUnlockedStep = isFinished ? 5 : (data?.progress.currentStep ?? 1);
  const mediaSrc = `/api/media/${day}/${viewedStep}${previewQuery}`;

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar user={initialUser} totalScore={navScore} completedCount={navCompleted} />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl border border-blue-500/25 bg-[#0b1430]/80 px-3.5 py-2 text-xs font-semibold text-blue-200 transition hover:border-blue-400/50 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Retour au calendrier
          </Link>

          {data?.isAdminPreview && (
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-200">
                <Eye className="h-3.5 w-3.5" /> Preview Admin
              </span>
              <button
                onClick={handleAdminReset}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/35 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/30"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Réinitialiser mon essai
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="h-96 animate-pulse rounded-3xl border border-blue-500/20 bg-[#0b1430]/70" />
        ) : error && !data ? (
          <div className="rounded-3xl border border-rose-500/35 bg-rose-950/30 p-8 text-center">
            <p className="text-base font-semibold text-rose-200">{error}</p>
            <Link
              href="/"
              className="mt-4 inline-block rounded-xl bg-blue-600 px-5 py-2 text-sm font-bold text-white"
            >
              Retour
            </Link>
          </div>
        ) : data ? (
          <div className="space-y-6">
            {/* Invalidation Notice (shown only on invalidated day) */}
            {data.progress.isInvalidated && (
              <div className="rounded-2xl border border-rose-500/50 bg-rose-950/50 px-5 py-4 text-sm text-rose-100 shadow-lg">
                <div className="flex items-center gap-2 font-extrabold text-rose-300">
                  <XCircle className="h-5 w-5 shrink-0" />
                  <span>Participation invalidée - 0 pt</span>
                </div>
                {data.progress.invalidationReason && (
                  <p className="mt-1.5 text-xs text-rose-200/90 sm:text-sm">
                    <strong>Motif :</strong> {data.progress.invalidationReason}
                  </p>
                )}
              </div>
            )}

            {/* Practice Mode Warning */}
            {data.progress.isPractice && (
              <div className="flex items-center gap-3 rounded-2xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-sm font-medium text-amber-200">
                <AlertTriangle className="h-5 w-5 shrink-0 text-[#f5c451]" />
                <span>
                  Mode entraînement (hors classement - 0 pt)
                </span>
              </div>
            )}

            {/* Main Card */}
            <div className="rounded-3xl border border-amber-400/20 bg-[#09122b]/95 p-5 shadow-2xl sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-blue-400/15 pb-5">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/25 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-sky-300">
                    Case {data.day} •{" "}
                    {data.type === "image"
                      ? "Image"
                      : data.type === "audio"
                      ? "Audio"
                      : "Vidéo"}
                  </span>
                  <h1 className="mt-2 text-2xl font-extrabold text-white">
                    {data.title}
                  </h1>
                  <p className="mt-1 text-sm text-slate-300">{data.prompt}</p>
                </div>

                {!isFinished && (
                  <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 px-4 py-2 text-right">
                    <span className="block text-[11px] text-amber-200/80">
                      Points en jeu
                    </span>
                    <span className="text-lg font-extrabold text-[#f5c451]">
                      {data.progress.isPractice
                        ? "0 pt"
                        : `${6 - data.progress.currentStep} pt${
                            6 - data.progress.currentStep > 1 ? "s" : ""
                          }`}
                    </span>
                  </div>
                )}
              </div>

              {/* Step Selector Tabs */}
              <div className="mt-6 flex flex-wrap gap-2">
                {[1, 2, 3, 4, 5].map((step) => {
                  const unlocked = step <= maxUnlockedStep;
                  const active = viewedStep === step;
                  return (
                    <button
                      key={step}
                      disabled={!unlocked}
                      onClick={() => setViewedStep(step)}
                      className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                        active
                          ? "bg-blue-600 text-white shadow-[0_0_16px_rgba(37,99,235,0.5)]"
                          : unlocked
                          ? "border border-blue-500/30 bg-blue-950/60 text-blue-200 hover:bg-blue-900/60"
                          : "cursor-not-allowed border border-slate-700/40 bg-slate-900/40 text-slate-600"
                      }`}
                    >
                      Indice {step}
                    </button>
                  );
                })}
                {isFinished && (
                  <button
                    onClick={() => setViewedStep("reveal")}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                      viewedStep === "reveal"
                        ? "bg-[#f5c451] text-slate-950"
                        : "border border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Révélation
                  </button>
                )}
              </div>

              {/* Protected Media Viewer */}
              <div
                onContextMenu={(e) => e.preventDefault()}
                className="mt-5 flex min-h-[260px] select-none items-center justify-center overflow-hidden rounded-2xl border border-blue-400/20 bg-[#050918]/90 p-4"
              >
                {data.type === "image" && (
                  <img
                    key={mediaSrc}
                    src={mediaSrc}
                    alt={`Indice ${viewedStep}`}
                    draggable={false}
                    onContextMenu={(e) => e.preventDefault()}
                    className="max-h-[420px] w-auto rounded-xl border border-amber-400/20 object-contain shadow-lg"
                  />
                )}

                {data.type === "audio" && (
                  <CustomAudioPlayer
                    key={mediaSrc}
                    src={mediaSrc}
                    label={
                      viewedStep === "reveal"
                        ? "Extrait Révélation"
                        : `Extrait Audio - Indice ${viewedStep}`
                    }
                  />
                )}

                {data.type === "video" && (
                  <CustomVideoPlayer key={mediaSrc} src={mediaSrc} />
                )}
              </div>

              {/* Result Banner OR Guess Form */}
              {isFinished || data.progress.isInvalidated ? (
                <div
                  className={`mt-6 rounded-2xl border p-5 ${
                    data.progress.status === "WON"
                      ? "border-emerald-400/40 bg-emerald-950/35"
                      : "border-rose-400/40 bg-rose-950/35"
                  }`}
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      {data.progress.status === "WON" ? (
                        <CheckCircle2 className="h-7 w-7 text-emerald-400" />
                      ) : (
                        <XCircle className="h-7 w-7 text-rose-400" />
                      )}
                      <div>
                        <h2 className="text-lg font-extrabold text-white">
                          {data.progress.status === "WON"
                            ? "Bravo ! Bonne réponse !"
                            : "Dommage, c'est manqué !"}
                        </h2>
                        <p className="text-sm text-slate-300">
                          Réponse :{" "}
                          <strong className="text-[#f5c451]">
                            {data.revealLabel}
                          </strong>
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="block text-xs text-slate-400">Score</span>
                      <span className="text-xl font-extrabold text-[#f5c451]">
                        {data.progress.score} pt{data.progress.score > 1 ? "s" : ""}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitGuess(false);
                  }}
                  className="mt-6 space-y-3"
                >
                  {error && (
                    <p className="text-xs font-semibold text-rose-300">{error}</p>
                  )}

                  <div className="relative flex flex-col gap-2 sm:flex-row">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        value={inputValue}
                        onChange={(e) => {
                          setInputValue(e.target.value);
                          setSelectedSongId(null);
                          if (data.answerMode === "autocomplete") {
                            setShowSuggestions(true);
                          }
                        }}
                        onFocus={() => {
                          if (data.answerMode === "autocomplete") {
                            setShowSuggestions(true);
                          }
                        }}
                        placeholder={
                          data.answerMode === "autocomplete"
                            ? "Rechercher une chanson d'Ado..."
                            : "Saisis ta réponse..."
                        }
                        className="w-full rounded-xl border border-blue-500/35 bg-[#050918] px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                      />

                      {data.answerMode === "autocomplete" &&
                        showSuggestions &&
                        filteredSongs.length > 0 && (
                          <ul className="absolute left-0 right-0 top-full z-20 mt-1 max-h-60 overflow-y-auto rounded-xl border border-blue-500/35 bg-[#09122c] p-1 shadow-2xl">
                            {filteredSongs.map((song) => (
                              <li key={song.id}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setInputValue(song.title);
                                    setSelectedSongId(song.id);
                                    setShowSuggestions(false);
                                  }}
                                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-slate-200 transition hover:bg-blue-600/35 hover:text-white"
                                >
                                  <span>{song.title}</span>
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                    </div>

                    <button
                      type="submit"
                      disabled={
                        submitting ||
                        (data.answerMode === "autocomplete"
                          ? !selectedSongId
                          : !inputValue.trim())
                      }
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-[0_0_20px_rgba(37,99,235,0.4)] transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Send className="h-4 w-4" />
                      Valider
                    </button>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => submitGuess(true)}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-600/60 bg-slate-800/60 px-4 py-3 text-sm font-semibold text-slate-200 transition hover:bg-slate-700/70 disabled:opacity-50"
                    >
                      <SkipForward className="h-4 w-4" />
                      {data.progress.currentStep >= 5 ? "Abandonner" : "Indice suivant"}
                    </button>
                  </div>
                </form>
              )}

              {/* Attempts History */}
              {data.attempts.length > 0 && (
                <div className="mt-6 border-t border-blue-500/15 pt-5">
                  <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                    Historique des essais
                  </h3>
                  <div className="space-y-2">
                    {data.attempts.map((a) => (
                      <div
                        key={a.step}
                        className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#050918]/70 px-3.5 py-2 text-xs"
                      >
                        <span className="font-semibold text-slate-400">
                          Indice {a.step}
                        </span>
                        <span className="font-medium text-slate-200">
                          {a.isSkip
                            ? "Passé (Skip)"
                            : (songTitleById.get(a.guess) ?? a.guess)}
                        </span>
                        {a.isCorrect ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        ) : (
                          <XCircle className="h-4 w-4 text-rose-400" />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
