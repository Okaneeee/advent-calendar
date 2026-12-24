import fs from "node:fs";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, REQUIRE_DISCORD_LOGIN } from "@/lib/auth";
import { getDayConfig, getMediaFilePath } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import { getAdventYear, getDayAvailability } from "@/lib/time";

const MIME_MAP: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  m4a: "audio/mp4",
  mp4: "video/mp4",
  webm: "video/webm",
};

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ day: string; step: string }> }
) {
  // Require Discord login only when REQUIRE_DISCORD_LOGIN is enabled
  const user = await getSessionUser();
  if (!user && REQUIRE_DISCORD_LOGIN) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { day: dayStr, step: stepStr } = await context.params;
  const day = Number(dayStr);
  if (!Number.isInteger(day) || day < 1 || day > 24) {
    return NextResponse.json({ error: "Invalid day" }, { status: 400 });
  }

  const isReveal = stepStr === "reveal";
  const stepNum = isReveal ? 6 : Number(stepStr);
  if (!isReveal && (!Number.isInteger(stepNum) || stepNum < 1 || stepNum > 5)) {
    return NextResponse.json({ error: "Invalid step" }, { status: 400 });
  }

  const dayConfig = getDayConfig(day);
  if (!dayConfig) {
    return NextResponse.json({ error: "Day not configured" }, { status: 404 });
  }

  // Verify day is unlocked (or Admin preview mode)
  const preview = request.nextUrl.searchParams.get("preview") === "1";
  const isAdminPreview = Boolean(user?.isAdmin && preview);
  const availability = getDayAvailability(day, new Date(), getAdventYear());

  if (availability === "LOCKED" && !isAdminPreview) {
    return NextResponse.json({ error: "Day locked" }, { status: 403 });
  }

  // For logged-in non-admin users, enforce step-by-step progression stored in DB
  if (!isAdminPreview && user) {
    const progress = await prisma.dayProgress.findUnique({
      where: { userId_day: { userId: user.userId, day } },
      select: { currentStep: true, status: true },
    });

    const isFinished = progress?.status === "WON" || progress?.status === "LOST";

    if (isReveal) {
      if (!isFinished) {
        return NextResponse.json({ error: "Reveal not unlocked yet" }, { status: 403 });
      }
    } else {
      const unlockedStep = progress?.currentStep ?? 1;
      if (!isFinished && stepNum > unlockedStep) {
        return NextResponse.json({ error: "Step not unlocked yet" }, { status: 403 });
      }
    }
  }

  // Serve the pre-generated media file from private storage
  const ext = dayConfig.media.extension.toLowerCase();
  const filePath = getMediaFilePath(day, isReveal ? "reveal" : stepNum, ext);

  if (!fs.existsSync(filePath)) {
    return NextResponse.json(
      { error: "Media file not generated yet. Run npm run prepare-media." },
      { status: 404 }
    );
  }

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const contentType = MIME_MAP[ext] ?? "application/octet-stream";

  const baseHeaders: Record<string, string> = {
    "Content-Type": contentType,
    "Cache-Control": "no-store, no-cache, must-revalidate, private",
    "Content-Disposition": "inline",
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
  };

  const rangeHeader = request.headers.get("range");
  if (rangeHeader) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
    if (match) {
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(Number(match[2]), fileSize - 1) : fileSize - 1;

      if (start >= fileSize || end < start) {
        return new NextResponse(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${fileSize}` },
        });
      }

      const chunkSize = end - start + 1;
      const stream = fs.createReadStream(filePath, { start, end });
      const webStream = new ReadableStream({
        start(controller) {
          stream.on("data", (chunk) => controller.enqueue(chunk));
          stream.on("end", () => controller.close());
          stream.on("error", (err) => controller.error(err));
        },
        cancel() {
          stream.destroy();
        },
      });

      return new NextResponse(webStream, {
        status: 206,
        headers: {
          ...baseHeaders,
          "Content-Range": `bytes ${start}-${end}/${fileSize}`,
          "Content-Length": String(chunkSize),
        },
      });
    }
  }

  const buffer = fs.readFileSync(filePath);
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      ...baseHeaders,
      "Content-Length": String(fileSize),
    },
  });
}
