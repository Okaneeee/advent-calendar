import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function escapeCsv(val: string | number | boolean | null | undefined): string {
  const str = val === null || val === undefined ? "" : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user || !user.isAdmin) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }

  const type = request.nextUrl.searchParams.get("type") ?? "global";
  const dayParam = Number(request.nextUrl.searchParams.get("day"));

  const users = await prisma.user.findMany({
    include: { progress: true },
  });

  let csv = "";
  let filename = "ado-advent-leaderboard.csv";

  if (type === "day" && Number.isInteger(dayParam) && dayParam >= 1 && dayParam <= 24) {
    filename = `ado-advent-day-${String(dayParam).padStart(2, "0")}.csv`;
    const headers = [
      "Jour",
      "Discord ID",
      "Pseudo",
      "Nom affiché",
      "Statut",
      "Étape atteinte",
      "Score",
      "Mode Rattrapage",
      "Résolu le",
    ];
    const rows = users
      .map((u) => {
        const p = u.progress.find((item) => item.day === dayParam);
        if (!p) return null;
        return [
          dayParam,
          u.discordId,
          u.username,
          u.globalName ?? "",
          p.status,
          p.currentStep,
          p.score,
          p.isPractice ? "Oui" : "Non",
          p.solvedAt ? p.solvedAt.toISOString() : "",
        ];
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);

    csv = [headers, ...rows]
      .map((row) => row.map(escapeCsv).join(","))
      .join("\r\n");
  } else {
    const headers = [
      "Rang",
      "Discord ID",
      "Pseudo",
      "Nom affiché",
      "Score Total",
      "Jours Complétés",
      "Jours Réussis",
    ];
    const ranked = users
      .map((u) => ({
        discordId: u.discordId,
        username: u.username,
        globalName: u.globalName ?? "",
        isExcluded: u.isExcluded,
        totalScore: u.progress.reduce((s, p) => s + p.score, 0),
        completedDays: u.progress.filter(
          (p) => p.status === "WON" || p.status === "LOST"
        ).length,
        wonDays: u.progress.filter((p) => p.status === "WON").length,
      }))
      .sort((a, b) => {
        if (a.isExcluded !== b.isExcluded) return a.isExcluded ? 1 : -1;
        return b.totalScore - a.totalScore || b.wonDays - a.wonDays;
      });

    let rank = 0;
    const rows = ranked.map((r) => [
      r.isExcluded ? "Hors classement" : ++rank,
      r.discordId,
      r.username,
      r.globalName,
      r.totalScore,
      r.completedDays,
      r.wonDays,
    ]);

    csv = [headers, ...rows]
      .map((row) => row.map(escapeCsv).join(","))
      .join("\r\n");
  }

  // Add UTF-8 BOM for clean Excel compatibility
  const bom = "\uFEFF";
  return new NextResponse(bom + csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
