import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { loadDaysConfig } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import {
  getAdventYear,
  getDayAvailability,
  getDayUnlockDate,
  getDayWindowEndDate,
  getParisNowString,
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
      },
    });
    for (const r of rows) {
      progressMap.set(r.day, {
        currentStep: r.currentStep,
        status: r.status,
        score: r.score,
        isPractice: r.isPractice,
      });
    }
  }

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
      canPlay: Boolean(user) && (availability !== "LOCKED" || isAdminPreview),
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

  return NextResponse.json({
    user,
    isAdminPreview,
    adventYear,
    parisNow: getParisNowString(now),
    totalScore,
    completedCount,
    days,
  });
}
