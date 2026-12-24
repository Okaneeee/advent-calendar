import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, REQUIRE_DISCORD_LOGIN } from "@/lib/auth";
import { getDayConfig, loadSongsConfig } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import { getAdventYear, getDayAvailability } from "@/lib/time";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ day: string }> }
) {
  const user = await getSessionUser();
  if (!user && REQUIRE_DISCORD_LOGIN) {
    return NextResponse.json(
      { error: "Connexion Discord requise pour jouer." },
      { status: 401 }
    );
  }

  const { day: dayStr } = await context.params;
  const day = Number(dayStr);
  if (!Number.isInteger(day) || day < 1 || day > 24) {
    return NextResponse.json({ error: "Jour invalide." }, { status: 400 });
  }

  const dayConfig = getDayConfig(day);
  if (!dayConfig) {
    return NextResponse.json({ error: "Configuration du jour introuvable." }, { status: 404 });
  }

  const preview = request.nextUrl.searchParams.get("preview") === "1";
  const isAdminPreview = Boolean(user?.isAdmin && preview);

  const now = new Date();
  const availability = getDayAvailability(day, now, getAdventYear());

  if (availability === "LOCKED" && !isAdminPreview) {
    return NextResponse.json(
      { error: "Cette case n'est pas encore débloquée (1h00 heure de Paris)." },
      { status: 403 }
    );
  }

  const songs =
    dayConfig.answerMode === "autocomplete"
      ? loadSongsConfig().map((s) => ({
          id: s.id,
          title: s.title,
          aliases: s.aliases,
        }))
      : [];

  // Guest mode or Admin Preview: return stateless initial state without writing to SQLite
  if (isAdminPreview || !user) {
    return NextResponse.json({
      day: dayConfig.day,
      type: dayConfig.type,
      answerMode: dayConfig.answerMode,
      title: dayConfig.title,
      prompt: dayConfig.prompt,
      availability,
      isAdminPreview,
      isGuest: !user,
      progress: {
        currentStep: 1,
        status: "IN_PROGRESS",
        score: 0,
        isPractice: true,
        solvedAt: null,
      },
      attempts: [],
      songs,
      revealLabel: null,
    });
  }

  let progress = await prisma.dayProgress.findUnique({
    where: {
      userId_day: { userId: user.userId, day },
    },
  });

  if (!progress) {
    progress = await prisma.dayProgress.create({
      data: {
        userId: user.userId,
        day,
        currentStep: 1,
        status: "IN_PROGRESS",
        score: 0,
        isPractice: availability !== "ACTIVE",
      },
    });
  } else if (
    progress.status === "IN_PROGRESS" &&
    availability !== "ACTIVE" &&
    !progress.isPractice
  ) {
    // Window expired while in progress -> switch to practice mode
    progress = await prisma.dayProgress.update({
      where: { id: progress.id },
      data: { isPractice: true },
    });
  }

  const attempts = await prisma.attempt.findMany({
    where: { userId: user.userId, day },
    orderBy: { step: "asc" },
    select: {
      step: true,
      guess: true,
      isSkip: true,
      isCorrect: true,
      createdAt: true,
    },
  });

  const isFinished = progress.status === "WON" || progress.status === "LOST";

  return NextResponse.json({
    day: dayConfig.day,
    type: dayConfig.type,
    answerMode: dayConfig.answerMode,
    title: dayConfig.title,
    prompt: dayConfig.prompt,
    availability,
    isAdminPreview,
    progress: {
      currentStep: progress.currentStep,
      status: progress.status,
      score: progress.score,
      isPractice: progress.isPractice,
      isInvalidated: progress.isInvalidated,
      invalidationReason: progress.invalidationReason,
      solvedAt: progress.solvedAt,
    },
    attempts,
    songs,
    // Only reveal the answer after the day is completed!
    revealLabel: isFinished ? dayConfig.revealLabel : null,
  });
}
