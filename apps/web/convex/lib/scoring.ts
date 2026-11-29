/**
 * Verifiable issues carry more weight than subjective friction. Each component
 * is normalised separately so neither can dominate purely by volume.
 */
export function scoreIndex(
  factTotal: number,
  subjectiveTotal: number,
  total: number,
): number {
  if (total === 0) return 0;
  const fact = Math.min(100, (factTotal / (total * 3)) * 100);
  const subjective = Math.min(100, (subjectiveTotal / (total * 2)) * 100);
  return Math.min(100, Math.round(fact * 0.75 + subjective * 0.25));
}

export const MIN_REPORTS_FOR_SCORE = 3;

export function hasEnoughReports(total: number): boolean {
  return total >= MIN_REPORTS_FOR_SCORE;
}

export function toxicityIndex(weightedTotal: number, total: number): number {
  if (total === 0) return 0;
  return Math.min(100, Math.round((weightedTotal / (total * 6)) * 100));
}

export function confidenceFor(
  total: number,
): "low" | "medium" | "high" {
  return total < 3 ? "low" : total < 10 ? "medium" : "high";
}

/** Display margin around the index, shrinking as sample size grows. */
export function confidenceMargin(total: number): number {
  if (total < 3) return 30;
  if (total < 10) return 20;
  if (total < 25) return 12;
  return 8;
}

export function consistencyLabel(
  total: number,
  primaryTagCount: number,
): "thin" | "concentrated" | "mixed" {
  if (total < 3) return "thin";
  return primaryTagCount / total >= 0.6 ? "concentrated" : "mixed";
}
