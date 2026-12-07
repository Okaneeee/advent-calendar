import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import type { BonusConfig, DayConfig } from "../src/lib/config";

const ROOT = process.cwd();
const CONFIG_PATH = path.join(ROOT, "config", "days.json");
const BONUS_CONFIG_PATH = path.join(ROOT, "config", "bonus.json");
const RAW_MEDIA_ROOT = path.join(ROOT, "raw-media");
const STORAGE_MEDIA_ROOT = path.join(ROOT, "storage", "media");

function padDay(day: number): string {
  return String(day).padStart(2, "0");
}

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function runFfmpeg(args: string[]) {
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...args], {
    stdio: "inherit",
  });
}

function getVideoDimensions(sourcePath: string): { width: number; height: number } {
  const out = execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-select_streams",
      "v:0",
      "-show_entries",
      "stream=width,height",
      "-of",
      "csv=p=0:s=x",
      sourcePath,
    ],
    { encoding: "utf-8" }
  ).trim();
  const [wStr, hStr] = out.split("x");
  const width = Number(wStr);
  const height = Number(hStr);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error(`Impossible de lire les dimensions vidéo de ${sourcePath}`);
  }
  return { width, height };
}

async function generateSampleRawMedia() {
  console.log("Génération des 3 médias d'exemple dans /raw-media/...");

  // Day 1: Sample Image (Blue Rose geometric SVG rendered to PNG via sharp)
  const day1Dir = path.join(RAW_MEDIA_ROOT, "day-01");
  ensureDir(day1Dir);
  const svgImage = `
    <svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
      <defs>
        <radialGradient id="bg" cx="50%" cy="50%" r="70%">
          <stop offset="0%" stop-color="#0f2557"/>
          <stop offset="60%" stop-color="#071029"/>
          <stop offset="100%" stop-color="#030712"/>
        </radialGradient>
        <radialGradient id="petal" cx="40%" cy="35%" r="65%">
          <stop offset="0%" stop-color="#60a5fa"/>
          <stop offset="55%" stop-color="#1d4ed8"/>
          <stop offset="100%" stop-color="#0f172a"/>
        </radialGradient>
        <linearGradient id="gold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fde68a"/>
          <stop offset="100%" stop-color="#d97706"/>
        </linearGradient>
      </defs>
      <rect width="1024" height="1024" fill="url(#bg)"/>
      <!-- Festive snowflakes -->
      <circle cx="150" cy="180" r="6" fill="#93c5fd" opacity="0.6"/>
      <circle cx="860" cy="220" r="8" fill="#bfdbfe" opacity="0.5"/>
      <circle cx="220" cy="820" r="7" fill="#93c5fd" opacity="0.5"/>
      <circle cx="820" cy="790" r="5" fill="#fde68a" opacity="0.7"/>
      <!-- Golden ring -->
      <circle cx="512" cy="512" r="340" fill="none" stroke="url(#gold)" stroke-width="6" opacity="0.75"/>
      <circle cx="512" cy="512" r="320" fill="none" stroke="#38bdf8" stroke-width="2" stroke-dasharray="12 12" opacity="0.5"/>
      <!-- Stylized Blue Rose -->
      <g transform="translate(512, 480)">
        <path d="M0,140 L0,290" stroke="#15803d" stroke-width="14" stroke-linecap="round"/>
        <path d="M0,210 C60,180 110,200 120,240 C70,255 25,245 0,210 Z" fill="#166534"/>
        <path d="M0,235 C-60,205 -110,225 -120,265 C-70,280 -25,270 0,235 Z" fill="#166534"/>
        <circle cx="0" cy="0" r="165" fill="#1e3a8a" opacity="0.9"/>
        <path d="M-120,-40 C-150,-140 -20,-180 0,-90 C20,-180 150,-140 120,-40 C160,60 60,150 0,110 C-60,150 -160,60 -120,-40 Z" fill="url(#petal)"/>
        <path d="M-85,-20 C-100,-100 -10,-125 0,-55 C10,-125 100,-100 85,-20 C110,45 45,105 0,75 C-45,105 -110,45 -85,-20 Z" fill="#2563eb"/>
        <path d="M-45,-10 C-55,-60 0,-75 0,-30 C0,-75 55,-60 45,-10 C60,30 25,65 0,45 C-25,65 -60,30 -45,-10 Z" fill="#60a5fa"/>
        <circle cx="0" cy="5" r="22" fill="#bfdbfe"/>
      </g>
      <text x="512" y="920" text-anchor="middle" font-family="sans-serif" font-size="38" font-weight="bold" fill="#fde68a" letter-spacing="6">BLUE ROSE</text>
    </svg>
  `;
  await sharp(Buffer.from(svgImage)).png().toFile(path.join(day1Dir, "sample-image.png"));
  console.log("  ✓ raw-media/day-01/sample-image.png créé");

  // Day 2: Sample Audio (15s synthetic festive arpeggio WAV via ffmpeg)
  const day2Dir = path.join(RAW_MEDIA_ROOT, "day-02");
  ensureDir(day2Dir);
  runFfmpeg([
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=440:duration=15,volume=0.25",
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=554.37:duration=15,volume=0.2",
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=659.25:duration=15,volume=0.2",
    "-filter_complex",
    "[0][1][2]amix=inputs=3:duration=longest,afade=t=in:st=0:d=0.2,afade=t=out:st=14:d=1",
    path.join(day2Dir, "sample-audio.wav"),
  ]);
  console.log("  ✓ raw-media/day-02/sample-audio.wav créé");

  // Day 3: Sample Video (15s animated midnight blue pattern MP4 via ffmpeg)
  const day3Dir = path.join(RAW_MEDIA_ROOT, "day-03");
  ensureDir(day3Dir);
  runFfmpeg([
    "-f",
    "lavfi",
    "-i",
    "testsrc2=size=640x360:rate=30:duration=15",
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=523.25:duration=15,volume=0.15",
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-shortest",
    path.join(day3Dir, "sample-video.mp4"),
  ]);
  console.log("  ✓ raw-media/day-03/sample-video.mp4 créé");
}

async function processImageDay(dayConfig: DayConfig, sourcePath: string, outDir: string) {
  const ext = dayConfig.media.extension.toLowerCase();
  const focusX = dayConfig.media.focusX ?? 0.5;
  const focusY = dayConfig.media.focusY ?? 0.5;
  const zoomLevels = dayConfig.media.zoomLevels ?? [0.16, 0.28, 0.45, 0.68, 0.88];

  const metadata = await sharp(sourcePath).metadata();
  const width = metadata.width;
  const height = metadata.height;

  if (!width || !height) {
    throw new Error(`Impossible de lire les dimensions de ${sourcePath}`);
  }

  for (let i = 0; i < 5; i++) {
    const zoom = Math.min(1, Math.max(0.05, zoomLevels[i] ?? 0.5));
    const cropW = Math.max(32, Math.round(width * zoom));
    const cropH = Math.max(32, Math.round(height * zoom));

    const centerX = Math.round(width * focusX);
    const centerY = Math.round(height * focusY);

    const left = Math.max(0, Math.min(width - cropW, centerX - Math.floor(cropW / 2)));
    const top = Math.max(0, Math.min(height - cropH, centerY - Math.floor(cropH / 2)));

    const outFile = path.join(outDir, `step-${i + 1}.${ext}`);
    await sharp(sourcePath)
      .extract({ left, top, width: cropW, height: cropH })
      .resize(800, 800, { fit: "inside" })
      .toFile(outFile);
  }

  // Final reveal image (no metadata)
  const revealFile = path.join(outDir, `reveal.${ext}`);
  await sharp(sourcePath)
    .resize(1000, 1000, { fit: "inside", withoutEnlargement: true })
    .toFile(revealFile);
}

function processAudioDay(dayConfig: DayConfig, sourcePath: string, outDir: string) {
  const ext = dayConfig.media.extension.toLowerCase();
  const startTime = dayConfig.media.startTime ?? 0;
  const durations = dayConfig.media.durations ?? [0.5, 1, 2, 5, 10];
  const revealDuration = dayConfig.media.revealDuration ?? 20;

  for (let i = 0; i < 5; i++) {
    const dur = durations[i] ?? 10;
    const outFile = path.join(outDir, `step-${i + 1}.${ext}`);
    runFfmpeg([
      "-ss",
      String(startTime),
      "-t",
      String(dur),
      "-i",
      sourcePath,
      "-vn",
      "-map_metadata",
      "-1",
      "-b:a",
      "192k",
      outFile,
    ]);
  }

  const revealFile = path.join(outDir, `reveal.${ext}`);
  runFfmpeg([
    "-ss",
    String(startTime),
    "-t",
    String(revealDuration),
    "-i",
    sourcePath,
    "-vn",
    "-map_metadata",
    "-1",
    "-b:a",
    "192k",
    revealFile,
  ]);
}

function processVideoDay(dayConfig: DayConfig, sourcePath: string, outDir: string) {
  const ext = dayConfig.media.extension.toLowerCase();
  const startTime = dayConfig.media.startTime ?? 0;
  const durations = dayConfig.media.durations ?? [0.5, 1, 2, 5, 10];
  const revealDuration = dayConfig.media.revealDuration ?? 20;
  const focusX = dayConfig.media.focusX ?? 0.5;
  const focusY = dayConfig.media.focusY ?? 0.5;
  const zoomLevels = dayConfig.media.zoomLevels ?? [0.16, 0.28, 0.45, 0.68, 0.88];
  const muteClues = Boolean(dayConfig.media.mute);

  const { width, height } = getVideoDimensions(sourcePath);

  for (let i = 0; i < 5; i++) {
    const dur = durations[i] ?? 10;
    const zoom = Math.min(1, Math.max(0.05, zoomLevels[i] ?? 0.5));

    // Keep crop dimensions even for libx264 / yuv420p compatibility
    const cropW = Math.max(32, Math.floor((width * zoom) / 2) * 2);
    const cropH = Math.max(32, Math.floor((height * zoom) / 2) * 2);

    const centerX = Math.round(width * focusX);
    const centerY = Math.round(height * focusY);
    const left = Math.max(0, Math.min(width - cropW, centerX - Math.floor(cropW / 2)));
    const top = Math.max(0, Math.min(height - cropH, centerY - Math.floor(cropH / 2)));

    // Scale uniformly to 800px width (even height) so resolution doesn't leak zoom level
    const outW = 800;
    const outH = Math.max(32, Math.floor(((outW * cropH) / cropW) / 2) * 2);

    const outFile = path.join(outDir, `step-${i + 1}.${ext}`);
    const audioArgs = muteClues ? ["-an"] : ["-c:a", "aac"];
    runFfmpeg([
      "-ss",
      String(startTime),
      "-i",
      sourcePath,
      "-t",
      String(dur),
      "-vf",
      `crop=${cropW}:${cropH}:${left}:${top},scale=${outW}:${outH},setpts=PTS-STARTPTS`,
      "-map_metadata",
      "-1",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      ...audioArgs,
      "-shortest",
      "-movflags",
      "+faststart",
      outFile,
    ]);
  }

  const revealFile = path.join(outDir, `reveal.${ext}`);
  runFfmpeg([
    "-ss",
    String(startTime),
    "-i",
    sourcePath,
    "-t",
    String(revealDuration),
    "-map_metadata",
    "-1",
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-shortest",
    "-movflags",
    "+faststart",
    revealFile,
  ]);
}

async function main() {
  const args = process.argv.slice(2);
  const shouldGenerateSamples = args.includes("--generate-samples");
  const bonusFlag = args.find((a) => a === "--bonus" || a.startsWith("--bonus="));
  const onlyBonus = Boolean(bonusFlag);
  const targetBonusDay =
    bonusFlag && bonusFlag.includes("=")
      ? Number(bonusFlag.split("=")[1].replace(/^bonus-?/i, ""))
      : null;

  const dayArg = args.find((a) => a.startsWith("--day="));
  const fromArg = args.find(
    (a) => a.startsWith("--from=") || a.startsWith("--from-day=")
  );
  const targetDay = dayArg
    ? Number(dayArg.split("=")[1].replace(/^day/i, ""))
    : null;
  const fromDay = fromArg
    ? Number(fromArg.split("=")[1].replace(/^day/i, ""))
    : null;

  if (shouldGenerateSamples) {
    await generateSampleRawMedia();
  }

  const rawConfig = fs.readFileSync(CONFIG_PATH, "utf-8");
  const { days } = JSON.parse(rawConfig) as { days: DayConfig[] };

  let processed = 0;
  let skipped = 0;

  if (!onlyBonus) {
    for (const dayConfig of days) {
      if (targetDay !== null && dayConfig.day !== targetDay) {
        continue;
      }
      if (fromDay !== null && dayConfig.day < fromDay) {
        continue;
      }

      const padded = padDay(dayConfig.day);
      const rawDir = path.join(RAW_MEDIA_ROOT, `day-${padded}`);
      const sourcePath = path.join(rawDir, dayConfig.media.sourceFile);

      if (!fs.existsSync(sourcePath)) {
        skipped++;
        continue;
      }

      const outDir = path.join(STORAGE_MEDIA_ROOT, `day-${padded}`);
      ensureDir(outDir);

      console.log(
        `Traitement Jour ${dayConfig.day} (${dayConfig.type}) depuis ${path.relative(ROOT, sourcePath)}...`
      );

      if (dayConfig.type === "image") {
        await processImageDay(dayConfig, sourcePath, outDir);
      } else if (dayConfig.type === "audio") {
        processAudioDay(dayConfig, sourcePath, outDir);
      } else if (dayConfig.type === "video") {
        processVideoDay(dayConfig, sourcePath, outDir);
      }

      console.log(`  ✓ 5 indices + reveal générés dans storage/media/day-${padded}/`);
      processed++;
    }
  }

  // Process Bonus levels (7, 14, 21) if config/bonus.json & raw-media/bonus-XX exist
  if ((onlyBonus || (targetDay === null && fromDay === null)) && fs.existsSync(BONUS_CONFIG_PATH)) {
    const rawBonus = fs.readFileSync(BONUS_CONFIG_PATH, "utf-8");
    const { bonuses } = JSON.parse(rawBonus) as { bonuses: BonusConfig[] };
    for (const bonus of bonuses ?? []) {
      if (targetBonusDay !== null && bonus.day !== targetBonusDay) {
        continue;
      }
      const padded = padDay(bonus.day);
      const rawDir = path.join(RAW_MEDIA_ROOT, `bonus-${padded}`);
      const sourcePath = path.join(rawDir, bonus.media.sourceFile);
      if (!fs.existsSync(sourcePath)) {
        if (onlyBonus) skipped++;
        continue;
      }

      const outDir = path.join(STORAGE_MEDIA_ROOT, `bonus-${padded}`);
      ensureDir(outDir);
      const ext = bonus.media.extension.toLowerCase();
      const outFile = path.join(outDir, `image.${ext}`);
      await sharp(sourcePath)
        .resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
        .toFile(outFile);
      console.log(`  ✓ Bonus ${bonus.day} déc. préparé dans storage/media/bonus-${padded}/image.${ext}`);
      processed++;
    }
  }

  console.log(`\nTerminé : ${processed} jour(s) traité(s), ${skipped} ignoré(s) (fichier brut absent).`);
}

main().catch((err) => {
  console.error("Erreur lors de la préparation des médias :", err);
  process.exit(1);
});
