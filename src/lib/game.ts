import { DayConfig } from "./config";
import { isFreeTextMatch } from "./matching";

export function validateDayGuess(dayConfig: DayConfig, rawGuess: string): boolean {
  const guess = rawGuess.trim();
  if (!guess) return false;

  if (dayConfig.answerMode === "autocomplete") {
    // Strictly require exact song ID selected from autocomplete
    return guess === dayConfig.answer;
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
