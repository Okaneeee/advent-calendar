/**
 * Server-side date & timezone utilities for the Advent Calendar.
 * Every day (1..24) unlocks at 01:00:00 Europe/Paris on December <day>.
 * Its ranked 24h window ends at 01:00:00 Europe/Paris on December <day + 1>.
 */

export type DayAvailability = "LOCKED" | "ACTIVE" | "PRACTICE";

const PARIS_TZ = "Europe/Paris";

/**
 * Computes the exact UTC timestamp corresponding to a wall-clock date/time in Europe/Paris.
 * Handles CET (UTC+1) in December cleanly without external libraries.
 */
function parisWallClockToUtc(
  year: number,
  month: number, // 1-12
  day: number,
  hour: number,
  minute = 0,
  second = 0
): Date {
  // Start with a UTC guess
  const utcGuess = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  // Format that UTC instant in Europe/Paris to measure the offset
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: PARIS_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(utcGuess);

  const map: Record<string, number> = {};
  for (const p of parts) {
    if (p.type !== "literal") {
      map[p.type] = Number(p.value);
    }
  }
  const parisAsUtc = Date.UTC(
    map.year,
    map.month - 1,
    map.day,
    map.hour === 24 ? 0 : map.hour,
    map.minute,
    map.second
  );
  const offsetMs = parisAsUtc - utcGuess.getTime();
  return new Date(utcGuess.getTime() - offsetMs);
}

export function getAdventYear(): number {
  const parsed = Number(process.env.ADVENT_YEAR);
  if (Number.isInteger(parsed) && parsed >= 2020 && parsed <= 2100) {
    return parsed;
  }
  return new Date().getFullYear();
}

export function getDayUnlockDate(day: number, year = getAdventYear()): Date {
  return parisWallClockToUtc(year, 12, day, 1, 0, 0);
}

export function getDayWindowEndDate(day: number, year = getAdventYear()): Date {
  // Dec 24 ends on Dec 25 at 01:00 Europe/Paris
  return parisWallClockToUtc(year, 12, day + 1, 1, 0, 0);
}

export function getDayAvailability(
  day: number,
  now: Date = new Date(),
  year = getAdventYear()
): DayAvailability {
  if (day < 1 || day > 24) return "LOCKED";
  const unlockAt = getDayUnlockDate(day, year);
  const windowEnd = getDayWindowEndDate(day, year);

  if (now.getTime() < unlockAt.getTime()) {
    return "LOCKED";
  }
  if (now.getTime() < windowEnd.getTime()) {
    return "ACTIVE";
  }
  return "PRACTICE";
}

export function getParisNowString(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: PARIS_TZ,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(now);
}
