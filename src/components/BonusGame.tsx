"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  Gift,
  HeartHandshake,
  Lock,
  Send,
  Sparkles,
} from "lucide-react";
import { Navbar, NavbarUser } from "./Navbar";

interface BonusHintItem {
  time: string;
  unlocked: boolean;
  text: string | null;
}

interface BonusPayload {
  day: number;
  title: string;
  prompt: string;
  isAdminPreview: boolean;
  expired: boolean;
  hints: BonusHintItem[];
  solved: boolean;
  passed: boolean;
  claimStatus: "OPEN" | "PENDING_CHOICE" | "CLAIMED";
  isHolder: boolean;
  isClaimedByMe: boolean;
  giftUrl: string | null;
  revealLabel: string | null;
  proofLink: string | null;
  error?: string;
}

export function BonusGame({
  day,
  initialUser,
}: {
  day: number;
  initialUser: NavbarUser | null;
}) {
  const [preview, setPreview] = useState(false);
  const [previewReady, setPreviewReady] = useState(false);
  const [data, setData] = useState<BonusPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [guess, setGuess] = useState("");
  const [wrongMsg, setWrongMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const isPrev =
      Boolean(initialUser?.isAdmin) &&
      sessionStorage.getItem("ado_admin_preview") === "1";
    setPreview(isPrev);
    setPreviewReady(true);
  }, [initialUser?.isAdmin]);

  const previewQuery = preview ? "?preview=1" : "";

  const loadBonus = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/bonus/${day}${previewQuery}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as BonusPayload;
      if (!res.ok) {
        setError(json.error ?? "Impossible de charger cette case bonus.");
        setLoading(false);
        return;
      }
      setData(json);
    } catch {
      setError("Erreur réseau lors du chargement.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!previewReady) return;
    loadBonus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, preview, previewReady]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guess.trim() || submitting) return;
    setSubmitting(true);
    setWrongMsg(null);
    try {
      const res = await fetch(`/api/bonus/${day}/guess`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guess: guess.trim(), preview }),
      });
      const json = await res.json();
      if (!res.ok) {
        setWrongMsg(json.error ?? "Erreur lors de la validation.");
      } else if (!json.isCorrect) {
        setWrongMsg("Mauvaise réponse, essayez encore !");
      } else {
        setGuess("");
        setData((prev) =>
          prev
            ? {
                ...prev,
                solved: true,
                claimStatus: json.claimStatus,
                isHolder: Boolean(json.isHolder),
                isClaimedByMe: Boolean(json.isClaimedByMe),
                giftUrl: json.giftUrl ?? prev.giftUrl,
                revealLabel: json.revealLabel,
                proofLink: json.proofLink ?? prev.proofLink,
              }
            : prev
        );
      }
    } catch {
      setWrongMsg("Erreur réseau.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGiftAction = async (action: "claim" | "pass") => {
    if (claiming) return;
    setClaiming(true);
    try {
      const res = await fetch(`/api/bonus/${day}/claim`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok) {
        setWrongMsg(json.error ?? "Impossible d'effectuer cette action.");
      } else {
        setData((prev) =>
          prev
            ? {
                ...prev,
                claimStatus: json.claimStatus,
                isHolder: false,
                isClaimedByMe: action === "claim",
                passed: action === "pass",
                giftUrl: json.giftUrl ?? null,
              }
            : prev
        );
      }
    } finally {
      setClaiming(false);
    }
  };

  const copyGiftUrl = async () => {
    if (!data?.giftUrl) return;
    await navigator.clipboard.writeText(data.giftUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar user={initialUser} />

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
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-200">
              <Eye className="h-3.5 w-3.5" /> Preview Admin
            </span>
          )}
        </div>

        {loading ? (
          <div className="h-96 animate-pulse rounded-3xl border border-amber-400/20 bg-[#0b1430]/70" />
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
            <div className="rounded-3xl border border-amber-400/30 bg-[#09122b]/95 p-5 shadow-2xl sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-amber-400/15 pb-5">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#f5c451]">
                    <Gift className="h-3.5 w-3.5" /> Case Bonus • Hors classement (0 pt)
                  </span>
                  <h1 className="mt-2 text-2xl font-extrabold text-white">
                    {data.title}
                  </h1>
                  <p className="mt-1 text-sm text-slate-300">{data.prompt}</p>
                </div>
              </div>

              {/* Static Bonus Image */}
              <div
                onContextMenu={(e) => e.preventDefault()}
                className="mt-5 flex min-h-[260px] select-none items-center justify-center overflow-hidden rounded-2xl border border-blue-400/20 bg-[#050918]/90 p-4"
              >
                <img
                  src={`/api/bonus/${day}/media${previewQuery}`}
                  alt={`Bonus ${day} décembre`}
                  draggable={false}
                  onContextMenu={(e) => e.preventDefault()}
                  className="max-h-[440px] w-auto rounded-xl border border-amber-400/20 object-contain shadow-lg"
                />
              </div>

              {/* Timed Hints (19h00 / 19h30 / 20h00) */}
              <div className="mt-6 space-y-2">
                <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-200/90">
                  <Clock className="h-3.5 w-3.5 text-[#f5c451]" /> Indices textuels
                </h2>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {data.hints.map((h) => (
                    <div
                      key={h.time}
                      className={`rounded-xl border p-3 text-xs ${
                        h.unlocked
                          ? "border-amber-400/30 bg-[#0b1738] text-slate-100"
                          : "border-slate-800 bg-[#050918]/70 text-slate-500"
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between font-bold">
                        <span className={h.unlocked ? "text-[#f5c451]" : "text-slate-500"}>
                          {h.time.replace(":", "h")} (Paris)
                        </span>
                        {!h.unlocked && <Lock className="h-3.5 w-3.5" />}
                      </div>
                      <p>{h.unlocked ? h.text : "Indice verrouillé..."}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Solved / Expired / Gift Choice OR Free-Text Input */}
              {data.solved || data.expired ? (
                <div className="mt-6 space-y-4">
                  <div
                    className={`rounded-2xl border p-5 ${
                      data.solved
                        ? "border-emerald-400/40 bg-emerald-950/35"
                        : "border-amber-400/35 bg-amber-950/25"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        {data.solved ? (
                          <CheckCircle2 className="h-7 w-7 shrink-0 text-emerald-400" />
                        ) : (
                          <Clock className="h-7 w-7 shrink-0 text-[#f5c451]" />
                        )}
                        <div>
                          <h3 className="text-lg font-extrabold text-white">
                            {data.solved
                              ? "Bonne réponse !"
                              : "Niveau bonus terminé"}
                          </h3>
                          <p className="text-sm text-slate-300">
                            Réponse :{" "}
                            <strong className="text-[#f5c451]">
                              {data.revealLabel}
                            </strong>
                          </p>
                        </div>
                      </div>

                      {data.proofLink && (
                        <a
                          href={data.proofLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-xl border border-sky-400/40 bg-sky-500/15 px-4 py-2 text-xs font-bold text-sky-200 transition hover:bg-sky-500/30 hover:text-white"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Voir la source / preuve
                        </a>
                      )}
                    </div>
                  </div>

                  {data.isHolder && !data.isAdminPreview && (
                    <div className="rounded-2xl border border-amber-400/50 bg-gradient-to-br from-amber-950/50 to-[#0b1430] p-5">
                      <div className="flex items-center gap-2 text-base font-extrabold text-[#f5c451]">
                        <Sparkles className="h-5 w-5" />
                        <span>Vous êtes le premier à trouver !</span>
                      </div>
                      <p className="mt-1 text-sm text-slate-200">
                        Vous pouvez récupérer le cadeau Discord Nitro dès maintenant ou choisir
                        de le laisser pour le prochain joueur qui trouvera la bonne réponse.
                      </p>
                      <div className="mt-4 flex flex-wrap gap-3">
                        <button
                          type="button"
                          disabled={claiming}
                          onClick={() => handleGiftAction("claim")}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#f5c451] px-4 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg transition hover:bg-amber-300 disabled:opacity-50"
                        >
                          <Gift className="h-4 w-4" />
                          Récupérer le cadeau
                        </button>
                        <button
                          type="button"
                          disabled={claiming}
                          onClick={() => handleGiftAction("pass")}
                          className="inline-flex items-center gap-2 rounded-xl border border-blue-400/40 bg-blue-950/60 px-4 py-2.5 text-sm font-bold text-blue-100 transition hover:bg-blue-900/70 disabled:opacity-50"
                        >
                          <HeartHandshake className="h-4 w-4" />
                          Laisser au prochain gagnant
                        </button>
                      </div>
                    </div>
                  )}

                  {data.isClaimedByMe && data.giftUrl && (
                    <div className="rounded-2xl border border-amber-400/60 bg-amber-500/10 p-5">
                      <h4 className="flex items-center gap-2 text-sm font-extrabold text-[#f5c451]">
                        <Gift className="h-4 w-4" /> Votre cadeau Discord Nitro :
                      </h4>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <a
                          href={data.giftUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 truncate rounded-xl border border-amber-400/30 bg-[#050918] px-3 py-2 font-mono text-xs text-amber-200 underline"
                        >
                          {data.giftUrl}
                        </a>
                        <button
                          type="button"
                          onClick={copyGiftUrl}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#f5c451] px-3.5 py-2 text-xs font-bold text-slate-950"
                        >
                          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                          {copied ? "Copié !" : "Copier"}
                        </button>
                      </div>
                    </div>
                  )}

                  {data.passed && (
                    <div className="rounded-2xl border border-blue-400/30 bg-blue-950/35 p-4 text-sm text-blue-200">
                      Vous avez choisi de laisser le cadeau au prochain gagnant. Merci pour votre générosité !
                    </div>
                  )}

                  {!data.isHolder && !data.isClaimedByMe && !data.passed && !data.isAdminPreview && (
                    <div className="rounded-2xl border border-slate-700/60 bg-slate-900/50 p-4 text-sm text-slate-300">
                      {data.claimStatus === "CLAIMED"
                        ? "Le cadeau bonus a déjà été récupéré par un autre joueur."
                        : "Un joueur qui a trouvé avant vous est actuellement en train de décider s'il récupère ou laisse le cadeau."}
                    </div>
                  )}
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-6 space-y-3">
                  {wrongMsg && (
                    <p className="text-xs font-semibold text-rose-300">{wrongMsg}</p>
                  )}
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={guess}
                      onChange={(e) => setGuess(e.target.value)}
                      placeholder="Saisissez votre réponse (free-text)..."
                      className="flex-1 rounded-xl border border-blue-500/35 bg-[#050918] px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={submitting || !guess.trim()}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-[0_0_20px_rgba(37,99,235,0.4)] transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Send className="h-4 w-4" />
                      Valider
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
