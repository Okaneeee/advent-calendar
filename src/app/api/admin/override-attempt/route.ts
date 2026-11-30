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
  };

  const { userId, day, step } = body;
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

    await tx.attempt.update({
      where: { id: attempt.id },
      data: { isCorrect: true },
    });

    const newScore = calculateScore(step, progress.isPractice);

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
