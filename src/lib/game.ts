import { DayConfig, loadSongsConfig } from "./config";
import { isFreeTextMatch, normalizeText } from "./matching";

export function validateDayGuess(dayConfig: DayConfig, rawGuess: string): boolean {
  const guess = rawGuess.trim();
  if (!guess) return false;

  if (dayConfig.answerMode === "autocomplete") {
    const songs = loadSongsConfig();
    const targetSong = songs.find((s) => s.id === dayConfig.answer);
    const candidates: string[] = [dayConfig.answer, ...(dayConfig.aliases ?? [])];

    if (targetSong) {
      if (guess === targetSong.id) return true;
      candidates.push(targetSong.title, ...targetSong.aliases);
    }

    // Exact normalized match or fuzzy match on song titles/aliases
    const normGuess = normalizeText(guess);
    for (const c of candidates) {
      if (normalizeText(c) === normGuess) return true;
    }
    return isFreeTextMatch(guess, candidates);
  }

  // free-text mode
  const accepted = [dayConfig.answer, ...(dayConfig.aliases ?? [])];
  return isFreeTextMatch(guess, accepted);
}

export function calculateScore(step: number, isPractice: boolean): number {
  if (isPractice) return 0;
  if (step < 1 || step > 5) return 0;
  return 6 - step; // 1->5, 2->4, 3->3, 4->2, 5->1
}
