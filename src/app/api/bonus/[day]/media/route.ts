import fs from "node:fs";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, REQUIRE_DISCORD_LOGIN } from "@/lib/auth";
import { getBonusConfig, getBonusMediaFilePath } from "@/lib/config";
import { getAdventYear, isBonusUnlocked } from "@/lib/time";

const MIME_MAP: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ day: string }> }
) {
  const user = await getSessionUser();
  if (!user && REQUIRE_DISCORD_LOGIN) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { day: dayStr } = await context.params;
  const day = Number(dayStr);
  const bonusConfig = getBonusConfig(day);
  if (!bonusConfig) {
    return NextResponse.json({ error: "Bonus not configured" }, { status: 404 });
  }

  const preview = request.nextUrl.searchParams.get("preview") === "1";
  const isAdminPreview = Boolean(user?.isAdmin && preview);

  if (!isBonusUnlocked(day, new Date(), getAdventYear()) && !isAdminPreview) {
    return NextResponse.json({ error: "Bonus locked" }, { status: 403 });
  }

  const ext = bonusConfig.media.extension.toLowerCase();
  const filePath = getBonusMediaFilePath(day, ext);

  if (!fs.existsSync(filePath)) {
    return NextResponse.json(
      { error: "Bonus image not generated yet. Run npm run prepare-media." },
      { status: 404 }
    );
  }

  const buffer = fs.readFileSync(filePath);
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": MIME_MAP[ext] ?? "image/png",
      "Cache-Control": "no-store, no-cache, must-revalidate, private",
      "Content-Disposition": "inline",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
