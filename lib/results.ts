import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import {
  loadTranslationsFor,
  type CachedTranslation,
} from "@/lib/translations";
import { isTranslatable, type TranslationSource } from "@/lib/translation-core";
import { isAnswered, type NgnContent, type SlotMap } from "@/lib/ngn-core";
import { loadNgnItems } from "@/lib/ngn";
import { loadCaseCharts, type CaseChart } from "@/lib/cases";
import { caseRefs, type CaseRef } from "@/lib/nclex-core";
import type { Points } from "@/lib/credit-core";
import { creditOf, meanCredit } from "@/lib/scoring";
import { attemptPoints } from "@/lib/tests";
import type { Difficulty, QuestionType, Test } from "@/lib/supabase/types";

/** A current cached translation in tests.language. Review only serves
 * finished papers, so every field is present. */
export type ReviewTranslation = CachedTranslation;

export type ReviewQuestion = {
  questionId: string;
  position: number;
  stem: string;
  type: QuestionType;
  difficulty: Difficulty;
  imagePath: string | null;
  explanation: string;
  subjectName: string;
  options: { id: string; label: string; isCorrect: boolean }[];
  selectedOptionIds: string[];
  /** NGN only: the item as dealt, its key, and the graded response. Null
   * when withheld, like the options. */
  ngn: { content: NgnContent; key: SlotMap; response: SlotMap | null } | null;
  /** Set on case study items; the chart is in TestResults.charts. */
  case: CaseRef | null;
  /** False hides the Translate button (see isTranslatable). */
  translatable: boolean;
  /** OSCE only: the graded free-text answer (from attempts). */
  answerText: string | null;
  /** OSCE only: the admin-authored answer key. */
  modelAnswer: string | null;
  /** Full credit. */
  isCorrect: boolean;
  /** Partial credit; null when the answer was scored all-or-nothing. */
  points: Points | null;
  answered: boolean;
  /** False when the question could not be graded and was left out of the
   * score (see scoreTest). */
  scored: boolean;
  /**
   * Private-bank content the viewer may no longer read (SPEC §4): they left
   * the org (or it lapsed), so stem/options/explanation are withheld while
   * the immutable score survives. The review UI renders a placeholder.
   */
  withheld: boolean;
  /** Null when the paper has no language, nothing current is cached, or the
   * question is withheld (the translation is the org's content too). */
  translation: ReviewTranslation | null;
};

export type SubjectBreakdown = {
  subjectName: string;
  total: number;
  /** Fully correct answers. */
  correct: number;
  /** Mean credit, so partly correct answers count toward it. */
  accuracy: number;
};

export type TestResults = {
  test: Test;
  questions: ReviewQuestion[];
  /** Case studies by id. Empty of any whose items are withheld. */
  charts: Record<string, CaseChart>;
  breakdown: SubjectBreakdown[];
  correct: number;
  /** Questions the score covers. */
  total: number;
  unscored: number;
  answered: number;
  durationSec: number;
};

type QuestionRow = {
  id: string;
  stem: string;
  type: QuestionType;
  difficulty: Difficulty;
  image_path: string | null;
  explanation: string;
  case_id: string | null;
  subjects: { name: string } | null;
};

/**
 * Which of these questions belong to a private bank the viewer can no longer
 * read? Empty for the overwhelmingly common all-public paper — the org query
 * only runs when an org question is actually present.
 */
/**
 * Exported for the question-report gate: a student may only report a
 * question they can still READ, and this is the one statement of that rule.
 */
export async function withheldQuestionIds(
  admin: ReturnType<typeof createAdminClient>,
  questionIds: string[],
  userId: string
): Promise<Set<string>> {
  if (questionIds.length === 0) return new Set();

  const { data: orgRows } = await admin
    .from("questions")
    .select("id, subjects!inner(specialties!inner(exams!inner(org_id)))")
    .in("id", questionIds)
    .not("subjects.specialties.exams.org_id", "is", null);

  const rows = (orgRows ?? []) as unknown as {
    id: string;
    subjects: { specialties: { exams: { org_id: string | null } } };
  }[];
  if (rows.length === 0) return new Set();

  const [{ data: profile }, { data: membership }] = await Promise.all([
    admin.from("profiles").select("role").eq("id", userId).maybeSingle(),
    admin
      .from("org_members")
      .select("org_id")
      .eq("user_id", userId)
      .maybeSingle(),
  ]);
  if (profile?.role === "admin") return new Set();

  return new Set(
    rows
      .filter((r) => r.subjects.specialties.exams.org_id !== membership?.org_id)
      .map((r) => r.id)
  );
}

/**
 * Full results including correct answers and explanations.
 *
 * ONLY call this for a test that is no longer in progress — the caller must
 * check `status`. This is the read path that intentionally exposes
 * correctness, so gating it is the whole point.
 */
export async function getTestResults(
  test: Test,
  userId: string
): Promise<TestResults> {
  const admin = createAdminClient();

  const { data: links } = await admin
    .from("test_questions")
    .select("question_id, position, option_order, ngn_version")
    .eq("test_id", test.id)
    .order("position");

  const questionIds = (links ?? []).map((l) => l.question_id);

  const [
    { data: questions },
    { data: options },
    { data: attempts },
    ngnItems,
  ] = await Promise.all([
      admin
        .from("questions")
        .select(
          "id, stem, type, difficulty, image_path, explanation, case_id, subjects(name)"
        )
        .in("id", questionIds.length > 0 ? questionIds : [""]),
      // position/deleted_at feed the translation hash's live option set.
      admin
        .from("question_options")
        .select("id, question_id, label, is_correct, position, deleted_at")
        .in("question_id", questionIds.length > 0 ? questionIds : [""]),
      admin
        .from("attempts")
        .select(
          "question_id, selected_option_ids, response, answer_text, is_correct, points_earned, points_possible"
        )
        .eq("test_id", test.id)
        .eq("user_id", userId),
      loadNgnItems(admin, links ?? []),
    ]);

  // Model answers exist only for OSCE questions; skip the query entirely on
  // the overwhelmingly common all-MCQ paper.
  const osceQuestionIds = ((questions ?? []) as unknown as QuestionRow[])
    .filter((q) => q.type === "osce")
    .map((q) => q.id);
  const { data: modelAnswers } =
    osceQuestionIds.length > 0
      ? await admin
          .from("question_model_answers")
          .select("question_id, model_answer")
          .in("question_id", osceQuestionIds)
      : { data: null };
  const modelAnswerById = new Map(
    (modelAnswers ?? []).map((m) => [m.question_id, m.model_answer])
  );

  // The admin client bypasses RLS, so the org wall must be applied HERE:
  // questions from a private bank are readable in review only while the
  // viewer is still a member of that org (platform admins excepted).
  // Translation sources come from the rows above — review already holds
  // stem, explanation, options and model answers, so the cache read is one
  // query rather than four.
  const liveOptionsByQuestion = new Map<string, { id: string; label: string }[]>();
  for (const o of [...(options ?? [])].sort((a, b) => a.position - b.position)) {
    if (o.deleted_at !== null) continue;
    const list = liveOptionsByQuestion.get(o.question_id) ?? [];
    list.push({ id: o.id, label: o.label });
    liveOptionsByQuestion.set(o.question_id, list);
  }
  const sources = new Map<string, TranslationSource>(
    ((questions ?? []) as unknown as QuestionRow[]).map((q) => [
      q.id,
      {
        stem: q.stem,
        explanation: q.explanation,
        modelAnswer: modelAnswerById.get(q.id) ?? null,
        options: liveOptionsByQuestion.get(q.id) ?? [],
      },
    ])
  );
  const [withheldIds, translations] = await Promise.all([
    withheldQuestionIds(admin, questionIds, userId),
    test.language
      ? loadTranslationsFor(admin, questionIds, test.language, sources)
      : Promise.resolve(new Map<string, CachedTranslation>()),
  ]);

  const questionById = new Map(
    ((questions ?? []) as unknown as QuestionRow[]).map((q) => [q.id, q])
  );
  const optionById = new Map((options ?? []).map((o) => [o.id, o]));
  const attemptByQuestion = new Map(
    (attempts ?? []).map((a) => [a.question_id, a])
  );

  const caseByQuestion = caseRefs(
    (links ?? []).map((l) => ({
      questionId: l.question_id,
      caseId: questionById.get(l.question_id)?.case_id ?? null,
    }))
  );

  const reviewQuestions: ReviewQuestion[] = (links ?? []).flatMap((link) => {
    const q = questionById.get(link.question_id);
    if (!q) return [];

    const attempt = attemptByQuestion.get(link.question_id);
    const selected = attempt?.selected_option_ids ?? [];
    const withheld = withheldIds.has(q.id);
    const translated = translations.get(q.id) ?? null;
    const ngnItem = ngnItems.get(q.id);

    return [
      {
        questionId: q.id,
        position: link.position,
        // Scores stay; the org's content does not leave with the member.
        stem: withheld ? "" : q.stem,
        type: q.type,
        difficulty: q.difficulty,
        imagePath: withheld ? null : q.image_path,
        explanation: withheld ? "" : q.explanation,
        subjectName: q.subjects?.name ?? "",
        options: withheld
          ? []
          : link.option_order.flatMap((id: string) => {
              const opt = optionById.get(id);
              return opt
                ? [{ id: opt.id, label: opt.label, isCorrect: opt.is_correct }]
                : [];
            }),
        selectedOptionIds: selected,
        ngn:
          ngnItem && !withheld
            ? {
                content: ngnItem.content,
                key: ngnItem.key,
                response: attempt?.response ?? null,
              }
            : null,
        case: caseByQuestion.get(q.id) ?? null,
        translatable: isTranslatable(q),
        answerText: withheld ? null : (attempt?.answer_text ?? null),
        modelAnswer: withheld ? null : (modelAnswerById.get(q.id) ?? null),
        isCorrect: attempt?.is_correct ?? false,
        points: attempt ? attemptPoints(attempt) : null,
        // OSCE: an attempts row exists exactly when the station was graded —
        // selected_option_ids is always empty there, so length would paint
        // every graded station "Not answered".
        answered:
          q.type === "osce"
            ? attempt !== undefined
            : isAnswered(q, { selected, response: attempt?.response }),
        // Finalize records every question of an exam paper, blanks included,
        // except the ones it could not grade.
        scored: !(q.type === "ngn" && test.mode === "exam" && !attempt),
        withheld,
        // The org's translation leaves with the member, like its stem.
        translation: withheld ? null : translated,
      },
    ];
  });

  // The chart is the org's content too, so it goes with withheld items.
  const charts = await loadCaseCharts(
    admin,
    reviewQuestions.map((q) => (q.withheld ? null : (q.case?.id ?? null)))
  );

  // Per-subject accuracy for the results bars.
  //
  // The denominator must match the headline score's, or the two contradict
  // each other. Exam mode scores credit/TOTAL — a blank is wrong. Tutor and
  // OSCE modes score credit/ANSWERED (answered = graded, for OSCE), so a
  // skipped question must not drag a subject down, and a subject with
  // nothing answered has no reading at all rather than a fabricated 0%.
  const tutorScoring = test.mode !== "exam";
  const bySubject = new Map<string, ReviewQuestion[]>();
  for (const q of reviewQuestions) {
    if (!q.scored || (tutorScoring && !q.answered)) continue;
    const list = bySubject.get(q.subjectName) ?? [];
    list.push(q);
    bySubject.set(q.subjectName, list);
  }

  const breakdown = [...bySubject]
    .map(
      ([subjectName, qs]): SubjectBreakdown => ({
        subjectName,
        total: qs.length,
        correct: qs.filter((q) => q.isCorrect).length,
        accuracy: Math.round(meanCredit(qs.map(creditOf)) * 100),
      })
    )
    .sort((a, b) => a.accuracy - b.accuracy);

  const durationSec = test.submitted_at
    ? Math.max(
        0,
        Math.round(
          (new Date(test.submitted_at).getTime() -
            new Date(test.started_at).getTime()) /
            1000
        )
      )
    : 0;

  return {
    test,
    questions: reviewQuestions,
    charts: Object.fromEntries(charts),
    breakdown,
    correct: reviewQuestions.filter((q) => q.isCorrect).length,
    total: reviewQuestions.filter((q) => q.scored).length,
    unscored: reviewQuestions.filter((q) => !q.scored).length,
    answered: reviewQuestions.filter((q) => q.answered).length,
    durationSec,
  };
}
