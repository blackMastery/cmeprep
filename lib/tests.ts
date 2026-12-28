import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import {
  loadTranslationsFor,
  translatedRevealFields,
  type CachedTranslation,
} from "@/lib/translations";
import {
  isTranslatable,
  revealFieldsAllowed,
  type TranslationSource,
} from "@/lib/translation-core";
import type { Points } from "@/lib/credit-core";
import { responseIssue, type NgnContent, type SlotMap } from "@/lib/ngn-core";
import { loadNgnContent, loadNgnItems } from "@/lib/ngn";
import { loadCaseCharts } from "@/lib/cases";
import { caseRefs, type CaseRef, type ChartPanel } from "@/lib/nclex-core";
import {
  correctOptionsInTest,
  gradeNgn,
  gradeSelection,
  scoreOsceOutcomes,
  scoreTest,
  scoreTutorTest,
} from "@/lib/scoring";
import type {
  Difficulty,
  QuestionType,
  Test,
  TestStatus,
} from "@/lib/supabase/types";

/** Network grace so a submit fired at 00:00 isn't rejected in flight. */
export const SUBMIT_GRACE_SEC = 30;

/** Per-question feedback served ONLY for revealed questions of a tutor or
 * OSCE test. */
export type TakeReveal = {
  isCorrect: boolean;
  /** Partial credit; absent or null when scored all-or-nothing. */
  points?: Points | null;
  /** Empty for OSCE stations — their answer key is modelAnswer. */
  correctOptionIds: string[];
  /** NGN only: slot id → correct choice ids. */
  answerKey?: SlotMap | null;
  explanation: string;
  /** OSCE only: the admin-authored answer key, served once graded. */
  modelAnswer?: string;
  /** Cached translations of the two fields above, projected through
   * translatedRevealFields(revealFieldsAllowed(...)) — the same gate as the
   * English — and living inside the reveal object so they can't be served
   * without it. */
  translatedExplanation?: string;
  translatedModelAnswer?: string;
};

/** A current cached translation of the question text, in tests.language.
 * Stem and options only — nothing here is answer-key material. Read-only
 * cache: the take page never calls OpenAI; the Translate button does. */
export type TakeTranslation = {
  language: string;
  stem: string;
  /** option id → translated label. */
  options: Record<string, string>;
};

export type TakeQuestion = {
  questionId: string;
  position: number;
  stem: string;
  type: QuestionType;
  difficulty: Difficulty;
  imagePath: string | null;
  subjectName: string;
  /** Options in the order frozen for this test. Never includes correctness. */
  options: { id: string; label: string }[];
  selectedOptionIds: string[];
  /** NGN only: the version of the item this paper was dealt. The answer key
   * is never part of it; that travels inside `reveal`. */
  ngn: NgnContent | null;
  /** NGN only: the staged (or graded) response. */
  response: SlotMap | null;
  /** Set on case study items; the chart is in TakeState.charts. */
  case: CaseRef | null;
  /** False hides the Translate button (see isTranslatable). */
  translatable: boolean;
  /** OSCE only: staged (or graded) free text. Null on MCQ questions. */
  answerText: string | null;
  flagged: boolean;
  /** Tutor/OSCE only: set once the reveal/grade endpoint graded and locked
   * the answer. MUST stay null for exam-mode tests so a client can never
   * render correctness mid-exam even by accident. */
  reveal: TakeReveal | null;
  /** Null when the paper has no language or nothing current is cached. */
  translation: TakeTranslation | null;
};

export type TakeState = {
  test: Test;
  questions: TakeQuestion[];
  /** Patient charts by case id. Holds every panel, later ones included: the
   * runner hides those. They can hint at an answer but are never the key. No
   * case title here, since it can name the diagnosis. */
  charts: Record<string, ChartPanel[]>;
  /** Server clock at render, so the client can correct for drift. */
  serverNow: string;
};

type QuestionRow = {
  id: string;
  stem: string;
  type: QuestionType;
  difficulty: Difficulty;
  image_path: string | null;
  /** Server-side only — feeds the translation hash, never the client. */
  explanation: string;
  case_id: string | null;
  subjects: { name: string } | null;
};

type OptionRow = {
  id: string;
  question_id: string;
  label: string;
  position: number;
  deleted_at: string | null;
};

export async function getTestForUser(
  testId: string,
  userId: string
): Promise<Test | null> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("tests")
    .select("*")
    .eq("id", testId)
    .eq("user_id", userId)
    .maybeSingle();
  return (data as Test) ?? null;
}

/**
 * Everything the take screen needs. Deliberately omits `is_correct` —
 * this payload is safe to send to an in-progress client. The ONE sanctioned
 * exception is loadRevealData below: questions of a TUTOR test whose answer
 * the reveal endpoint has already graded and locked.
 */
export async function getTakeState(
  testId: string,
  userId: string
): Promise<TakeState | null> {
  const admin = createAdminClient();

  const test = await getTestForUser(testId, userId);
  if (!test) return null;

  const { data: links } = await admin
    .from("test_questions")
    .select("question_id, position, option_order, ngn_version")
    .eq("test_id", testId)
    .order("position");

  if (!links || links.length === 0) {
    return { test, questions: [], charts: {}, serverNow: new Date().toISOString() };
  }

  const questionIds = links.map((l) => l.question_id);

  const [
    { data: questions },
    { data: options },
    { data: answers },
    ngnByQuestion,
  ] = await Promise.all([
      admin
        .from("questions")
        .select(
          "id, stem, type, difficulty, image_path, explanation, case_id, subjects(name)"
        )
        .in("id", questionIds),
      // Retired options included: the frozen option_order may still name
      // them. position/deleted_at feed the translation hash's live set.
      admin
        .from("question_options")
        .select("id, question_id, label, position, deleted_at")
        .in("question_id", questionIds),
      admin
        .from("test_answers")
        .select(
          "question_id, selected_option_ids, response, answer_text, flagged, revealed_at"
        )
        .eq("test_id", testId),
      loadNgnContent(admin, links),
    ]);

  const questionById = new Map(
    ((questions ?? []) as unknown as QuestionRow[]).map((q) => [q.id, q])
  );
  const optionRows = (options ?? []) as OptionRow[];
  const optionById = new Map(optionRows.map((o) => [o.id, o]));
  const answerByQuestion = new Map(
    (answers ?? []).map((a) => [a.question_id, a])
  );

  // The two reveal loaders are gated on their own mode, so at most one of
  // them does any work; the translation read runs alongside whichever it is,
  // and only when the paper has a language (a hash-verified cache read,
  // never OpenAI).
  const [revealByQuestion, osceRevealByQuestion, translations, charts] =
    await Promise.all([
      loadRevealData(admin, test, links, answers ?? []),
      loadOsceRevealData(admin, test, answers ?? []),
      test.language
        ? loadTakeTranslations(
            admin,
            test,
            questionIds,
            [...questionById.values()],
            optionRows
          )
        : Promise.resolve(new Map<string, CachedTranslation>()),
      loadCaseCharts(
        admin,
        [...questionById.values()].map((q) => q.case_id)
      ),
    ]);

  const caseByQuestion = caseRefs(
    links.map((l) => ({
      questionId: l.question_id,
      caseId: questionById.get(l.question_id)?.case_id ?? null,
    }))
  );

  const take: TakeQuestion[] = links.flatMap((link) => {
    const q = questionById.get(link.question_id);
    if (!q) return [];

    const answer = answerByQuestion.get(link.question_id);
    const reveal = revealByQuestion.get(link.question_id);
    const osceReveal = osceRevealByQuestion.get(link.question_id);
    const translated = translations.get(link.question_id) ?? null;

    return [
      {
        questionId: q.id,
        position: link.position,
        stem: q.stem,
        type: q.type,
        difficulty: q.difficulty,
        imagePath: q.image_path,
        subjectName: q.subjects?.name ?? "",
        options: link.option_order.flatMap((id: string) => {
          const opt = optionById.get(id);
          return opt ? [{ id: opt.id, label: opt.label }] : [];
        }),
        // For revealed questions the attempts row is the graded truth — a
        // stale autosave racing the reveal may have clobbered the staged
        // selection, but it can never touch the attempt.
        selectedOptionIds:
          reveal?.selectedOptionIds ?? answer?.selected_option_ids ?? [],
        ngn: ngnByQuestion.get(link.question_id) ?? null,
        response: reveal?.response ?? answer?.response ?? null,
        case: caseByQuestion.get(q.id) ?? null,
        translatable: isTranslatable(q),
        answerText: osceReveal?.answerText ?? answer?.answer_text ?? null,
        flagged: answer?.flagged ?? false,
        // A reveal object exists exactly when the loaders established the
        // question is revealed/graded, so `revealed` is true here and the
        // gate reduces to the mode rule (tutor: explanation only; OSCE: both).
        reveal: reveal
          ? {
              isCorrect: reveal.isCorrect,
              points: reveal.points,
              correctOptionIds: reveal.correctOptionIds,
              answerKey: reveal.answerKey,
              explanation: reveal.explanation,
              ...translatedRevealFields(
                translated,
                revealFieldsAllowed(test, true)
              ),
            }
          : osceReveal
            ? {
                ...osceReveal.reveal,
                ...translatedRevealFields(
                  translated,
                  revealFieldsAllowed(test, true)
                ),
              }
            : null,
        translation:
          translated && test.language
            ? {
                language: test.language,
                stem: translated.stem,
                options: translated.options,
              }
            : null,
      },
    ];
  });

  return {
    test,
    questions: take,
    charts: Object.fromEntries([...charts].map(([id, c]) => [id, c.panels])),
    serverNow: new Date().toISOString(),
  };
}

/**
 * Cached translations for the paper, hashed against the sources this read
 * already holds (stem, explanation, live options) plus the model answers an
 * OSCE session needs — so the cache read costs one query, not four.
 */
async function loadTakeTranslations(
  admin: ReturnType<typeof createAdminClient>,
  test: Test,
  questionIds: string[],
  questions: QuestionRow[],
  options: OptionRow[]
): Promise<Map<string, CachedTranslation>> {
  const { data: modelAnswers } =
    test.mode === "osce"
      ? await admin
          .from("question_model_answers")
          .select("question_id, model_answer")
          .in("question_id", questionIds)
      : { data: null };
  const modelAnswerById = new Map(
    (modelAnswers ?? []).map((m) => [m.question_id, m.model_answer])
  );
  const liveByQuestion = new Map<string, { id: string; label: string }[]>();
  for (const o of [...options].sort((a, b) => a.position - b.position)) {
    if (o.deleted_at !== null) continue;
    const list = liveByQuestion.get(o.question_id) ?? [];
    list.push({ id: o.id, label: o.label });
    liveByQuestion.set(o.question_id, list);
  }
  const sources = new Map<string, TranslationSource>(
    questions.map((q) => [
      q.id,
      {
        stem: q.stem,
        explanation: q.explanation,
        modelAnswer: modelAnswerById.get(q.id) ?? null,
        options: liveByQuestion.get(q.id) ?? [],
      },
    ])
  );
  return loadTranslationsFor(admin, questionIds, test.language!, sources);
}

/**
 * Whether reveal data (the explanation; for OSCE the model answer) may be
 * served for ONE question — the per-question form of what loadRevealData
 * and loadOsceRevealData establish in bulk, for routes that handle a single
 * click: tutor = the reveal lock; OSCE = the lock AND a graded attempts row
 * (a locked station without its verdict is served ungraded, see
 * loadOsceRevealData); exam = never while in progress; a finished paper
 * always. Pair with revealFieldsAllowed for the field-level rule.
 */
export async function isQuestionRevealed(
  admin: ReturnType<typeof createAdminClient>,
  test: Test,
  questionId: string
): Promise<boolean> {
  if (test.status !== "in_progress") return true;
  if (test.mode === "exam") return false;
  const { data: answer } = await admin
    .from("test_answers")
    .select("revealed_at")
    .eq("test_id", test.id)
    .eq("question_id", questionId)
    .maybeSingle();
  if (!answer?.revealed_at) return false;
  if (test.mode === "tutor") return true;
  const { data: attempt } = await admin
    .from("attempts")
    .select("id")
    .eq("test_id", test.id)
    .eq("question_id", questionId)
    .maybeSingle();
  return attempt !== null;
}

/** An attempts row's stored points; null when it was scored all-or-nothing. */
export function attemptPoints(row: {
  points_earned: number | null;
  points_possible: number | null;
}): Points | null {
  return row.points_earned === null || row.points_possible === null
    ? null
    : { earned: row.points_earned, possible: row.points_possible };
}

/** Reveal data plus the graded answer; the answer is undefined when the
 * attempts row is missing and the staged one stands. */
type RevealedAnswer = TakeReveal & {
  selectedOptionIds: string[] | undefined;
  response: SlotMap | null | undefined;
};

/**
 * The ONE sanctioned exception to "correctness never reaches an in-progress
 * client": a TUTOR-mode question whose answer the reveal endpoint has graded
 * and locked (revealed_at set). Resume must re-open those questions in their
 * explanation state. The mode gate on the first line is a security boundary —
 * exam tests must always get an empty map.
 */
async function loadRevealData(
  admin: ReturnType<typeof createAdminClient>,
  test: Test,
  links: {
    question_id: string;
    option_order: string[];
    ngn_version: number | null;
  }[],
  answers: {
    question_id: string;
    selected_option_ids: string[];
    response: SlotMap | null;
    revealed_at: string | null;
  }[]
): Promise<Map<string, RevealedAnswer>> {
  const revealed = new Map<string, RevealedAnswer>();
  if (test.mode !== "tutor") return revealed;

  const revealedRows = answers.filter((a) => a.revealed_at !== null);
  const revealedIds = revealedRows.map((a) => a.question_id);
  if (revealedIds.length === 0) return revealed;
  const stagedSelection = new Map(
    revealedRows.map((a) => [a.question_id, a.selected_option_ids])
  );
  const stagedResponse = new Map(
    revealedRows.map((a) => [a.question_id, a.response])
  );
  const isRevealed = new Set(revealedIds);

  const [
    { data: attempts },
    { data: questions },
    { data: correctOptions },
    ngnItems,
  ] = await Promise.all([
      admin
        .from("attempts")
        .select(
          "question_id, selected_option_ids, response, is_correct, points_earned, points_possible"
        )
        .eq("test_id", test.id)
        .in("question_id", revealedIds),
      admin
        .from("questions")
        .select("id, type, explanation")
        .in("id", revealedIds),
      admin
        .from("question_options")
        .select("id, question_id")
        .in("question_id", revealedIds)
        .eq("is_correct", true),
      // Keys for the revealed items ONLY, never the rest of the paper.
      loadNgnItems(
        admin,
        links.filter((l) => isRevealed.has(l.question_id))
      ),
    ]);

  const attemptByQuestion = new Map(
    (attempts ?? []).map((a) => [a.question_id, a])
  );
  const explanationById = new Map(
    (questions ?? []).map((q) => [q.id, q.explanation as string])
  );
  const typeById = new Map((questions ?? []).map((q) => [q.id, q.type]));
  const correctByQuestion = new Map<string, string[]>();
  for (const opt of correctOptions ?? []) {
    const list = correctByQuestion.get(opt.question_id) ?? [];
    list.push(opt.id);
    correctByQuestion.set(opt.question_id, list);
  }
  const frozenByQuestion = new Map(
    links.map((l) => [l.question_id, l.option_order])
  );

  for (const questionId of revealedIds) {
    // Same frozen-paper restriction as scoring — see correctOptionsInTest.
    const correctOptionIds = correctOptionsInTest(
      correctByQuestion.get(questionId) ?? [],
      frozenByQuestion.get(questionId) ?? []
    );
    // The attempt row can be missing if the reveal crashed between locking
    // and writing it (tutor finalize heals that). Grade the locked staged
    // selection rather than defaulting to incorrect — otherwise resume
    // paints a genuinely correct answer as "Incorrect" while rendering its
    // options all-green, and disagrees with the healed final score.
    const attempt = attemptByQuestion.get(questionId);
    const ngnItem = ngnItems.get(questionId);
    if (!attempt && !ngnItem && typeById.get(questionId) === "ngn") {
      // Unreadable (logged by the loader): there is no verdict to show, and
      // the option rules below would make one up.
      continue;
    }
    const graded = attempt
      ? { isCorrect: attempt.is_correct, points: attemptPoints(attempt) }
      : ngnItem
        ? gradeNgn(ngnItem, stagedResponse.get(questionId) ?? null)
        : gradeSelection(
            test.scoring_profile,
            typeById.get(questionId),
            stagedSelection.get(questionId) ?? [],
            correctOptionIds
          );
    revealed.set(questionId, {
      isCorrect: graded.isCorrect,
      points: graded.points,
      correctOptionIds,
      answerKey: ngnItem?.key ?? null,
      explanation: explanationById.get(questionId) ?? "",
      selectedOptionIds: attempt?.selected_option_ids,
      response: attempt?.response,
    });
  }

  return revealed;
}

/**
 * The OSCE sibling of loadRevealData: graded stations of an OSCE session,
 * served from their attempts rows (verdict + graded text) plus the model
 * answer. The mode gate on the first line is a security boundary — exam
 * tests must always get an empty map, and only a GRADED station may ever
 * see its model answer. A locked row with no attempts row (a crash window
 * the grade route's attempts-first ordering makes near-impossible) is served
 * ungraded so the client simply re-grades — there is no local way to heal an
 * AI verdict.
 */
async function loadOsceRevealData(
  admin: ReturnType<typeof createAdminClient>,
  test: Test,
  answers: { question_id: string; revealed_at: string | null }[]
): Promise<Map<string, { reveal: TakeReveal; answerText: string | null }>> {
  const revealed = new Map<
    string,
    { reveal: TakeReveal; answerText: string | null }
  >();
  if (test.mode !== "osce") return revealed;

  const revealedIds = answers
    .filter((a) => a.revealed_at !== null)
    .map((a) => a.question_id);
  if (revealedIds.length === 0) return revealed;

  const [{ data: attempts }, { data: questions }, { data: modelAnswers }] =
    await Promise.all([
      admin
        .from("attempts")
        .select("question_id, is_correct, answer_text")
        .eq("test_id", test.id)
        .in("question_id", revealedIds),
      admin
        .from("questions")
        .select("id, explanation")
        .in("id", revealedIds),
      admin
        .from("question_model_answers")
        .select("question_id, model_answer")
        .in("question_id", revealedIds),
    ]);

  const explanationById = new Map(
    (questions ?? []).map((q) => [q.id, q.explanation as string])
  );
  const modelAnswerById = new Map(
    (modelAnswers ?? []).map((m) => [m.question_id, m.model_answer])
  );

  for (const attempt of attempts ?? []) {
    revealed.set(attempt.question_id, {
      reveal: {
        isCorrect: attempt.is_correct,
        correctOptionIds: [],
        explanation: explanationById.get(attempt.question_id) ?? "",
        modelAnswer: modelAnswerById.get(attempt.question_id) ?? "",
      },
      answerText: attempt.answer_text,
    });
  }

  return revealed;
}

export function isExpired(test: Test, graceSec = 0): boolean {
  // Tutor sessions (expires_at null, CHECK-constrained) never expire — this
  // is what keeps finalizeIfExpired a no-op for them on every read path.
  if (test.expires_at === null) return false;
  return Date.now() > new Date(test.expires_at).getTime() + graceSec * 1000;
}

/**
 * Score a test from its staged answers and write the immutable attempts rows.
 * Idempotent: a test that is already submitted is returned untouched, so a
 * double-click or a retried beacon cannot rewrite history.
 */
export async function finalizeTest(
  testId: string,
  userId: string,
  status: Exclude<TestStatus, "in_progress"> = "submitted"
): Promise<Test | null> {
  const admin = createAdminClient();

  const test = await getTestForUser(testId, userId);
  if (!test) return null;
  if (test.status !== "in_progress") return test;

  const tutor = test.mode === "tutor";
  const osce = test.mode === "osce";
  const revealedOnly = tutor || osce;

  const [
    { data: links, error: linksError },
    { data: allStaged, error: stagedError },
    { data: revealAttempts, error: revealError },
  ] = await Promise.all([
    // option_order is needed, not just question_id — see correctOptionsInTest.
    admin
      .from("test_questions")
      .select("question_id, option_order, ngn_version")
      .eq("test_id", testId),
    admin
      .from("test_answers")
      .select(
        "question_id, selected_option_ids, response, time_spent_sec, revealed_at"
      )
      .eq("test_id", testId),
    revealedOnly
      ? admin
          .from("attempts")
          .select("question_id, selected_option_ids, response, is_correct")
          .eq("test_id", testId)
      : Promise.resolve({ data: null, error: null }),
  ]);
  // Scoring is final. A failed read here looks the same as a paper with no
  // answers, and would be recorded as one.
  const readError = linksError ?? stagedError ?? revealError;
  if (readError) {
    throw new Error(
      `Failed to load the answers for test ${testId}: ${readError.message}`
    );
  }

  // Tutor/OSCE: only REVEALED answers exist as far as scoring is concerned.
  // An unrevealed staged row is an in-flight selection (or un-checked typed
  // text) the user never committed — it must not be graded, and (unlike exam
  // mode) no attempts row may be written for it or for blanks: phantom wrong
  // answers would poison accuracy, weak areas and streaks.
  const staged = revealedOnly
    ? (allStaged ?? []).filter((a) => a.revealed_at !== null)
    : (allStaged ?? []);

  const questionIds = (links ?? []).map((l) => l.question_id);
  const frozenByQuestion = new Map<string, string[]>(
    (links ?? []).map((l) => [l.question_id, l.option_order])
  );

  const [
    { data: correctOptions, error: keyError },
    { data: types, error: typesError },
    ngnItems,
  ] = await Promise.all([
    admin
      .from("question_options")
      .select("id, question_id, is_correct")
      .in("question_id", questionIds)
      .eq("is_correct", true),
    admin.from("questions").select("id, type").in("id", questionIds),
    // The versions this paper was dealt. Throws on a failed read, like the
    // two above. An item that loads but can't be read is left out of the
    // score instead (scoreTest): throwing would block the submit for good.
    loadNgnItems(admin, links ?? []),
  ]);
  // Grading against a failed read would permanently record wrong verdicts.
  if (keyError || typesError) {
    throw new Error(
      `Failed to load the answer key for test ${testId}: ${(keyError ?? typesError)!.message}`
    );
  }
  const typeById = new Map(types.map((q) => [q.id, q.type]));

  const correctByQuestion = new Map<string, string[]>();
  for (const opt of correctOptions ?? []) {
    const list = correctByQuestion.get(opt.question_id) ?? [];
    list.push(opt.id);
    correctByQuestion.set(opt.question_id, list);
  }

  // Tutor: the reveal-time attempts row is the graded truth for a revealed
  // question — a stale autosave racing the reveal can clobber the STAGED
  // selection (revealed_at intact), and grading that here would overwrite
  // the verdict the user was shown mid-session. Staged is only the fallback
  // for a reveal that crashed between its lock and its attempts write.
  const attemptSelection = new Map<string, string[]>(
    (revealAttempts ?? []).map((a) => [a.question_id, a.selected_option_ids])
  );
  const answers = new Map<string, string[]>(
    staged.map((a) => [
      a.question_id,
      (tutor ? attemptSelection.get(a.question_id) : undefined) ??
        a.selected_option_ids,
    ])
  );
  // The same precedence for NGN responses. `??` would be wrong here: a graded
  // null must not fall back to a staged response.
  const attemptResponse = new Map<string, SlotMap | null>(
    (revealAttempts ?? []).map((a) => [a.question_id, a.response])
  );
  const responses = new Map<string, SlotMap | null>(
    staged.map((a) => [
      a.question_id,
      tutor && attemptResponse.has(a.question_id)
        ? attemptResponse.get(a.question_id)!
        : a.response,
    ])
  );
  const timeByQuestion = new Map<string, number>(
    staged.map((a) => [a.question_id, a.time_spent_sec ?? 0])
  );

  const scoreQuestions = questionIds.map((id) => {
    const ngnItem = ngnItems.get(id);
    const response = responses.get(id) ?? null;
    if (ngnItem && response) {
      const issue = responseIssue(ngnItem.content, response);
      // Scored as blank (gradeNgn). Autosave refuses these, so one here is
      // worth knowing about, but not worth losing the whole submit over.
      if (issue) console.error("invalid NGN response", testId, id, issue);
    }
    return {
      questionId: id,
      type: typeById.get(id),
      // Score against the paper the student actually sat, not the question as
      // it looks now — an admin may have edited it since.
      correctOptionIds: correctOptionsInTest(
        correctByQuestion.get(id) ?? [],
        frozenByQuestion.get(id) ?? []
      ),
      ...(ngnItem ? { ngn: { ...ngnItem, response } } : {}),
    };
  });

  // The paper's own frozen profile, never the exam's current one.
  const profile = test.scoring_profile;

  // Tutor score is credit/answered — blanks are allowed at Finish and must
  // not count against the user (completion is tracked separately).
  // OSCE: verdicts already live in the attempts rows written by the grade
  // route — every attempts row IS a graded station (they are written before
  // the lock). Nothing can be re-derived locally (that would take an OpenAI
  // call), so finalize only aggregates; scoreOsceOutcomes returns an empty
  // questions list precisely so no attempts writes happen below.
  const result = osce
    ? scoreOsceOutcomes(
        questionIds.length,
        (revealAttempts ?? []).map((a) => ({ isCorrect: a.is_correct }))
      )
    : tutor
      ? scoreTutorTest(scoreQuestions, answers, profile)
      : scoreTest(scoreQuestions, answers, profile);

  const attemptRows = result.questions
    // Tutor: attempts for revealed questions only (see `staged` above). The
    // reveal endpoint already wrote these rows; this deterministic re-upsert
    // is a no-op that also heals a reveal that crashed before its write.
    .filter((q) => !tutor || q.answered)
    .map((q) => ({
      test_id: testId,
      user_id: userId,
      question_id: q.questionId,
      selected_option_ids: q.selectedOptionIds,
      response: q.response,
      is_correct: q.isCorrect,
      points_earned: q.points?.earned ?? null,
      points_possible: q.points?.possible ?? null,
      time_spent_sec: timeByQuestion.get(q.questionId) ?? null,
    }));

  // Write the immutable answer log FIRST. If this fails the test must stay
  // in_progress rather than becoming a submitted test with no analytics
  // behind it — that inconsistency is unrecoverable without a backfill.
  if (attemptRows.length > 0) {
    // onConflict keeps this idempotent if a previous run partially completed.
    const { error: attemptsError } = await admin
      .from("attempts")
      .upsert(attemptRows, { onConflict: "test_id,question_id" });

    if (attemptsError) {
      throw new Error(
        `Failed to record attempts for test ${testId}: ${attemptsError.message}`
      );
    }
  }

  const { data: updated, error: updateError } = await admin
    .from("tests")
    .update({
      status,
      score: result.percentage,
      answered_questions: result.answered,
      submitted_at: new Date().toISOString(),
    })
    .eq("id", testId)
    .eq("status", "in_progress") // guard against a concurrent submit
    .select("*")
    .maybeSingle();

  if (updateError) {
    throw new Error(
      `Failed to finalize test ${testId}: ${updateError.message}`
    );
  }

  // No row back means a concurrent request finalized it first — re-read.
  return ((updated as Test) ?? (await getTestForUser(testId, userId)))!;
}

/**
 * Called by any read path. If the deadline passed while the user was away,
 * score whatever was staged rather than leaving the test hanging.
 */
export async function finalizeIfExpired(
  test: Test,
  userId: string
): Promise<Test> {
  if (test.status !== "in_progress") return test;
  if (!isExpired(test, SUBMIT_GRACE_SEC)) return test;
  const finalized = await finalizeTest(test.id, userId, "submitted");
  return finalized ?? test;
}
