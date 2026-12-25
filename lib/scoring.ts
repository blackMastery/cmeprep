/**
 * Server-side scoring. Never import into a Client Component: correctness
 * data must not reach the browser before a test is submitted.
 *
 * `isCorrect` always means full credit. Under the 'standard' profile that is
 * all there is: a multi-correct selection must match the key exactly. Under
 * 'nclex' select-all-that-apply also earns partial credit, carried in
 * `points` (null = scored all-or-nothing). NGN items always earn partial
 * credit, whatever the profile.
 */

import type { Points } from "@/lib/credit-core";
import {
  hasResponse,
  numericMatches,
  picksIn,
  responseIssue,
  type NgnContent,
  type ScoringRule,
  type SlotMap,
} from "@/lib/ngn-core";
import type { QuestionType, ScoringProfile } from "@/lib/supabase/types";

/**
 * Points for one item. Validate the response BEFORE calling: under zero_one
 * an over-picked slot would otherwise earn full marks.
 */
export function scoreItem(
  item: { rule: ScoringRule; key: SlotMap; causeSlot?: string | null },
  response: SlotMap
): Points {
  const slots = Object.keys(item.key);
  const picked = (slot: string) => new Set(picksIn(response, slot));
  const hits = (slot: string) =>
    item.key[slot].filter((id) => picked(slot).has(id)).length;

  if (item.rule === "rationale") {
    // "X because of Y": the effects are worth nothing unless the cause is right.
    const cause = item.causeSlot;
    if (!cause || !item.key[cause]) {
      throw new Error("Rationale items need a cause slot");
    }
    const effects = slots.filter((slot) => slot !== cause);
    return {
      earned: hits(cause) > 0 ? effects.filter((s) => hits(s) > 0).length : 0,
      possible: effects.length,
    };
  }

  let earned = 0;
  let possible = 0;
  for (const slot of slots) {
    const right = hits(slot);
    const wrong = picked(slot).size - right;
    earned += item.rule === "plus_minus" ? Math.max(0, right - wrong) : right;
    possible += item.key[slot].length;
  }
  return { earned, possible };
}

/** A typed number: right or wrong, 1 point. An answer not rounded as asked is
 * wrong unless the key's range allows it. */
export function scoreNumeric(key: SlotMap, raw: string | undefined): Points {
  return { earned: numericMatches(key, raw) ? 1 : 0, possible: 1 };
}

/** Mean credit per question, 0–1: every question weighs the same, however
 * many points it holds. */
export function meanCredit(points: readonly Points[]): number {
  if (points.length === 0) return 0;
  return (
    points.reduce((sum, p) => sum + p.earned / p.possible, 0) / points.length
  );
}

/** meanCredit as 0–100 to one decimal. Blanks are passed as 0 earned in exam
 * mode and left out entirely in tutor mode. */
export function creditPercentage(points: readonly Points[]): number {
  return Math.round(meanCredit(points) * 1000) / 10;
}

/** What an answer is worth in a paper's mean: its points, else 1 or 0. */
export function creditOf(q: {
  isCorrect: boolean;
  points: Points | null;
}): Points {
  return q.points ?? { earned: q.isCorrect ? 1 : 0, possible: 1 };
}

/**
 * Grade one multiple-choice answer under the paper's frozen profile. Every
 * path that grades (finalize, reveal, resume) goes through here, so they
 * can't disagree on a verdict.
 */
export function gradeSelection(
  profile: ScoringProfile,
  type: QuestionType | undefined,
  selected: readonly string[],
  correct: readonly string[]
): { isCorrect: boolean; points: Points | null } {
  const isCorrect = isSelectionCorrect(selected, correct);
  // No key left on the paper (every correct option was added later) is a
  // content bug, not a 0-point item: possible = 0 would divide by zero.
  if (profile !== "nclex" || correct.length === 0) {
    return { isCorrect, points: null };
  }
  if (type === "mcq_multi") {
    return {
      isCorrect,
      points: scoreItem(
        { rule: "plus_minus", key: { options: [...correct] } },
        { options: [...selected] }
      ),
    };
  }
  // Single answer: exact match, not zero_one. Autosave accepts any selection,
  // so a crafted two-option answer must not collect the point.
  return { isCorrect, points: { earned: isCorrect ? 1 : 0, possible: 1 } };
}

/** One pinned version of an NGN item, with its key. */
export type NgnItem = {
  content: NgnContent;
  rule: ScoringRule;
  causeSlot: string | null;
  key: SlotMap;
};

/**
 * Grade one NGN response. A response the item doesn't allow scores as blank
 * and is reported in `issue` for the caller to log: a bad stored row must
 * never fail a whole submit, nor earn marks for picking everything.
 */
export function gradeNgn(
  item: NgnItem,
  response: SlotMap | null
): {
  isCorrect: boolean;
  points: Points;
  /** What was actually graded; null for a blank or a rejected response. */
  response: SlotMap | null;
  issue: string | null;
} {
  const issue = response ? responseIssue(item.content, response) : null;
  const usable = issue === null && hasResponse(response) ? response : null;
  const points =
    item.content.format === "numeric"
      ? scoreNumeric(item.key, picksIn(usable, "answer")[0])
      : scoreItem(item, usable ?? {});
  return {
    isCorrect: points.earned === points.possible,
    points,
    response: usable,
    issue,
  };
}

export type ScoredQuestion = {
  questionId: string;
  selectedOptionIds: string[];
  /** NGN only: the graded response. */
  response: SlotMap | null;
  correctOptionIds: string[];
  isCorrect: boolean;
  points: Points | null;
  answered: boolean;
};

export type TestScore = {
  total: number;
  correct: number;
  answered: number;
  unanswered: number;
  /** Percentage 0–100, rounded to one decimal. */
  percentage: number;
  questions: ScoredQuestion[];
};

/** Exact set equality, order-independent, duplicate-tolerant. */
export function isSelectionCorrect(
  selected: readonly string[],
  correct: readonly string[]
): boolean {
  // An empty selection is never correct, even for a question with no
  // correct options (which would be a content bug rather than a pass).
  if (selected.length === 0) return false;

  const selectedSet = new Set(selected);
  const correctSet = new Set(correct);

  if (selectedSet.size !== correctSet.size) return false;
  for (const id of correctSet) {
    if (!selectedSet.has(id)) return false;
  }
  return true;
}

/**
 * Restrict a question's correct-answer set to the options the test actually
 * froze in `test_questions.option_order`.
 *
 * Without this, editing a question mid-test corrupts scoring: adding a correct
 * option marks every in-flight student wrong on a choice they were never
 * shown (all-or-nothing needs exact set equality), and retiring one does the
 * same, since `is_correct` stays true on a soft-deleted row. The paper a
 * student sat is the frozen one, so that is what they are scored against.
 */
export function correctOptionsInTest(
  correctOptionIds: readonly string[],
  frozenOptionIds: readonly string[]
): string[] {
  const frozen = new Set(frozenOptionIds);
  return correctOptionIds.filter((id) => frozen.has(id));
}

export type GradableQuestion = {
  questionId: string;
  correctOptionIds: readonly string[];
  /** Read by the 'nclex' profile, and to spot an NGN item without `ngn`. */
  type?: QuestionType;
  /** Present on NGN items, which are graded on this instead of options. */
  ngn?: NgnItem & { response: SlotMap | null };
};

export function scoreTest(
  questions: readonly GradableQuestion[],
  answers: ReadonlyMap<string, readonly string[]>,
  profile: ScoringProfile = "standard"
): TestScore {
  // An NGN question without its item could not be read. Graded on options it
  // would be recorded as wrong whatever the student answered, so it is left
  // out: no verdict, and not part of the total.
  const gradable = questions.filter((q) => q.type !== "ngn" || q.ngn);
  const scored: ScoredQuestion[] = gradable.map((q) => {
    if (q.ngn) {
      const { isCorrect, points, response } = gradeNgn(q.ngn, q.ngn.response);
      return {
        questionId: q.questionId,
        selectedOptionIds: [],
        response,
        correctOptionIds: [],
        isCorrect,
        points,
        answered: response !== null,
      };
    }
    const selected = answers.get(q.questionId) ?? [];
    return {
      questionId: q.questionId,
      selectedOptionIds: [...selected],
      response: null,
      correctOptionIds: [...q.correctOptionIds],
      ...gradeSelection(profile, q.type, selected, q.correctOptionIds),
      answered: selected.length > 0,
    };
  });

  const total = scored.length;
  const correct = scored.filter((q) => q.isCorrect).length;
  const answered = scored.filter((q) => q.answered).length;

  return {
    total,
    correct,
    answered,
    unanswered: total - answered,
    percentage: creditPercentage(scored.map(creditOf)),
    questions: scored,
  };
}

/**
 * Tutor-mode scoring: identical per-question grading, but the percentage is
 * credit/ANSWERED rather than credit/total. Tutor sessions may be finished
 * with unanswered questions ("Finish — blanks don't count"), so blanks must
 * not drag the score down; completion is reported separately as
 * answered/total. This is the ONE place that rule lives.
 */
export function scoreTutorTest(
  questions: readonly GradableQuestion[],
  answers: ReadonlyMap<string, readonly string[]>,
  profile: ScoringProfile = "standard"
): TestScore {
  const score = scoreTest(questions, answers, profile);
  return {
    ...score,
    percentage: creditPercentage(
      score.questions.filter((q) => q.answered).map(creditOf)
    ),
  };
}

/**
 * OSCE scoring: verdicts were already decided by the AI grade route and live
 * in the attempts rows — there is no option key to re-derive locally, so this
 * only aggregates. Tutor denominator (correct/GRADED): a session may be
 * finished with ungraded stations, which must not drag the score down.
 * `questions` is empty by design — finalize must never write attempts rows
 * for OSCE (an ungraded station has no verdict to record).
 */
export function scoreOsceOutcomes(
  total: number,
  outcomes: readonly { isCorrect: boolean }[]
): TestScore {
  const answered = outcomes.length;
  const correct = outcomes.filter((o) => o.isCorrect).length;
  return {
    total,
    correct,
    answered,
    unanswered: total - answered,
    percentage:
      answered === 0 ? 0 : Math.round((correct / answered) * 1000) / 10,
    questions: [],
  };
}

/**
 * Consecutive-day streak ending today (or yesterday — a day in progress
 * shouldn't reset a streak until it is actually missed).
 *
 * `days` are ISO date strings (YYYY-MM-DD) of days with >=1 attempt.
 */
export function calculateStreak(
  days: readonly string[],
  today: string
): number {
  if (days.length === 0) return 0;

  const set = new Set(days);
  const cursor = new Date(`${today}T00:00:00Z`);

  // Allow the streak to be anchored to yesterday if nothing is logged today.
  if (!set.has(toIsoDate(cursor))) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
    if (!set.has(toIsoDate(cursor))) return 0;
  }

  let streak = 0;
  while (set.has(toIsoDate(cursor))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Fisher-Yates. Returns a new array; does not mutate the input. */
export function shuffle<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
