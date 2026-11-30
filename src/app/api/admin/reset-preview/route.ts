import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user || !user.isAdmin) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as { day?: number };
  const day = body.day;

  if (typeof day === "number" && Number.isInteger(day) && day >= 1 && day <= 24) {
    await prisma.attempt.deleteMany({ where: { userId: user.userId, day } });
    await prisma.dayProgress.deleteMany({ where: { userId: user.userId, day } });
    return NextResponse.json({ ok: true, resetDay: day });
  }

  return NextResponse.json({ error: "Numéro de jour invalide." }, { status: 400 });
}
