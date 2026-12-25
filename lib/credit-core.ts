/**
 * How a graded answer is described to the student. Pure and safe for Client
 * Components: it only reads a verdict the server already chose to serve.
 * Working the points out needs the answer key and lives in lib/scoring.ts.
 */

export type Points = { earned: number; possible: number };

export type AnswerOutcome = "correct" | "partial" | "incorrect" | "unanswered" | "unscored";

export function answerOutcome(a: {
  isCorrect: boolean;
  /** Absent or null = scored all-or-nothing. */
  points?: Points | null;
  /** Omit where an answer is known to exist (a tutor reveal). */
  answered?: boolean;
  /** False when it could not be graded and doesn't count. */
  scored?: boolean;
}): AnswerOutcome {
  if (a.scored === false) return "unscored";
  if (a.isCorrect) return "correct";
  if (a.answered === false) return "unanswered";
  return a.points && a.points.earned > 0 ? "partial" : "incorrect";
}

export function outcomeCounts(
  answers: readonly Parameters<typeof answerOutcome>[0][]
): Record<AnswerOutcome, number> {
  const counts = { correct: 0, partial: 0, incorrect: 0, unanswered: 0, unscored: 0 };
  for (const a of answers) counts[answerOutcome(a)] += 1;
  return counts;
}
