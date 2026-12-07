import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getBonusConfig } from "@/lib/config";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const admin = await getSessionUser();
  if (!admin || !admin.isAdmin) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    attemptId?: string;
  };
  const attemptId =
    typeof body.attemptId === "string" ? body.attemptId.trim() : "";

  if (!attemptId) {
    return NextResponse.json({ error: "attemptId manquant." }, { status: 400 });
  }

  const result = await prisma.$transaction(async (tx) => {
    const attempt = await tx.bonusAttempt.findUnique({
      where: { id: attemptId },
    });

    if (!attempt) {
      return { error: "Tentative introuvable.", status: 404 as const };
    }

    const bonusConfig = getBonusConfig(attempt.day);
    if (!bonusConfig) {
      return { error: "Bonus non configuré.", status: 404 as const };
    }

    await tx.bonusAttempt.update({
      where: { id: attempt.id },
      data: { isCorrect: true },
    });

    await tx.bonusSolve.upsert({
      where: {
        userId_day: { userId: attempt.userId, day: attempt.day },
      },
      update: {},
      create: {
        userId: attempt.userId,
        day: attempt.day,
      },
    });

    let claim = await tx.bonusClaim.findUnique({
      where: { day: attempt.day },
    });
    if (!claim) {
      claim = await tx.bonusClaim.create({
        data: { day: attempt.day, status: "OPEN" },
      });
    }

    if (claim.status === "OPEN") {
      claim = await tx.bonusClaim.update({
        where: { day: attempt.day },
        data: {
          status: "PENDING_CHOICE",
          holderUserId: attempt.userId,
        },
      });
    }

    return { status: 200 as const, claim };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ ok: true, claimStatus: result.claim.status });
}
