import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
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
    invalidate?: boolean;
    reason?: string;
  };

  const userId = typeof body.userId === "string" ? body.userId.trim() : "";
  const day = body.day;
  const invalidate = Boolean(body.invalidate);
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";

  if (
    !userId ||
    typeof day !== "number" ||
    !Number.isInteger(day) ||
    day < 1 ||
    day > 24
  ) {
    return NextResponse.json({ error: "Paramètres invalides." }, { status: 400 });
  }

  if (invalidate && !reason) {
    return NextResponse.json(
      { error: "Un motif est requis pour invalider une participation." },
      { status: 400 }
    );
  }

  const progress = await prisma.dayProgress.findUnique({
    where: { userId_day: { userId, day } },
  });

  if (!progress) {
    return NextResponse.json(
      { error: "Participation introuvable pour ce joueur." },
      { status: 404 }
    );
  }

  if (invalidate) {
    const updated = await prisma.dayProgress.update({
      where: { id: progress.id },
      data: {
        isInvalidated: true,
        invalidationReason: reason.slice(0, 300),
        score: 0,
      },
    });
    return NextResponse.json({ ok: true, progress: updated });
  }

  // Revalidate: restore score if the day was WON
  const restoredScore =
    progress.status === "WON"
      ? calculateScore(progress.currentStep, progress.isPractice)
      : 0;

  const updated = await prisma.dayProgress.update({
    where: { id: progress.id },
    data: {
      isInvalidated: false,
      invalidationReason: null,
      score: restoredScore,
    },
  });

  return NextResponse.json({ ok: true, progress: updated });
}
