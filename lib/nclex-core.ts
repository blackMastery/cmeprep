import type { Difficulty, QuestionType } from "@/lib/supabase/types";

/**
 * Case studies: how they are dealt into a paper and which parts of the chart
 * show when. Pure and safe for Client Components.
 */

/** A case is always six items, dealt together and in order. */
export const CASE_SIZE = 6;

/**
 * Cases to include when enough are available. Places are reserved because a
 * random draw would almost never pick one: a handful of cases sit beside
 * hundreds of questions.
 */
export function caseQuota(numQuestions: number): number {
  return numQuestions < 10 ? 0 : Math.max(1, Math.floor(numQuestions / 25));
}

export type CaseItem = {
  id: string;
  case_id: string;
  case_position: number;
  subject_id: string;
  type: QuestionType;
  difficulty: Difficulty;
  is_published: boolean;
};

/**
 * The cases that can be dealt, each as its items in order. `items` are the
 * live (not deleted) items of published cases; a case missing an item, or
 * with one still in draft, is left out whole. ONE item matching the filters
 * is enough: a case may span several subjects, and requiring all six to match
 * would hide it from every search.
 */
export function dealableCases<T extends CaseItem>(
  items: readonly T[],
  filters: {
    subjectIds: readonly string[];
    difficulty: Difficulty | "mixed";
    /** NGN items without a stored version can't be shown or graded. */
    hasVersion: (questionId: string) => boolean;
  }
): T[][] {
  const byCase = new Map<string, T[]>();
  for (const item of items) {
    byCase.set(item.case_id, [...(byCase.get(item.case_id) ?? []), item]);
  }

  const subjects = new Set(filters.subjectIds);
  return [...byCase.values()]
    .map((list) => [...list].sort((a, b) => a.case_position - b.case_position))
    .filter(
      (list) =>
        list.length === CASE_SIZE &&
        list.every(
          (item, i) =>
            item.case_position === i + 1 &&
            item.is_published &&
            item.type !== "osce" &&
            (item.type !== "ngn" || filters.hasVersion(item.id))
        ) &&
        list.some(
          (item) =>
            subjects.has(item.subject_id) &&
            (filters.difficulty === "mixed" || item.difficulty === filters.difficulty)
        )
    );
}

/**
 * Fill a paper with whole cases and standalone questions. `pickStandalone`
 * draws up to `count` questions its own way (a plan session seeds retries),
 * so this only decides how many. Never splits a case, and never deals more
 * than `target` except when nothing but cases matches a short request.
 */
export function dealPaper<T>(input: {
  target: number;
  cases: readonly T[][];
  pickStandalone: (count: number) => T[];
  shuffle: <U>(items: readonly U[]) => U[];
}): T[] {
  const { target, pickStandalone, shuffle } = input;
  const available = shuffle(input.cases);
  const dealt = available.splice(0, caseQuota(target));

  const standalone = pickStandalone(target - dealt.length * CASE_SIZE);
  let free = target - dealt.length * CASE_SIZE - standalone.length;
  while (free >= CASE_SIZE && available.length > 0) {
    dealt.push(available.pop()!);
    free -= CASE_SIZE;
  }
  if (dealt.length === 0 && standalone.length === 0 && available.length > 0) {
    dealt.push(available.pop()!);
  }

  // Shuffle the units, not the questions, so a case stays together.
  return shuffle([...dealt, ...standalone.map((q) => [q])]).flat();
}

// ── The patient chart ───────────────────────────────────────

export type ChartPanel = {
  id: string;
  /** Shows from this item (1–6) onward. */
  visibleFrom: number;
  title: string;
  bodyMd: string;
};

/** What a take or review question says about the case it belongs to. */
export type CaseRef = { id: string; position: number };

/**
 * Each case question's place in its case, by question id. `paper` is in paper
 * order. Counted from the paper rather than read from
 * `questions.case_position`: a case is always dealt whole and in order, and an
 * admin can reorder it later, which must not relabel a paper already dealt or
 * open its chart panels early.
 */
export function caseRefs(
  paper: readonly { questionId: string; caseId: string | null }[]
): Map<string, CaseRef> {
  const seen = new Map<string, number>();
  const refs = new Map<string, CaseRef>();
  for (const { questionId, caseId } of paper) {
    if (caseId === null) continue;
    const position = (seen.get(caseId) ?? 0) + 1;
    seen.set(caseId, position);
    refs.set(questionId, { id: caseId, position });
  }
  return refs;
}

/**
 * The panels on show at an item. A later panel can give away an earlier
 * answer ("blood cultures were obtained"), so it stays hidden until then.
 */
export function visiblePanels(
  panels: readonly ChartPanel[],
  position: number
): ChartPanel[] {
  return panels.filter((p) => p.visibleFrom <= position);
}

/** Added at this very item. Everything is new at the first, so nothing is. */
export function isNewPanel(panel: ChartPanel, position: number): boolean {
  return position > 1 && panel.visibleFrom === position;
}

/** Split a list into runs of the same case, for bracketing them. */
export function groupByCase<T extends { caseId?: string | null }>(
  entries: readonly T[]
): { caseId: string | null; entries: T[] }[] {
  const groups: { caseId: string | null; entries: T[] }[] = [];
  for (const entry of entries) {
    const caseId = entry.caseId ?? null;
    const last = groups.at(-1);
    if (last && last.caseId === caseId) last.entries.push(entry);
    else groups.push({ caseId, entries: [entry] });
  }
  return groups;
}
