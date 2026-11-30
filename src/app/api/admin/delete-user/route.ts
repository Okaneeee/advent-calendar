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
  };
  const userId = typeof body.userId === "string" ? body.userId.trim() : "";

  if (!userId) {
    return NextResponse.json({ error: "userId manquant." }, { status: 400 });
  }

  if (userId === admin.userId) {
    return NextResponse.json(
      { error: "Vous ne pouvez pas supprimer votre propre compte admin." },
      { status: 400 }
    );
  }

  const existing = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, username: true },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Utilisateur introuvable." },
      { status: 404 }
    );
  }

  // Cascade deletes DayProgress & Attempt; session cookie is invalidated automatically
  await prisma.user.delete({ where: { id: userId } });

  return NextResponse.json({ ok: true, deletedUsername: existing.username });
}
