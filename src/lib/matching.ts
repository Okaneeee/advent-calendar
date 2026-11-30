/**
 * Answer normalization and fuzzy matching (Levenshtein distance)
 * for free-text and autocomplete modes.
 */

export function normalizeText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // strip diacritics
    .toLowerCase()
    .replace(/['’`\-_.,!?()[\]{}:;"/\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);

  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

export function isFreeTextMatch(
  guess: string,
  acceptedAnswers: string[]
): boolean {
  const normGuess = normalizeText(guess);
  if (!normGuess) return false;

  for (const candidate of acceptedAnswers) {
    const normCandidate = normalizeText(candidate);
    if (!normCandidate) continue;

    if (normGuess === normCandidate) return true;

    // Slight typo tolerance via Levenshtein distance
    // Only apply fuzzy matching on Latin/alphanumeric strings >= 4 chars
    const maxDist = normCandidate.length <= 4 ? 0 : normCandidate.length <= 8 ? 1 : 2;
    if (maxDist > 0 && levenshtein(normGuess, normCandidate) <= maxDist) {
      return true;
    }
  }

  return false;
}
