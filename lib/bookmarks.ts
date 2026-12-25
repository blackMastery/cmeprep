import "server-only";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { QuestionType } from "@/lib/supabase/types";
import type { NgnContent, SlotMap } from "@/lib/ngn-core";
import { loadNgnItems } from "@/lib/ngn";
import type { Points } from "@/lib/credit-core";
import type { NgnItem } from "@/lib/scoring";
import { openReportsFor } from "@/lib/question-reports";

export const BOOKMARKS_PAGE_SIZE = 20;

export type BookmarkDetailOption = {
  id: string;
  label: string;
  isCorrect: boolean;
};

export type BookmarkRow = {
  questionId: string;
  bookmarkedAt: string;
  /** Question got unpublished or soft-deleted after bookmarking. */
  unavailable: boolean;
  stem: string;
  type: QuestionType;
  imagePath: string | null;
  subjectName: string;
  note: string | null;
  /** The learner has an open "this question is broken" report on it. */
  reported: boolean;
  lastAttempt: {
    answeredAt: string;
    isCorrect: boolean;
    /** Null = scored all-or-nothing. */
    points: Points | null;
    selectedOptionIds: string[];
    /** NGN only. */
    response: SlotMap | null;
  } | null;
  /**
   * Options (with correctness) + explanation — present ONLY when the user has
   * an attempts row for the question. Same justification as the review page
   * (lib/results.ts): answers are served once the learner has genuinely
   * attempted the question, never before.
   */
  detail: {
    options: BookmarkDetailOption[];
    /** NGN only: the version last attempted, with its key. */
    ngn: { content: NgnContent; key: SlotMap } | null;
    explanation: string;
  } | null;
};

export type BookmarksPage = {
  rows: BookmarkRow[];
  total: number;
  page: number;
  pageCount: number;
};

/**
 * PostgREST resolves the FK embed at runtime; the hand-maintained Database
 * type has no relationship metadata, so the embedded row is typed by hand
 * and cast — same idiom as lib/admin/questions.ts.
 */
type EmbeddedBookmark = {
  question_id: string;
  created_at: string;
  questions: {
    id: string;
    stem: string;
    type: QuestionType;
    image_path: string | null;
    subjects: { name: string } | null;
  } | null;
};

export async function getBookmarksPage(
  userId: string,
  page: number
): Promise<BookmarksPage> {
  const supabase = await createClient();
  const safePage = Math.max(1, page);
  const from = (safePage - 1) * BOOKMARKS_PAGE_SIZE;

  // RLS'd: bookmarks are own-row; the questions embed comes back null for
  // anything the learner may no longer see (unpublished / soft-deleted /
  // another org's). `explanation` must stay out of this select: the column is
  // revoked from client roles, so naming it fails the whole query.
  const { data, count } = await supabase
    .from("bookmarks")
    .select(
      "question_id, created_at, questions(id, stem, type, image_path, subjects(name))",
      { count: "exact" }
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .range(from, from + BOOKMARKS_PAGE_SIZE - 1);

  const bookmarks = (data ?? []) as unknown as EmbeddedBookmark[];
  const questionIds = bookmarks.map((b) => b.question_id);
  const total = count ?? 0;

  if (questionIds.length === 0) {
    return {
      rows: [],
      total,
      page: safePage,
      pageCount: Math.max(1, Math.ceil(total / BOOKMARKS_PAGE_SIZE)),
    };
  }

  const [{ data: notes }, { data: attempts }, reports] = await Promise.all([
    supabase
      .from("notes")
      .select("question_id, body")
      .eq("user_id", userId)
      .in("question_id", questionIds),
    supabase
      .from("attempts")
      .select(
        "question_id, test_id, selected_option_ids, response, is_correct, points_earned, points_possible, answered_at"
      )
      .eq("user_id", userId)
      .in("question_id", questionIds)
      .order("answered_at", { ascending: false }),
    openReportsFor(userId, questionIds),
  ]);
  const reportedIds = new Set(reports.map((r) => r.questionId));

  const noteByQuestion = new Map<string, string>();
  for (const n of notes ?? []) noteByQuestion.set(n.question_id, n.body);

  // Rows are newest-first; keep the first (latest) attempt per question.
  const latestAttempt = new Map<
    string,
    NonNullable<BookmarkRow["lastAttempt"]> & { testId: string | null }
  >();
  for (const a of attempts ?? []) {
    if (!latestAttempt.has(a.question_id)) {
      latestAttempt.set(a.question_id, {
        answeredAt: a.answered_at,
        isCorrect: a.is_correct,
        points:
          a.points_earned === null || a.points_possible === null
            ? null
            : { earned: a.points_earned, possible: a.points_possible },
        selectedOptionIds: (a.selected_option_ids ?? []) as string[],
        response: a.response,
        testId: a.test_id,
      });
    }
  }

  // Correctness and explanations are service-role-only (both are revoked from
  // clients). Fetch them strictly for questions this user has attempted — the
  // same gate the review page applies — and that the RLS'd embed above still
  // returned, so the admin client never widens what the learner may see.
  const attemptedIds = bookmarks
    .filter((b) => b.questions !== null && latestAttempt.has(b.question_id))
    .map((b) => b.question_id);
  const optionsByQuestion = new Map<string, BookmarkDetailOption[]>();
  const explanationByQuestion = new Map<string, string>();
  let ngnItems = new Map<string, NgnItem>();
  if (attemptedIds.length > 0) {
    const admin = createAdminClient();
    const [{ data: options }, { data: explanations }] = await Promise.all([
      admin
        .from("question_options")
        .select("id, question_id, label, is_correct, position")
        .in("question_id", attemptedIds)
        .is("deleted_at", null)
        .order("position", { ascending: true }),
      admin.from("questions").select("id, explanation").in("id", attemptedIds),
    ]);

    // The version last attempted, so the stored response lines up with it.
    const attemptedNgn = bookmarks
      .filter((b) => b.questions?.type === "ngn" && latestAttempt.has(b.question_id))
      .map((b) => b.question_id);
    if (attemptedNgn.length > 0) {
      const { data: dealt } = await admin
        .from("test_questions")
        .select("test_id, question_id, ngn_version")
        .in("question_id", attemptedNgn)
        .in(
          "test_id",
          attemptedNgn.flatMap((id) => latestAttempt.get(id)?.testId ?? [])
        );
      ngnItems = await loadNgnItems(
        admin,
        (dealt ?? []).filter(
          (d) => latestAttempt.get(d.question_id)?.testId === d.test_id
        )
      );
    }

    for (const q of explanations ?? []) {
      explanationByQuestion.set(q.id, q.explanation);
    }
    for (const opt of options ?? []) {
      const list = optionsByQuestion.get(opt.question_id) ?? [];
      // Live options in editorial order — outside a test there is no frozen
      // option_order to honour.
      list.push({ id: opt.id, label: opt.label, isCorrect: opt.is_correct });
      optionsByQuestion.set(opt.question_id, list);
    }
  }

  const rows: BookmarkRow[] = bookmarks.map((b) => {
    const q = b.questions;
    const attempt = latestAttempt.get(b.question_id) ?? null;
    const options = optionsByQuestion.get(b.question_id);
    const ngnItem = ngnItems.get(b.question_id);

    return {
      questionId: b.question_id,
      bookmarkedAt: b.created_at,
      unavailable: q === null,
      stem: q?.stem ?? "",
      type: q?.type ?? "mcq_single",
      imagePath: q?.image_path ?? null,
      subjectName: q?.subjects?.name ?? "",
      note: noteByQuestion.get(b.question_id) ?? null,
      reported: reportedIds.has(b.question_id),
      lastAttempt: attempt && {
        answeredAt: attempt.answeredAt,
        isCorrect: attempt.isCorrect,
        points: attempt.points,
        selectedOptionIds: attempt.selectedOptionIds,
        response: attempt.response,
      },
      // OSCE questions have no options — an attempt alone unlocks their
      // explanation (the model answer stays server-side, deliberately).
      detail:
        q &&
        attempt &&
        (q.type === "osce" || ngnItem || (options && options.length > 0))
          ? {
              options: options ?? [],
              ngn: ngnItem
                ? { content: ngnItem.content, key: ngnItem.key }
                : null,
              explanation: explanationByQuestion.get(b.question_id) ?? "",
            }
          : null,
    };
  });

  return {
    rows,
    total,
    page: safePage,
    pageCount: Math.max(1, Math.ceil(total / BOOKMARKS_PAGE_SIZE)),
  };
}
