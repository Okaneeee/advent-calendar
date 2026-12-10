import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDayConfig } from "@/lib/config";
import { calculateScore } from "@/lib/game";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const admin = await getSessionUser();
  if (!admin || !admin.isAdmin) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    userId?: string;
    day?: number;
    step?: number;
    revert?: boolean;
  };

  const { userId, day, step, revert } = body;
  if (
    typeof userId !== "string" ||
    !userId ||
    typeof day !== "number" ||
    !Number.isInteger(day) ||
    day < 1 ||
    day > 24 ||
    typeof step !== "number" ||
    !Number.isInteger(step) ||
    step < 1 ||
    step > 5
  ) {
    return NextResponse.json({ error: "Paramètres invalides." }, { status: 400 });
  }

  const dayConfig = getDayConfig(day);
  if (!dayConfig || dayConfig.answerMode !== "free-text") {
    return NextResponse.json(
      { error: "La validation manuelle est réservée aux jours en mode free-text." },
      { status: 400 }
    );
  }

  const result = await prisma.$transaction(async (tx) => {
    const progress = await tx.dayProgress.findUnique({
      where: { userId_day: { userId, day } },
    });

    if (!progress) {
      return { error: "Progression introuvable pour ce joueur.", status: 404 as const };
    }

    const attempt = await tx.attempt.findFirst({
      where: { userId, day, step },
    });

    if (!attempt || attempt.isSkip) {
      return {
        error: "Aucune réponse valide trouvée pour cette étape.",
        status: 404 as const,
      };
    }

    if (revert) {
      await tx.attempt.update({
        where: { id: attempt.id },
        data: { isCorrect: false },
      });

      const allAttempts = await tx.attempt.findMany({
        where: { userId, day },
        orderBy: { step: "asc" },
      });

      const stillWon = allAttempts.find((a) => a.isCorrect);
      if (stillWon) {
        const score = progress.isInvalidated
          ? 0
          : calculateScore(stillWon.step, progress.isPractice);
        const updatedProgress = await tx.dayProgress.update({
          where: { id: progress.id },
          data: { status: "WON", currentStep: stillWon.step, score },
        });
        return { status: 200 as const, progress: updatedProgress };
      }

      const maxStep = allAttempts.reduce((m, a) => Math.max(m, a.step), 0);
      const isLost = maxStep >= 5;
      const updatedProgress = await tx.dayProgress.update({
        where: { id: progress.id },
        data: {
          status: isLost ? "LOST" : "IN_PROGRESS",
          currentStep: isLost ? 5 : Math.min(5, maxStep + 1),
          score: 0,
          solvedAt: isLost ? (progress.solvedAt ?? new Date()) : null,
        },
      });
      return { status: 200 as const, progress: updatedProgress };
    }

    await tx.attempt.update({
      where: { id: attempt.id },
      data: { isCorrect: true },
    });

    const newScore = progress.isInvalidated
      ? 0
      : calculateScore(step, progress.isPractice);

    const updatedProgress = await tx.dayProgress.update({
      where: { id: progress.id },
      data: {
        status: "WON",
        currentStep: step,
        score: newScore,
        solvedAt: progress.solvedAt ?? new Date(),
      },
    });

    return { status: 200 as const, progress: updatedProgress };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ ok: true, progress: result.progress });
}
