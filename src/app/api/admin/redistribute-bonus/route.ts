import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getBonusConfig } from "@/lib/config";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const admin = await getSessionUser();
  if (!admin || !admin.isAdmin) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as { day?: number };
  const day = body.day;

  if (typeof day !== "number" || !getBonusConfig(day)) {
    return NextResponse.json({ error: "Jour bonus invalide." }, { status: 400 });
  }

  const result = await prisma.$transaction(async (tx) => {
    const claim = await tx.bonusClaim.findUnique({ where: { day } });
    if (!claim) {
      return { status: "OPEN", assignedToNext: false };
    }

    const previousUserIds = [claim.claimedByUserId, claim.holderUserId].filter(
      (id): id is string => Boolean(id)
    );

    if (previousUserIds.length > 0) {
      await tx.bonusSolve.updateMany({
        where: { day, userId: { in: previousUserIds } },
        data: { passed: true },
      });
    }

    const nextWinner = await tx.bonusSolve.findFirst({
      where: { day, passed: false },
      orderBy: { solvedAt: "asc" },
    });

    const updated = await tx.bonusClaim.update({
      where: { day },
      data: nextWinner
        ? {
            status: "PENDING_CHOICE",
            holderUserId: nextWinner.userId,
            claimedByUserId: null,
            claimedAt: null,
          }
        : {
            status: "OPEN",
            holderUserId: null,
            claimedByUserId: null,
            claimedAt: null,
          },
    });

    return {
      status: updated.status,
      assignedToNext: Boolean(nextWinner),
    };
  });

  return NextResponse.json({
    ok: true,
    claimStatus: result.status,
    assignedToNext: result.assignedToNext,
  });
}
