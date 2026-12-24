import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, REQUIRE_DISCORD_LOGIN } from "@/lib/auth";
import { loadBonusConfig, loadDaysConfig } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import {
  getAdventYear,
  getBonusUnlockDate,
  getDayAvailability,
  getDayUnlockDate,
  getDayWindowEndDate,
  getParisNowString,
  isBonus3DaysElapsed,
  isBonusUnlocked,
} from "@/lib/time";

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  const preview = request.nextUrl.searchParams.get("preview") === "1";
  const isAdminPreview = Boolean(user?.isAdmin && preview);

  const now = new Date();
  const adventYear = getAdventYear();
  const daysConfig = loadDaysConfig();

  const progressMap = new Map<
    number,
    {
      currentStep: number;
      status: string;
      score: number;
      isPractice: boolean;
      isInvalidated: boolean;
    }
  >();

  if (user) {
    const rows = await prisma.dayProgress.findMany({
      where: { userId: user.userId },
      select: {
        day: true,
        currentStep: true,
        status: true,
        score: true,
        isPractice: true,
        isInvalidated: true,
      },
    });
    for (const r of rows) {
      progressMap.set(r.day, {
        currentStep: r.currentStep,
        status: r.status,
        score: r.score,
        isPractice: r.isPractice,
        isInvalidated: r.isInvalidated,
      });
    }
  }

  const canAccess = Boolean(user) || !REQUIRE_DISCORD_LOGIN;

  const days = daysConfig.map((d) => {
    const availability = getDayAvailability(d.day, now, adventYear);
    const rawProg = progressMap.get(d.day) ?? null;
    const prog = rawProg
      ? {
          ...rawProg,
          isPractice:
            rawProg.isPractice ||
            (rawProg.status === "IN_PROGRESS" && availability !== "ACTIVE"),
        }
      : null;

    return {
      day: d.day,
      type: d.type,
      answerMode: d.answerMode,
      title: availability !== "LOCKED" || isAdminPreview ? d.title : `Case ${d.day}`,
      availability,
      canPlay: canAccess && (availability !== "LOCKED" || isAdminPreview),
      unlockAt: getDayUnlockDate(d.day, adventYear).toISOString(),
      windowEndAt: getDayWindowEndDate(d.day, adventYear).toISOString(),
      progress: prog,
    };
  });

  const totalScore = Array.from(progressMap.values()).reduce(
    (sum, p) => sum + p.score,
    0
  );
  const completedCount = Array.from(progressMap.values()).filter(
    (p) => p.status === "WON" || p.status === "LOST"
  ).length;

  const bonusConfig = loadBonusConfig();
  const bonusClaims = await prisma.bonusClaim.findMany();
  const bonusSolves = user
    ? await prisma.bonusSolve.findMany({ where: { userId: user.userId } })
    : [];
  const solveCounts = await prisma.bonusSolve.groupBy({
    by: ["day"],
    _count: { _all: true },
  });
  const solveCountMap = new Map(solveCounts.map((s) => [s.day, s._count._all]));

  const bonuses = bonusConfig.map((b) => {
    const unlocked = isBonusUnlocked(b.day, now, adventYear);
    const claim = bonusClaims.find((c) => c.day === b.day);
    const solve = bonusSolves.find((s) => s.day === b.day);
    const expired =
      isBonus3DaysElapsed(b.day, now, adventYear) &&
      (solveCountMap.get(b.day) ?? 0) > 0;
    return {
      day: b.day,
      title: unlocked || isAdminPreview ? b.title : `Bonus ${b.day} déc.`,
      unlocked,
      expired,
      canPlay: canAccess && (unlocked || isAdminPreview),
      unlockAt: getBonusUnlockDate(b.day, adventYear).toISOString(),
      claimStatus: claim?.status ?? "OPEN",
      solvedByUser: Boolean(solve),
      claimedByUser: Boolean(user && claim?.claimedByUserId === user.userId),
    };
  });

  return NextResponse.json({
    user,
    isAdminPreview,
    adventYear,
    parisNow: getParisNowString(now),
    totalScore,
    completedCount,
    days,
    bonuses,
  });
}
