"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Download,
  Eye,
  Gift,
  MoreVertical,
  RotateCcw,
  Shield,
  Sparkles,
  Trash2,
  Trophy,
  UserCheck,
  Users,
  UserX,
  XCircle,
} from "lucide-react";
import { Navbar, NavbarUser } from "./Navbar";

interface GlobalRow {
  userId: string;
  discordId: string;
  username: string;
  globalName: string | null;
  avatar: string | null;
  isAdmin: boolean;
  isExcluded: boolean;
  rank: number | null;
  totalScore: number;
  completedDays: number;
  wonDays: number;
  lastSolvedAt: string | null;
}

interface AttemptEntry {
  step: number;
  guess: string;
  isSkip: boolean;
  isCorrect: boolean;
  createdAt: string;
}

interface DayEntry {
  userId: string;
  discordId: string;
  username: string;
  globalName: string | null;
  avatar: string | null;
  isAdmin: boolean;
  currentStep: number;
  status: string;
  score: number;
  isPractice: boolean;
  isInvalidated: boolean;
  invalidationReason: string | null;
  startedAt: string;
  solvedAt: string | null;
  attempts: AttemptEntry[];
}

function formatParisDateTime(iso: string | null): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris",
    dateStyle: "short",
    timeStyle: "medium",
  }).format(new Date(iso));
}

function getDefaultParisAdventDay(): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Paris",
    month: "numeric",
    day: "numeric",
  }).formatToParts(new Date());

  const map: Record<string, number> = {};
  for (const p of parts) {
    if (p.type !== "literal") map[p.type] = Number(p.value);
  }
  if (map.month !== 12) return 1;
  return Math.max(1, Math.min(24, map.day));
}

function getAvatarSrc(discordId: string, avatar: string | null): string {
  if (!avatar) {
    const idx = Number(BigInt(discordId) >> BigInt(22)) % 6;
    return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
  }
  const ext = avatar.startsWith("a_") ? "gif" : "png";
  return `https://cdn.discordapp.com/avatars/${discordId}/${avatar}.${ext}?size=128`;
}

interface DayGroup {
  day: number;
  title: string;
  type: string;
  answerMode: "autocomplete" | "free-text";
  entries: DayEntry[];
}

interface BonusAttemptEntry {
  id: string;
  guess: string;
  isCorrect: boolean;
  createdAt: string;
}

interface BonusAdminEntry {
  userId: string;
  discordId: string;
  username: string;
  globalName: string | null;
  avatar: string | null;
  isAdmin: boolean;
  solved: boolean;
  passed: boolean;
  isHolder: boolean;
  isClaimedByMe: boolean;
  attempts: BonusAttemptEntry[];
}

interface BonusAdminGroup {
  day: number;
  title: string;
  claimStatus: string;
  entries: BonusAdminEntry[];
}

export function AdminDashboard({ user }: { user: NavbarUser }) {
  const [globalLeaderboard, setGlobalLeaderboard] = useState<GlobalRow[]>([]);
  const [byDay, setByDay] = useState<DayGroup[]>([]);
  const [bonuses, setBonuses] = useState<BonusAdminGroup[]>([]);
  const [selectedDay, setSelectedDay] = useState<number>(() =>
    getDefaultParisAdventDay()
  );
  const [selectedBonusDay, setSelectedBonusDay] = useState<number>(7);
  const [expandedBonusUsers, setExpandedBonusUsers] = useState<Record<string, boolean>>({});
  const [overridingBonusId, setOverridingBonusId] = useState<string | null>(null);
  const [redistributingBonus, setRedistributingBonus] = useState(false);
  const [bonusFeedback, setBonusFeedback] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [overridingKey, setOverridingKey] = useState<string | null>(null);
  const [invalidatingKey, setInvalidatingKey] = useState<string | null>(null);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);
  const [togglingExcludeId, setTogglingExcludeId] = useState<string | null>(null);
  const [openMenu, setOpenMenu] = useState<{
    row: GlobalRow;
    top: number;
    right: number;
  } | null>(null);
  const [expandedUsers, setExpandedUsers] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  const toggleUserExpanded = (userId: string) => {
    setExpandedUsers((prev) => ({ ...prev, [userId]: !prev[userId] }));
  };

  const fetchDashboard = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/leaderboard", { cache: "no-store" });
      const json = await r.json();
      setGlobalLeaderboard(json.globalLeaderboard ?? []);
      setByDay(json.byDay ?? []);
      setBonuses(json.bonuses ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  useEffect(() => {
    if (!openMenu) return;
    const close = () => setOpenMenu(null);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [openMenu]);

  const handleOverride = async (
    userId: string,
    day: number,
    step: number,
    revert = false
  ) => {
    const key = `${userId}-${day}-${step}`;
    setOverridingKey(key);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/override-attempt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, day, step, revert }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback(json.error ?? "Erreur lors de la validation.");
      } else {
        setFeedback(
          revert
            ? `Réponse à l'indice ${step} dévalidée.`
            : `Réponse validée à l'indice ${step} (nouveau score : ${json.progress.score} pt${
                json.progress.score > 1 ? "s" : ""
              }).`
        );
        await fetchDashboard();
      }
    } catch {
      setFeedback("Erreur réseau lors de la validation.");
    } finally {
      setOverridingKey(null);
    }
  };

  const handleToggleInvalidate = async (
    userId: string,
    day: number,
    currentlyInvalidated: boolean
  ) => {
    let reason = "";
    if (!currentlyInvalidated) {
      const input = window.prompt(
        `Motif de l'invalidation pour le Jour ${day} (visible par le joueur) :`,
        "Triche détectée"
      );
      if (input === null) return;
      reason = input.trim();
      if (!reason) {
        setFeedback("Un motif est obligatoire pour invalider une participation.");
        return;
      }
    }

    const key = `${userId}-${day}`;
    setInvalidatingKey(key);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/invalidate-day", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          day,
          invalidate: !currentlyInvalidated,
          reason,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback(json.error ?? "Erreur lors de la mise à jour.");
      } else {
        setFeedback(
          !currentlyInvalidated
            ? `Participation du Jour ${day} invalidée (0 pt).`
            : `Participation du Jour ${day} revalidée (${json.progress.score} pt${
                json.progress.score > 1 ? "s" : ""
              }).`
        );
        await fetchDashboard();
      }
    } catch {
      setFeedback("Erreur réseau.");
    } finally {
      setInvalidatingKey(null);
    }
  };

  const handleDeleteUser = async (row: GlobalRow) => {
    const label = row.globalName ? `${row.globalName} (@${row.username})` : `@${row.username}`;
    if (
      !window.confirm(
        `Supprimer définitivement le profil de ${label} ainsi que toutes ses réponses et son score ? Il sera immédiatement déconnecté.`
      )
    ) {
      return;
    }

    setDeletingUserId(row.userId);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/delete-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: row.userId }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback(json.error ?? "Erreur lors de la suppression.");
      } else {
        setFeedback(
          `Profil de @${json.deletedUsername} supprimé et session révoquée.`
        );
        await fetchDashboard();
      }
    } catch {
      setFeedback("Erreur réseau lors de la suppression.");
    } finally {
      setDeletingUserId(null);
      setOpenMenu(null);
    }
  };

  const handleToggleExclude = async (row: GlobalRow) => {
    const nextExcluded = !row.isExcluded;
    setTogglingExcludeId(row.userId);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/toggle-exclude", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: row.userId, isExcluded: nextExcluded }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback(json.error ?? "Erreur lors de la mise à jour.");
      } else {
        setFeedback(
          nextExcluded
            ? `@${row.username} est désormais hors classement.`
            : `@${row.username} a été réintégré au classement.`
        );
        await fetchDashboard();
      }
    } catch {
      setFeedback("Erreur réseau.");
    } finally {
      setTogglingExcludeId(null);
      setOpenMenu(null);
    }
  };

  const currentDayGroup = byDay.find((d) => d.day === selectedDay);
  const currentBonusGroup = bonuses.find((b) => b.day === selectedBonusDay);
  const totalParticipations = byDay.reduce((sum, d) => sum + d.entries.length, 0);

  const handleOverrideBonus = async (attemptId: string) => {
    setOverridingBonusId(attemptId);
    setBonusFeedback(null);
    try {
      const res = await fetch("/api/admin/override-bonus-attempt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attemptId }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBonusFeedback(json.error ?? "Erreur lors de la validation.");
      } else {
        setBonusFeedback("Réponse bonus validée manuellement.");
        await fetchDashboard();
      }
    } catch {
      setBonusFeedback("Erreur réseau lors de la validation.");
    } finally {
      setOverridingBonusId(null);
    }
  };

  const handleRedistributeBonus = async (day: number) => {
    if (
      !window.confirm(
        `Redistribuer le cadeau du Bonus ${day} déc. au prochain gagnant (ou le remettre en jeu) ?`
      )
    ) {
      return;
    }
    setRedistributingBonus(true);
    setBonusFeedback(null);
    try {
      const res = await fetch("/api/admin/redistribute-bonus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ day }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBonusFeedback(json.error ?? "Erreur lors de la redistribution.");
      } else {
        setBonusFeedback(
          json.assignedToNext
            ? "Cadeau redistribué au prochain gagnant dans la file."
            : "Cadeau remis en jeu pour le prochain joueur qui trouvera."
        );
        await fetchDashboard();
      }
    } catch {
      setBonusFeedback("Erreur réseau lors de la redistribution.");
    } finally {
      setRedistributingBonus(false);
    }
  };
  const topRankedScore =
    globalLeaderboard.find((r) => !r.isExcluded)?.totalScore ?? 0;

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar user={user} />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-xl border border-blue-500/25 bg-[#0b1430]/80 px-3.5 py-2 text-xs font-semibold text-blue-200 transition hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Calendrier
            </Link>
            <h1 className="flex items-center gap-2 text-2xl font-extrabold text-white">
              <Shield className="h-6 w-6 text-[#f5c451]" />
              Panel Admin Privé
            </h1>
          </div>

          <a
            href="/api/admin/export?type=global"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-[0_0_20px_rgba(37,99,235,0.4)] transition hover:bg-blue-500"
          >
            <Download className="h-4 w-4" />
            Exporter CSV Global
          </a>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-blue-400/20 bg-[#0b1430]/90 p-4">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Joueurs inscrits
            </span>
            <p className="mt-1 text-2xl font-extrabold text-white">
              {globalLeaderboard.length}
            </p>
          </div>
          <div className="rounded-2xl border border-blue-400/20 bg-[#0b1430]/90 p-4">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Parties jouées
            </span>
            <p className="mt-1 text-2xl font-extrabold text-sky-300">
              {totalParticipations}
            </p>
          </div>
          <div className="rounded-2xl border border-amber-400/25 bg-[#0b1430]/90 p-4">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Meilleur score
            </span>
            <p className="mt-1 text-2xl font-extrabold text-[#f5c451]">
              {topRankedScore} pts
            </p>
          </div>
        </div>

        {/* Global Leaderboard */}
        <section className="rounded-3xl border border-blue-400/25 bg-[#0b1430]/90 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-bold text-white">
              <Trophy className="h-5 w-5 text-[#f5c451]" />
              Classement Global ({globalLeaderboard.length} joueurs)
            </h2>
          </div>

          {loading ? (
            <div className="h-40 animate-pulse rounded-2xl bg-slate-900/50" />
          ) : globalLeaderboard.length === 0 ? (
            <p className="text-sm text-slate-400">Aucun joueur enregistré pour le moment.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-blue-500/20 text-xs uppercase text-slate-400">
                    <th className="py-3 pr-4">Rang</th>
                    <th className="py-3 pr-4">Joueur Discord</th>
                    <th className="py-3 pr-4">Discord ID</th>
                    <th className="py-3 pr-4">Score Total</th>
                    <th className="py-3 pr-4">Jours Réussis</th>
                    <th className="py-3 pr-4">Complétés</th>
                    <th className="py-3 text-right">
                      <span className="sr-only">Menu</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {globalLeaderboard.map((row) => (
                    <tr key={row.userId} className="hover:bg-blue-950/30">
                      <td
                        className={`py-3 pr-4 font-bold text-[#f5c451] ${
                          row.isExcluded ? "opacity-60" : ""
                        }`}
                      >
                        {row.rank !== null ? `#${row.rank}` : "-"}
                      </td>
                      <td
                        className={`py-3 pr-4 font-semibold text-white ${
                          row.isExcluded ? "opacity-65" : ""
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <img
                            src={getAvatarSrc(row.discordId, row.avatar)}
                            alt={row.username}
                            className="h-7 w-7 shrink-0 rounded-full border border-blue-400/40 object-cover"
                          />
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span>{row.globalName || row.username}</span>
                            {row.isAdmin && (
                              <span
                                title="Administrateur"
                                className="inline-flex items-center rounded-md border border-amber-400/40 bg-amber-500/15 p-0.5 text-[#f5c451]"
                              >
                                <Shield className="h-3.5 w-3.5" />
                              </span>
                            )}
                            {row.isExcluded && (
                              <span className="rounded-full border border-slate-500/40 bg-slate-800/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-300">
                                Hors classement
                              </span>
                            )}
                            <span className="text-xs font-normal text-slate-400">
                              (@{row.username})
                            </span>
                          </div>
                        </div>
                      </td>
                      <td
                        className={`py-3 pr-4 font-mono text-xs text-slate-400 ${
                          row.isExcluded ? "opacity-60" : ""
                        }`}
                      >
                        {row.discordId}
                      </td>
                      <td
                        className={`py-3 pr-4 font-extrabold text-sky-300 ${
                          row.isExcluded ? "opacity-60" : ""
                        }`}
                      >
                        {row.totalScore} pts
                      </td>
                      <td
                        className={`py-3 pr-4 text-emerald-300 ${
                          row.isExcluded ? "opacity-60" : ""
                        }`}
                      >
                        {row.wonDays}
                      </td>
                      <td
                        className={`py-3 pr-4 text-slate-300 ${
                          row.isExcluded ? "opacity-60" : ""
                        }`}
                      >
                        {row.completedDays}/24
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={(ev) => {
                            if (openMenu?.row.userId === row.userId) {
                              setOpenMenu(null);
                              return;
                            }
                            const rect = ev.currentTarget.getBoundingClientRect();
                            setOpenMenu({
                              row,
                              top: rect.bottom + 6,
                              right: window.innerWidth - rect.right,
                            });
                          }}
                          aria-label="Actions"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-blue-500/20 bg-[#050918]/70 text-slate-300 transition hover:border-blue-400/45 hover:text-white"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Day-by-Day Details + Free-Text Override */}
        <section className="rounded-3xl border border-blue-400/25 bg-[#0b1430]/90 p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                <Users className="h-5 w-5 text-sky-400" />
                Détail jour par jour
              </h2>
              {currentDayGroup && (
                <p className="mt-1 text-xs text-slate-400">
                  {currentDayGroup.title} • Mode :{" "}
                  <span className="font-semibold text-sky-300">
                    {currentDayGroup.answerMode === "free-text"
                      ? "Saisie libre"
                      : "Autocomplétion"}
                  </span>
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedDay}
                onChange={(e) => {
                  setSelectedDay(Number(e.target.value));
                  setExpandedUsers({});
                  setFeedback(null);
                }}
                className="rounded-xl border border-blue-500/35 bg-[#050918] px-3 py-2 text-xs font-semibold text-white"
              >
                {Array.from({ length: 24 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    Jour {d}
                  </option>
                ))}
              </select>

              <Link
                href={`/day/${selectedDay}`}
                onClick={() => sessionStorage.setItem("ado_admin_preview", "1")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25"
              >
                <Eye className="h-3.5 w-3.5" />
                Tester en Preview
              </Link>

              <a
                href={`/api/admin/export?type=day&day=${selectedDay}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-400/35 bg-blue-600/25 px-3.5 py-2 text-xs font-bold text-blue-100 transition hover:bg-blue-600/40"
              >
                <Download className="h-3.5 w-3.5" />
                CSV Jour {selectedDay}
              </a>
            </div>
          </div>

          {feedback && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-950/35 px-4 py-2.5 text-xs font-semibold text-emerald-200">
              <Sparkles className="h-4 w-4 text-[#f5c451]" />
              <span>{feedback}</span>
            </div>
          )}

          {currentDayGroup && currentDayGroup.entries.length > 0 ? (
            <div className="space-y-3">
              {currentDayGroup.entries.map((e) => {
                const isExpanded = Boolean(expandedUsers[e.userId]);
                return (
                <div
                  key={e.userId}
                  className="overflow-hidden rounded-2xl border border-blue-500/20 bg-[#060c1f]/80 transition hover:border-blue-400/35"
                >
                  <button
                    type="button"
                    onClick={() => toggleUserExpanded(e.userId)}
                    className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2.5">
                      <img
                        src={getAvatarSrc(e.discordId, e.avatar)}
                        alt={e.username}
                        className="h-7 w-7 shrink-0 rounded-full border border-blue-400/40 object-cover"
                      />
                      <span className="font-bold text-white">
                        {e.globalName || e.username}
                      </span>
                      {e.isAdmin && (
                        <span
                          title="Administrateur"
                          className="inline-flex items-center rounded-md border border-amber-400/40 bg-amber-500/15 p-0.5 text-[#f5c451]"
                        >
                          <Shield className="h-3.5 w-3.5" />
                        </span>
                      )}
                      <span className="font-mono text-xs text-slate-400">
                        ({e.discordId})
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          e.status === "WON"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : e.status === "LOST"
                            ? "bg-rose-500/20 text-rose-300"
                            : "bg-blue-500/20 text-blue-300"
                        }`}
                      >
                        {e.status}
                      </span>
                      <span className="text-xs text-slate-400">
                        {e.isPractice ? "Rattrapage" : "Classé"}
                      </span>
                      {e.isInvalidated && (
                        <span className="rounded-full border border-rose-500/45 bg-rose-500/20 px-2.5 py-0.5 text-xs font-bold text-rose-200">
                          Invalidée
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="text-slate-400">
                        Début :{" "}
                        <strong className="font-medium text-slate-200">
                          {formatParisDateTime(e.startedAt)}
                        </strong>
                      </span>
                      {e.solvedAt && (
                        <span className="text-slate-400">
                          Fin :{" "}
                          <strong className="font-medium text-emerald-300">
                            {formatParisDateTime(e.solvedAt)}
                          </strong>
                        </span>
                      )}
                      <span className="text-slate-400">
                        Étape {e.currentStep}/5
                      </span>
                      <span className="rounded-lg bg-amber-500/15 px-2.5 py-1 font-extrabold text-[#f5c451]">
                        {e.score} pt{e.score > 1 ? "s" : ""}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${
                          isExpanded ? "rotate-180 text-sky-300" : ""
                        }`}
                      />
                    </div>
                  </button>

                  {/* Player's attempt details (shown on click) */}
                  {isExpanded && (
                    <div className="space-y-1.5 border-t border-slate-800/80 px-4 pb-4 pt-3">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#050918]/70 px-3 py-2 text-xs">
                        {e.isInvalidated ? (
                          <span className="text-rose-200">
                            <strong className="text-rose-300">Invalidée:</strong>{" "}
                            {e.invalidationReason}
                          </span>
                        ) : (
                          <span className="text-slate-400">
                            Participation valide
                          </span>
                        )}

                        <button
                          type="button"
                          disabled={invalidatingKey === `${e.userId}-${selectedDay}`}
                          onClick={() =>
                            handleToggleInvalidate(
                              e.userId,
                              selectedDay,
                              e.isInvalidated
                            )
                          }
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition disabled:opacity-50 ${
                            e.isInvalidated
                              ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/30"
                              : "border-rose-400/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/30"
                          }`}
                        >
                          {invalidatingKey === `${e.userId}-${selectedDay}`
                            ? "..."
                            : e.isInvalidated
                            ? "Revalider la question"
                            : "Invalider la question (0 pt)"}
                        </button>
                      </div>

                      {e.attempts.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          Aucune réponse enregistrée pour le moment.
                        </p>
                      ) : (
                        e.attempts.map((a) => {
                          const canValidate =
                            currentDayGroup.answerMode === "free-text" &&
                            !a.isSkip &&
                            !a.isCorrect;
                          const canRevert =
                            currentDayGroup.answerMode === "free-text" &&
                            !a.isSkip &&
                            a.isCorrect;
                          const ptsIfValidated = e.isPractice ? 0 : 6 - a.step;
                          const key = `${e.userId}-${selectedDay}-${a.step}`;

                          return (
                            <div
                              key={a.step}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#0b1430]/70 px-3 py-1.5 text-xs"
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-[11px] text-slate-500">
                                  {formatParisDateTime(a.createdAt)}
                                </span>
                                <span className="font-semibold text-slate-400">
                                  Indice {a.step} :
                                </span>
                                <span className="font-medium text-slate-100">
                                  {a.isSkip ? "Passé (Skip)" : `"${a.guess}"`}
                                </span>
                                {a.isCorrect ? (
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                                ) : (
                                  <XCircle className="h-3.5 w-3.5 text-rose-400" />
                                )}
                              </div>

                              {canValidate && (
                                <button
                                  type="button"
                                  disabled={overridingKey === key}
                                  onClick={() =>
                                    handleOverride(e.userId, selectedDay, a.step, false)
                                  }
                                  className="rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-200 transition hover:bg-emerald-500/30 disabled:opacity-50"
                                >
                                  {overridingKey === key
                                    ? "Validation..."
                                    : `Valider (+${ptsIfValidated} pt${
                                        ptsIfValidated > 1 ? "s" : ""
                                      })`}
                                </button>
                              )}

                              {canRevert && (
                                <button
                                  type="button"
                                  disabled={overridingKey === key}
                                  onClick={() =>
                                    handleOverride(e.userId, selectedDay, a.step, true)
                                  }
                                  className="rounded-lg border border-rose-400/35 bg-rose-500/10 px-2.5 py-1 text-[11px] font-bold text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-50"
                                >
                                  {overridingKey === key ? "..." : "Dévalider"}
                                </button>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-slate-400">
              Aucune participation enregistrée pour le Jour {selectedDay}.
            </p>
          )}
        </section>

        {/* Bonus Days Details + Manual Validation */}
        <section className="rounded-3xl border border-amber-400/25 bg-[#0b1430]/90 p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                <Gift className="h-5 w-5 text-[#f5c451]" />
                Détail des Cases Bonus
              </h2>
              {currentBonusGroup && (
                <p className="mt-1 text-xs text-slate-400">
                  {currentBonusGroup.title} • Statut du cadeau :{" "}
                  <span className="font-semibold text-[#f5c451]">
                    {currentBonusGroup.claimStatus === "CLAIMED"
                      ? "Récupéré"
                      : currentBonusGroup.claimStatus === "PENDING_CHOICE"
                      ? "En attente de choix"
                      : "Disponible"}
                  </span>
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedBonusDay}
                onChange={(e) => {
                  setSelectedBonusDay(Number(e.target.value));
                  setExpandedBonusUsers({});
                  setBonusFeedback(null);
                }}
                className="rounded-xl border border-amber-400/35 bg-[#050918] px-3 py-2 text-xs font-semibold text-white"
              >
                <option value={7}>Bonus 7 déc.</option>
                <option value={14}>Bonus 14 déc.</option>
                <option value={21}>Bonus 21 déc.</option>
              </select>

              <Link
                href={`/bonus/${selectedBonusDay}`}
                onClick={() => sessionStorage.setItem("ado_admin_preview", "1")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25"
              >
                <Eye className="h-3.5 w-3.5" />
                Tester en Preview
              </Link>

              {currentBonusGroup &&
                (currentBonusGroup.claimStatus === "CLAIMED" ||
                  currentBonusGroup.claimStatus === "PENDING_CHOICE") && (
                  <button
                    type="button"
                    disabled={redistributingBonus}
                    onClick={() => handleRedistributeBonus(selectedBonusDay)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-2 text-xs font-bold text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {redistributingBonus ? "Redistribution..." : "Redistribuer le cadeau"}
                  </button>
                )}
            </div>
          </div>

          {bonusFeedback && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-950/35 px-4 py-2.5 text-xs font-semibold text-emerald-200">
              <Sparkles className="h-4 w-4 text-[#f5c451]" />
              <span>{bonusFeedback}</span>
            </div>
          )}

          {currentBonusGroup && currentBonusGroup.entries.length > 0 ? (
            <div className="space-y-3">
              {currentBonusGroup.entries.map((e) => {
                const isExpanded = Boolean(expandedBonusUsers[e.userId]);
                return (
                  <div
                    key={e.userId}
                    className="overflow-hidden rounded-2xl border border-amber-400/20 bg-[#060c1f]/80 transition hover:border-amber-400/40"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedBonusUsers((prev) => ({
                          ...prev,
                          [e.userId]: !prev[e.userId],
                        }))
                      }
                      className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left"
                    >
                      <div className="flex flex-wrap items-center gap-2.5">
                        <img
                          src={getAvatarSrc(e.discordId, e.avatar)}
                          alt={e.username}
                          className="h-7 w-7 shrink-0 rounded-full border border-amber-400/40 object-cover"
                        />
                        <span className="font-bold text-white">
                          {e.globalName || e.username}
                        </span>
                        {e.isAdmin && (
                          <span
                            title="Administrateur"
                            className="inline-flex items-center rounded-md border border-amber-400/40 bg-amber-500/15 p-0.5 text-[#f5c451]"
                          >
                            <Shield className="h-3.5 w-3.5" />
                          </span>
                        )}
                        <span className="font-mono text-xs text-slate-400">
                          ({e.discordId})
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            e.solved
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-slate-700/50 text-slate-300"
                          }`}
                        >
                          {e.solved ? "Trouvé" : "En cours"}
                        </span>
                        {e.isClaimedByMe && (
                          <span className="rounded-full border border-amber-400/40 bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-[#f5c451]">
                            Cadeau récupéré
                          </span>
                        )}
                        {e.isHolder && (
                          <span className="rounded-full border border-sky-400/40 bg-sky-500/20 px-2.5 py-0.5 text-xs font-bold text-sky-200">
                            Choix en cours
                          </span>
                        )}
                        {e.passed && (
                          <span className="rounded-full border border-blue-400/30 bg-blue-500/15 px-2.5 py-0.5 text-xs font-semibold text-blue-200">
                            Cadeau laissé
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 text-xs text-slate-400">
                        <span>{e.attempts.length} essai{e.attempts.length > 1 ? "s" : ""}</span>
                        <ChevronDown
                          className={`h-4 w-4 transition-transform duration-200 ${
                            isExpanded ? "rotate-180 text-[#f5c451]" : ""
                          }`}
                        />
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="space-y-1.5 border-t border-slate-800/80 px-4 pb-4 pt-3">
                        {e.attempts.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            Aucune tentative enregistrée.
                          </p>
                        ) : (
                          e.attempts.map((a) => (
                            <div
                              key={a.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#0b1430]/70 px-3 py-1.5 text-xs"
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-[11px] text-slate-500">
                                  {formatParisDateTime(a.createdAt)}
                                </span>
                                <span className="font-medium text-slate-100">
                                  &quot;{a.guess}&quot;
                                </span>
                                {a.isCorrect ? (
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                                ) : (
                                  <XCircle className="h-3.5 w-3.5 text-rose-400" />
                                )}
                              </div>

                              {!a.isCorrect && !e.solved && (
                                <button
                                  type="button"
                                  disabled={overridingBonusId === a.id}
                                  onClick={() => handleOverrideBonus(a.id)}
                                  className="rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-200 transition hover:bg-emerald-500/30 disabled:opacity-50"
                                >
                                  {overridingBonusId === a.id
                                    ? "Validation..."
                                    : "Valider la réponse"}
                                </button>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-slate-400">
              Aucune participation enregistrée pour le Bonus {selectedBonusDay} déc.
            </p>
          )}
        </section>
      </main>

      {/* Fixed Kebab Dropdown Portal (opaque, never clipped by table scroll) */}
      {openMenu && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpenMenu(null)}
          />
          <div
            style={{ top: openMenu.top, right: openMenu.right }}
            className="fixed z-50 w-56 rounded-xl border border-blue-400/35 bg-[#09122c] p-1.5 text-left shadow-2xl"
          >
            <button
              type="button"
              disabled={togglingExcludeId === openMenu.row.userId}
              onClick={() => handleToggleExclude(openMenu.row)}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-blue-600/30 hover:text-white disabled:opacity-50"
            >
              {openMenu.row.isExcluded ? (
                <>
                  <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Réintégrer au classement</span>
                </>
              ) : (
                <>
                  <UserX className="h-3.5 w-3.5 text-amber-400" />
                  <span>Mettre hors classement</span>
                </>
              )}
            </button>

            {openMenu.row.userId !== user.userId && (
              <button
                type="button"
                disabled={deletingUserId === openMenu.row.userId}
                onClick={() => handleDeleteUser(openMenu.row)}
                className="mt-0.5 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>
                  {deletingUserId === openMenu.row.userId
                    ? "Suppression..."
                    : "Supprimer le profil"}
                </span>
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
