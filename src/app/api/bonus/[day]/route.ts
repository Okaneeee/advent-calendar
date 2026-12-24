import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, REQUIRE_DISCORD_LOGIN } from "@/lib/auth";
import { getBonusConfig } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import {
  getAdventYear,
  getBonusHintUnlockDate,
  isBonus3DaysElapsed,
  isBonusUnlocked,
} from "@/lib/time";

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
  const bonusConfig = getBonusConfig(day);
  if (!bonusConfig) {
    return NextResponse.json({ error: "Niveau bonus introuvable." }, { status: 404 });
  }

  const preview = request.nextUrl.searchParams.get("preview") === "1";
  const isAdminPreview = Boolean(user?.isAdmin && preview);

  const now = new Date();
  const year = getAdventYear();
  const unlocked = isBonusUnlocked(day, now, year);

  if (!unlocked && !isAdminPreview) {
    return NextResponse.json(
      { error: `Ce niveau bonus ouvre le ${day} décembre à 18h30 (Paris).` },
      { status: 403 }
    );
  }

  let claim = await prisma.bonusClaim.findUnique({ where: { day } });
  const solve = user
    ? await prisma.bonusSolve.findUnique({
        where: { userId_day: { userId: user.userId, day } },
      })
    : null;

  // If gift is OPEN and someone already solved it without passing, promote earliest solver
  if (claim && claim.status === "OPEN" && solve && !solve.passed) {
    const nextWinner = await prisma.bonusSolve.findFirst({
      where: { day, passed: false },
      orderBy: { solvedAt: "asc" },
    });
    if (nextWinner) {
      claim = await prisma.bonusClaim.update({
        where: { day },
        data: { status: "PENDING_CHOICE", holderUserId: nextWinner.userId },
      });
    }
  }
  const solveCount = await prisma.bonusSolve.count({ where: { day } });
  const expired =
    isBonus3DaysElapsed(day, now, year) && solveCount > 0;

  const hints = bonusConfig.hints.map((h) => {
    const unlockDate = getBonusHintUnlockDate(day, h.time, year);
    const hintUnlocked =
      isAdminPreview ||
      expired ||
      now.getTime() >= unlockDate.getTime();
    return {
      time: h.time,
      unlockAt: unlockDate.toISOString(),
      unlocked: hintUnlocked,
      text: hintUnlocked ? h.text : null,
    };
  });

  const isClaimedByMe = Boolean(
    user && claim && claim.claimedByUserId === user.userId
  );
  const canSeeAnswer = Boolean(solve) || expired;

  return NextResponse.json({
    day: bonusConfig.day,
    title: bonusConfig.title,
    prompt: bonusConfig.prompt,
    isAdminPreview,
    expired,
    hints,
    solved: Boolean(solve),
    passed: Boolean(solve?.passed),
    claimStatus: claim?.status ?? "OPEN",
    isHolder: Boolean(user && claim && claim.holderUserId === user.userId),
    isClaimedByMe,
    giftName: bonusConfig.giftName ?? "Discord Nitro",
    giftUrl: isClaimedByMe ? bonusConfig.giftUrl : null,
    revealLabel: canSeeAnswer ? bonusConfig.revealLabel : null,
    proofLink: canSeeAnswer ? (bonusConfig.link ?? null) : null,
  });
}
