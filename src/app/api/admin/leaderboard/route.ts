import { NextResponse } from "next/server";
import { getSessionUser, isAdminDiscordId } from "@/lib/auth";
import { loadBonusConfig, loadDaysConfig } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import { getAdventYear, getDayAvailability } from "@/lib/time";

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
      bonusAttempts: {
        orderBy: [{ day: "asc" }, { createdAt: "asc" }],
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
        isExcluded: u.isExcluded,
        totalScore,
        completedDays,
        wonDays,
        lastSolvedAt: lastSolvedAt ? lastSolvedAt.toISOString() : null,
      };
    })
    .sort((a, b) => {
      if (a.isExcluded !== b.isExcluded) return a.isExcluded ? 1 : -1;
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      if (b.wonDays !== a.wonDays) return b.wonDays - a.wonDays;
      if (a.lastSolvedAt && b.lastSolvedAt) {
        return a.lastSolvedAt.localeCompare(b.lastSolvedAt);
      }
      return a.username.localeCompare(b.username);
    });

  let rankCounter = 0;
  const rankedLeaderboard = globalLeaderboard.map((row) => ({
    ...row,
    rank: row.isExcluded ? null : ++rankCounter,
  }));

  const now = new Date();
  const adventYear = getAdventYear();
  const daysConfig = loadDaysConfig();
  const byDay = daysConfig.map((dc) => {
    const availability = getDayAvailability(dc.day, now, adventYear);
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

        const effectiveIsPractice =
          p.isPractice || (p.status === "IN_PROGRESS" && availability !== "ACTIVE");

        return {
          userId: u.id,
          discordId: u.discordId,
          username: u.username,
          globalName: u.globalName,
          avatar: u.avatar,
          isAdmin: isAdminDiscordId(u.discordId),
          isExcluded: u.isExcluded,
          currentStep: p.currentStep,
          status: p.status,
          score: p.score,
          isPractice: effectiveIsPractice,
          isInvalidated: p.isInvalidated,
          invalidationReason: p.invalidationReason,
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

  const bonusConfig = loadBonusConfig();
  const bonusClaims = await prisma.bonusClaim.findMany();
  const bonusSolves = await prisma.bonusSolve.findMany();

  const bonuses = bonusConfig.map((bc) => {
    const claim = bonusClaims.find((c) => c.day === bc.day);
    const entries = users
      .map((u) => {
        const userBonusAttempts = u.bonusAttempts.filter((a) => a.day === bc.day);
        const solve = bonusSolves.find(
          (s) => s.userId === u.id && s.day === bc.day
        );
        if (userBonusAttempts.length === 0 && !solve) return null;

        return {
          userId: u.id,
          discordId: u.discordId,
          username: u.username,
          globalName: u.globalName,
          avatar: u.avatar,
          isAdmin: isAdminDiscordId(u.discordId),
          solved: Boolean(solve),
          passed: Boolean(solve?.passed),
          isHolder: Boolean(claim && claim.holderUserId === u.id),
          isClaimedByMe: Boolean(claim && claim.claimedByUserId === u.id),
          attempts: userBonusAttempts.map((a) => ({
            id: a.id,
            guess: a.guess,
            isCorrect: a.isCorrect,
            createdAt: a.createdAt.toISOString(),
          })),
        };
      })
      .filter((e): e is NonNullable<typeof e> => e !== null)
      .sort((a, b) => Number(b.solved) - Number(a.solved));

    return {
      day: bc.day,
      title: bc.title,
      claimStatus: claim?.status ?? "OPEN",
      entries,
    };
  });

  return NextResponse.json({
    globalLeaderboard: rankedLeaderboard,
    byDay,
    bonuses,
  });
}
