import { NextResponse } from "next/server";
import { getSessionUser, isAdminDiscordId } from "@/lib/auth";
import { loadDaysConfig } from "@/lib/config";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const user = await getSessionUser();
  if (!user || !user.isAdmin) {
    return NextResponse.json({ error: "Accès refusé (Admin uniquement)." }, { status: 403 });
  }

  const users = await prisma.user.findMany({
    include: {
      progress: {
        orderBy: { day: "asc" },
      },
      attempts: {
        orderBy: [{ day: "asc" }, { step: "asc" }],
      },
    },
  });

  const globalLeaderboard = users
    .map((u) => {
      const totalScore = u.progress.reduce((sum, p) => sum + p.score, 0);
      const completedDays = u.progress.filter(
        (p) => p.status === "WON" || p.status === "LOST"
      ).length;
      const wonDays = u.progress.filter((p) => p.status === "WON").length;
      const lastSolvedAt = u.progress.reduce<Date | null>((latest, p) => {
        if (!p.solvedAt) return latest;
        if (!latest || p.solvedAt > latest) return p.solvedAt;
        return latest;
      }, null);

      return {
        userId: u.id,
        discordId: u.discordId,
        username: u.username,
        globalName: u.globalName,
        avatar: u.avatar,
        isAdmin: isAdminDiscordId(u.discordId),
        totalScore,
        completedDays,
        wonDays,
        lastSolvedAt: lastSolvedAt ? lastSolvedAt.toISOString() : null,
      };
    })
    .sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      if (b.wonDays !== a.wonDays) return b.wonDays - a.wonDays;
      if (a.lastSolvedAt && b.lastSolvedAt) {
        return a.lastSolvedAt.localeCompare(b.lastSolvedAt);
      }
      return a.username.localeCompare(b.username);
    });

  const daysConfig = loadDaysConfig();
  const byDay = daysConfig.map((dc) => {
    const entries = users
      .map((u) => {
        const p = u.progress.find((item) => item.day === dc.day);
        if (!p) return null;
        const userAttempts = u.attempts
          .filter((a) => a.day === dc.day)
          .map((a) => ({
            step: a.step,
            guess: a.guess,
            isSkip: a.isSkip,
            isCorrect: a.isCorrect,
            createdAt: a.createdAt.toISOString(),
          }));

        return {
          userId: u.id,
          discordId: u.discordId,
          username: u.username,
          globalName: u.globalName,
          avatar: u.avatar,
          isAdmin: isAdminDiscordId(u.discordId),
          currentStep: p.currentStep,
          status: p.status,
          score: p.score,
          isPractice: p.isPractice,
          startedAt: p.createdAt.toISOString(),
          solvedAt: p.solvedAt ? p.solvedAt.toISOString() : null,
          attempts: userAttempts,
        };
      })
      .filter((e): e is NonNullable<typeof e> => e !== null)
      .sort((a, b) => b.score - a.score || a.currentStep - b.currentStep);

    return {
      day: dc.day,
      title: dc.title,
      type: dc.type,
      answerMode: dc.answerMode,
      entries,
    };
  });

  return NextResponse.json({
    globalLeaderboard,
    byDay,
  });
}
