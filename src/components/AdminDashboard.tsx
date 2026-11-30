"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, Eye, Shield, Trophy, Users } from "lucide-react";
import { Navbar, NavbarUser } from "./Navbar";

interface GlobalRow {
  userId: string;
  discordId: string;
  username: string;
  globalName: string | null;
  avatar: string | null;
  totalScore: number;
  completedDays: number;
  wonDays: number;
  lastSolvedAt: string | null;
}

interface DayEntry {
  discordId: string;
  username: string;
  globalName: string | null;
  currentStep: number;
  status: string;
  score: number;
  isPractice: boolean;
  solvedAt: string | null;
}

interface DayGroup {
  day: number;
  title: string;
  type: string;
  entries: DayEntry[];
}

export function AdminDashboard({ user }: { user: NavbarUser }) {
  const [globalLeaderboard, setGlobalLeaderboard] = useState<GlobalRow[]>([]);
  const [byDay, setByDay] = useState<DayGroup[]>([]);
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/leaderboard", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        setGlobalLeaderboard(json.globalLeaderboard ?? []);
        setByDay(json.byDay ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const currentDayGroup = byDay.find((d) => d.day === selectedDay);

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar user={user} />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-8 sm:px-6">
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
                    <th className="py-3">Complétés</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {globalLeaderboard.map((row, idx) => (
                    <tr key={row.userId} className="hover:bg-blue-950/30">
                      <td className="py-3 pr-4 font-bold text-[#f5c451]">#{idx + 1}</td>
                      <td className="py-3 pr-4 font-semibold text-white">
                        {row.globalName || row.username}{" "}
                        <span className="text-xs font-normal text-slate-400">
                          (@{row.username})
                        </span>
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs text-slate-400">
                        {row.discordId}
                      </td>
                      <td className="py-3 pr-4 font-extrabold text-sky-300">
                        {row.totalScore} pts
                      </td>
                      <td className="py-3 pr-4 text-emerald-300">{row.wonDays}</td>
                      <td className="py-3 text-slate-300">{row.completedDays}/24</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Day-by-Day Details + Preview Links */}
        <section className="rounded-3xl border border-blue-400/25 bg-[#0b1430]/90 p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-lg font-bold text-white">
              <Users className="h-5 w-5 text-sky-400" />
              Détail jour par jour
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedDay}
                onChange={(e) => setSelectedDay(Number(e.target.value))}
                className="rounded-xl border border-blue-500/35 bg-[#050918] px-3 py-2 text-xs font-semibold text-white"
              >
                {Array.from({ length: 24 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    Jour {d}
                  </option>
                ))}
              </select>

              <Link
                href={`/day/${selectedDay}?preview=1`}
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

          {currentDayGroup && currentDayGroup.entries.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-blue-500/20 text-xs uppercase text-slate-400">
                    <th className="py-3 pr-4">Joueur</th>
                    <th className="py-3 pr-4">Discord ID</th>
                    <th className="py-3 pr-4">Statut</th>
                    <th className="py-3 pr-4">Étape</th>
                    <th className="py-3 pr-4">Score</th>
                    <th className="py-3">Mode</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {currentDayGroup.entries.map((e) => (
                    <tr key={e.discordId} className="hover:bg-blue-950/30">
                      <td className="py-3 pr-4 font-semibold text-white">
                        {e.globalName || e.username}
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs text-slate-400">
                        {e.discordId}
                      </td>
                      <td className="py-3 pr-4">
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
                      </td>
                      <td className="py-3 pr-4 text-slate-300">
                        {e.currentStep}/5
                      </td>
                      <td className="py-3 pr-4 font-bold text-[#f5c451]">
                        {e.score} pt{e.score > 1 ? "s" : ""}
                      </td>
                      <td className="py-3 text-xs text-slate-400">
                        {e.isPractice ? "Rattrapage" : "Classé"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-slate-400">
              Aucune participation enregistrée pour le Jour {selectedDay}.
            </p>
          )}
        </section>
      </main>
    </div>
  );
}
