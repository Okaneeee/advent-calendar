import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, REQUIRE_DISCORD_LOGIN } from "@/lib/auth";
import { getDayConfig, loadSongsConfig } from "@/lib/config";
import { calculateScore, validateDayGuess } from "@/lib/game";
import { prisma } from "@/lib/prisma";
import { getAdventYear, getDayAvailability } from "@/lib/time";

export async function POST(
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

  const body = (await request.json().catch(() => ({}))) as {
    guess?: string;
    skip?: boolean;
    preview?: boolean;
    previewStep?: number;
  };

  const isAdminPreview = Boolean(user?.isAdmin && body.preview);
  const now = new Date();
  const availability = getDayAvailability(day, now, getAdventYear());

  if (availability === "LOCKED" && !isAdminPreview) {
    return NextResponse.json(
      { error: "Cette case n'est pas encore débloquée." },
      { status: 403 }
    );
  }

  const isSkip = Boolean(body.skip);
  const rawGuess = typeof body.guess === "string" ? body.guess.trim() : "";

  if (!isSkip && !rawGuess) {
    return NextResponse.json(
      { error: "Saisis une réponse ou passe à l'indice suivant." },
      { status: 400 }
    );
  }

  if (!isSkip && dayConfig.answerMode === "autocomplete") {
    const validIds = new Set(loadSongsConfig().map((s) => s.id));
    if (!validIds.has(rawGuess)) {
      return NextResponse.json(
        { error: "Sélectionne une chanson dans la liste proposée." },
        { status: 400 }
      );
    }
  }

  // Guest mode or Admin Preview: validate without writing to SQLite
  if (isAdminPreview || !user) {
    const step =
      typeof body.previewStep === "number" &&
      body.previewStep >= 1 &&
      body.previewStep <= 5
        ? body.previewStep
        : 1;
    const isCorrect = isSkip ? false : validateDayGuess(dayConfig, rawGuess);
    const nextStatus = isCorrect ? "WON" : step >= 5 ? "LOST" : "IN_PROGRESS";
    const isFinished = nextStatus !== "IN_PROGRESS";

    return NextResponse.json({
      isCorrect,
      previewOnly: true,
      progress: {
        currentStep: isFinished ? step : step + 1,
        status: nextStatus,
        score: 0,
        isPractice: true,
        solvedAt: isFinished ? now.toISOString() : null,
      },
      revealLabel: isFinished ? dayConfig.revealLabel : null,
    });
  }

  const result = await prisma.$transaction(async (tx) => {
    let progress = await tx.dayProgress.findUnique({
      where: { userId_day: { userId: user.userId, day } },
    });

    if (!progress) {
      progress = await tx.dayProgress.create({
        data: {
          userId: user.userId,
          day,
          currentStep: 1,
          status: "IN_PROGRESS",
          score: 0,
          isPractice: availability !== "ACTIVE",
        },
      });
    }

    if (progress.isInvalidated) {
      return {
        error: "Ta participation pour ce jour a été invalidée par un administrateur.",
        status: 403 as const,
      };
    }

    if (progress.status !== "IN_PROGRESS") {
      return { error: "Ce jour est déjà terminé.", status: 400 as const };
    }

    if (!isSkip && dayConfig.answerMode === "autocomplete") {
      const alreadyTried = await tx.attempt.findFirst({
        where: { userId: user.userId, day, guess: rawGuess, isSkip: false },
        select: { id: true },
      });
      if (alreadyTried) {
        return { error: "Tu as déjà proposé cette chanson.", status: 400 as const };
      }
    }

    const step = progress.currentStep;
    const isPractice = progress.isPractice || availability !== "ACTIVE";
    const isCorrect = isSkip ? false : validateDayGuess(dayConfig, rawGuess);

    await tx.attempt.create({
      data: {
        userId: user.userId,
        day,
        step,
        guess: isSkip ? "[SKIP]" : rawGuess.slice(0, 150),
        isSkip,
        isCorrect,
      },
    });

    let updatedProgress;
    if (isCorrect) {
      const score = calculateScore(step, isPractice);
      updatedProgress = await tx.dayProgress.update({
        where: { id: progress.id },
        data: {
          status: "WON",
          score,
          isPractice,
          solvedAt: now,
        },
      });
    } else if (step >= 5) {
      updatedProgress = await tx.dayProgress.update({
        where: { id: progress.id },
        data: {
          status: "LOST",
          score: 0,
          isPractice,
          solvedAt: now,
        },
      });
    } else {
      updatedProgress = await tx.dayProgress.update({
        where: { id: progress.id },
        data: {
          currentStep: step + 1,
          isPractice,
        },
      });
    }

    const attempts = await tx.attempt.findMany({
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

    return {
      status: 200 as const,
      isCorrect,
      progress: updatedProgress,
      attempts,
    };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  const isFinished =
    result.progress.status === "WON" || result.progress.status === "LOST";

  return NextResponse.json({
    isCorrect: result.isCorrect,
    progress: {
      currentStep: result.progress.currentStep,
      status: result.progress.status,
      score: result.progress.score,
      isPractice: result.progress.isPractice,
      isInvalidated: result.progress.isInvalidated,
      invalidationReason: result.progress.invalidationReason,
      solvedAt: result.progress.solvedAt,
    },
    attempts: result.attempts,
    revealLabel: isFinished ? dayConfig.revealLabel : null,
  });
}
