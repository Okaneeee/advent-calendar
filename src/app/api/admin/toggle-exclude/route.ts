import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const admin = await getSessionUser();
  if (!admin || !admin.isAdmin) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    userId?: string;
    isExcluded?: boolean;
  };

  const userId = typeof body.userId === "string" ? body.userId.trim() : "";
  const isExcluded = Boolean(body.isExcluded);

  if (!userId) {
    return NextResponse.json({ error: "userId manquant." }, { status: 400 });
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: { isExcluded },
    select: { id: true, username: true, isExcluded: true },
  });

  return NextResponse.json({ ok: true, user: updated });
}
