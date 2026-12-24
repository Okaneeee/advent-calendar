import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, REQUIRE_DISCORD_LOGIN } from "@/lib/auth";
import { getBonusConfig } from "@/lib/config";
import { isBonusKeywordMatch } from "@/lib/matching";
import { prisma } from "@/lib/prisma";
import {
  getAdventYear,
  isBonus3DaysElapsed,
  isBonusUnlocked,
} from "@/lib/time";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ day: string }> }
) {
  const user = await getSessionUser();
  if (!user && REQUIRE_DISCORD_LOGIN) {
    return NextResponse.json({ error: "Connexion Discord requise." }, { status: 401 });
  }

  const { day: dayStr } = await context.params;
  const day = Number(dayStr);
  const bonusConfig = getBonusConfig(day);
  if (!bonusConfig) {
    return NextResponse.json({ error: "Niveau bonus introuvable." }, { status: 404 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    guess?: string;
    preview?: boolean;
  };
  const isAdminPreview = Boolean(user?.isAdmin && body.preview);

  const now = new Date();
  const year = getAdventYear();
  if (!isBonusUnlocked(day, now, year) && !isAdminPreview) {
    return NextResponse.json({ error: "Niveau bonus verrouillé." }, { status: 403 });
  }

  if (!isAdminPreview && isBonus3DaysElapsed(day, now, year)) {
    const solveCount = await prisma.bonusSolve.count({ where: { day } });
    if (solveCount > 0) {
      return NextResponse.json(
        { error: "Ce niveau bonus est terminé (délai de 3 jours écoulé)." },
        { status: 400 }
      );
    }
  }

  const rawGuess = typeof body.guess === "string" ? body.guess.trim() : "";
  if (!rawGuess) {
    return NextResponse.json({ error: "Saisis une réponse." }, { status: 400 });
  }

  const isCorrect = isBonusKeywordMatch(rawGuess, [
    bonusConfig.answer,
    ...(bonusConfig.aliases ?? []),
  ]);

  // Guest mode or Admin Preview: validate without mutating DB or claiming gifts
  if (isAdminPreview || !user) {
    return NextResponse.json({
      isCorrect,
      previewOnly: true,
      claimStatus: "OPEN",
      isHolder: isAdminPreview ? isCorrect : false,
      giftName: bonusConfig.giftName ?? "Discord Nitro",
      revealLabel: isCorrect ? bonusConfig.revealLabel : null,
      proofLink: isCorrect ? (bonusConfig.link ?? null) : null,
    });
  }

  await prisma.bonusAttempt.create({
    data: {
      userId: user.userId,
      day,
      guess: rawGuess.slice(0, 150),
      isCorrect,
    },
  });

  if (!isCorrect) {
    return NextResponse.json({ isCorrect: false });
  }

  const result = await prisma.$transaction(async (tx) => {
    await tx.bonusSolve.upsert({
      where: { userId_day: { userId: user.userId, day } },
      update: {},
      create: { userId: user.userId, day },
    });

    let claim = await tx.bonusClaim.findUnique({ where: { day } });
    if (!claim) {
      claim = await tx.bonusClaim.create({
        data: { day, status: "OPEN" },
      });
    }

    if (claim.status === "OPEN") {
      claim = await tx.bonusClaim.update({
        where: { day },
        data: { status: "PENDING_CHOICE", holderUserId: user.userId },
      });
    }

    return claim;
  });

  return NextResponse.json({
    isCorrect: true,
    claimStatus: result.status,
    isHolder: result.holderUserId === user.userId,
    isClaimedByMe: result.claimedByUserId === user.userId,
    giftName: bonusConfig.giftName ?? "Discord Nitro",
    giftUrl: result.claimedByUserId === user.userId ? bonusConfig.giftUrl : null,
    revealLabel: bonusConfig.revealLabel,
    proofLink: bonusConfig.link ?? null,
  });
}
