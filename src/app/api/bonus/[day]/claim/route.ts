import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getBonusConfig } from "@/lib/config";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ day: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  const { day: dayStr } = await context.params;
  const day = Number(dayStr);
  const bonusConfig = getBonusConfig(day);
  if (!bonusConfig) {
    return NextResponse.json({ error: "Niveau bonus introuvable." }, { status: 404 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    action?: "claim" | "pass";
  };

  if (body.action !== "claim" && body.action !== "pass") {
    return NextResponse.json({ error: "Action invalide." }, { status: 400 });
  }

  const result = await prisma.$transaction(async (tx) => {
    const claim = await tx.bonusClaim.findUnique({ where: { day } });
    if (
      !claim ||
      claim.status !== "PENDING_CHOICE" ||
      claim.holderUserId !== user.userId
    ) {
      return {
        error: "Tu n'es pas le détenteur actuel du cadeau.",
        status: 403 as const,
      };
    }

    if (body.action === "claim") {
      await tx.bonusClaim.update({
        where: { day },
        data: {
          status: "CLAIMED",
          claimedByUserId: user.userId,
          holderUserId: null,
          claimedAt: new Date(),
        },
      });
      return {
        status: 200 as const,
        claimStatus: "CLAIMED",
        giftUrl: bonusConfig.giftUrl,
      };
    }

    // Pass the gift to the next solver in queue (if any), otherwise reopen
    await tx.bonusSolve.updateMany({
      where: { userId: user.userId, day },
      data: { passed: true },
    });

    const nextWinner = await tx.bonusSolve.findFirst({
      where: {
        day,
        passed: false,
        userId: { not: user.userId },
      },
      orderBy: { solvedAt: "asc" },
    });

    await tx.bonusClaim.update({
      where: { day },
      data: nextWinner
        ? {
            status: "PENDING_CHOICE",
            holderUserId: nextWinner.userId,
          }
        : {
            status: "OPEN",
            holderUserId: null,
          },
    });

    return {
      status: 200 as const,
      claimStatus: nextWinner ? "PENDING_CHOICE" : "OPEN",
      giftUrl: null,
    };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    ok: true,
    claimStatus: result.claimStatus,
    giftUrl: result.giftUrl,
  });
}
