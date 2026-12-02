import fs from "node:fs";
import path from "node:path";

export type MediaType = "image" | "audio" | "video";
export type AnswerMode = "autocomplete" | "free-text";

export interface DayMediaConfig {
  sourceFile: string;
  extension: string;
  // Image options
  focusX?: number;
  focusY?: number;
  zoomLevels?: number[];
  // Audio / Video options
  startTime?: number;
  durations?: number[];
  revealDuration?: number;
  mute?: boolean;
}

export interface DayConfig {
  day: number;
  type: MediaType;
  answerMode: AnswerMode;
  title: string;
  prompt: string;
  answer: string; // song ID for autocomplete, or primary text for free-text
  aliases?: string[];
  revealLabel: string;
  media: DayMediaConfig;
}

export interface SongEntry {
  id: string;
  title: string;
  aliases: string[];
}

const CONFIG_DIR = path.join(process.cwd(), "config");

export function loadDaysConfig(): DayConfig[] {
  const filePath = path.join(CONFIG_DIR, "days.json");
  const raw = fs.readFileSync(filePath, "utf-8");
  const parsed = JSON.parse(raw) as { days: DayConfig[] };
  return parsed.days;
}

export function getDayConfig(day: number): DayConfig | undefined {
  return loadDaysConfig().find((d) => d.day === day);
}

export function loadSongsConfig(): SongEntry[] {
  const filePath = path.join(CONFIG_DIR, "songs.json");
  const raw = fs.readFileSync(filePath, "utf-8");
  return JSON.parse(raw) as SongEntry[];
}

export function getStorageMediaDir(day: number): string {
  const padded = String(day).padStart(2, "0");
  return path.join(process.cwd(), "storage", "media", `day-${padded}`);
}

export function getMediaFilePath(day: number, step: number | "reveal", ext: string): string {
  const dir = getStorageMediaDir(day);
  const name = step === "reveal" ? `reveal.${ext}` : `step-${step}.${ext}`;
  return path.join(dir, name);
}
