import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/lib/auth";
import { saveAnswersSchema } from "@/lib/validation";
import { responseIssue } from "@/lib/ngn-core";
import { loadNgnContent } from "@/lib/ngn";
import { getTestForUser, isExpired, SUBMIT_GRACE_SEC } from "@/lib/tests";

/**
 * PATCH /api/tests/[id]/answers — autosave staged selections and flags.
 * Accepts a batch so the unload beacon can flush everything at once.
 */
export async function PATCH(
  request: Request,
  ctx: RouteContext<"/api/tests/[id]/answers">
) {
  const { id } = await ctx.params;

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = saveAnswersSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const test = await getTestForUser(id, user.id);
  if (!test) {
    return NextResponse.json({ error: "Test not found" }, { status: 404 });
  }
  if (test.status !== "in_progress") {
    return NextResponse.json(
      { error: "Test already submitted" },
      { status: 409 }
    );
  }
  if (isExpired(test, SUBMIT_GRACE_SEC)) {
    return NextResponse.json({ error: "expired" }, { status: 410 });
  }

  const admin = createAdminClient();

  // Only accept answers for questions that actually belong to this test.
  const [{ data: links }, revealedRes] = await Promise.all([
    admin.from("test_questions").select("question_id, ngn_version").eq("test_id", id),
    // Tutor/OSCE only — exam rows can never be revealed, so exam autosaves
    // (the hottest write path) skip the extra query. Best-effort filter: the
    // rare reveal landing between this read and the upsert can still clobber
    // the staged selection, but never revealed_at (not in `rows`), and both
    // resume (getTakeState) and finalize treat the attempts row as the
    // graded truth for revealed questions, so the stale write is inert.
    test.mode !== "exam"
      ? admin
          .from("test_answers")
          .select("question_id")
          .eq("test_id", id)
          .not("revealed_at", "is", null)
      : Promise.resolve({ data: null }),
  ]);
  const allowed = new Set((links ?? []).map((l) => l.question_id));
  const locked = new Set((revealedRes.data ?? []).map((r) => r.question_id));

  // One row per question, the last entry winning: Postgres refuses an upsert
  // that touches the same row twice, which would lose the whole batch.
  const latest = new Map(parsed.data.answers.map((a) => [a.questionId.toLowerCase(), a]));
  const accepted = [...latest.values()].filter(
    (a) => allowed.has(a.questionId) && !locked.has(a.questionId)
  );

  // NGN responses are checked against the item as dealt, so an over-picked
  // slot is refused here rather than scored as blank at the end. The item is
  // only read when the batch holds one. One refused answer never costs the
  // others: refusing the whole batch would lose good answers with it. The
  // `saved` count in the reply tells the client the rest were kept.
  const answered = new Map(accepted.map((a) => [a.questionId, a.response]));
  const ngnLinks = (links ?? []).filter(
    (l) => l.ngn_version !== null && answered.has(l.question_id)
  );
  let contents: Awaited<ReturnType<typeof loadNgnContent>>;
  try {
    contents = await loadNgnContent(
      admin,
      ngnLinks.filter((l) => answered.get(l.question_id))
    );
  } catch (error) {
    console.error("autosave could not load NGN items", error);
    return NextResponse.json({ error: "Could not save" }, { status: 500 });
  }
  const refused = new Set<string>();
  for (const { question_id } of ngnLinks) {
    const response = answered.get(question_id);
    if (!response) continue;
    const content = contents.get(question_id);
    // An unreadable item (logged by the loader) can't be checked, so its
    // response is kept as sent; grading checks it again.
    if (content && responseIssue(content, response) !== null) {
      refused.add(question_id);
    }
  }
  const isNgn = new Set(ngnLinks.map((l) => l.question_id));

  const rows = accepted
    .filter((a) => !refused.has(a.questionId))
    .map((a) => ({
      test_id: id,
      question_id: a.questionId,
      selected_option_ids: isNgn.has(a.questionId) ? [] : a.selectedOptionIds,
      // On EVERY row, null included: a bulk upsert needs uniform keys.
      response: isNgn.has(a.questionId) ? (a.response ?? null) : null,
      // Keyed off the MODE, not per-row presence: PostgREST bulk upserts
      // need uniform keys across rows, and only OSCE sessions stage text —
      // an MCQ batch must not null out columns it never carries.
      ...(test.mode === "osce" ? { answer_text: a.answerText ?? null } : {}),
      flagged: a.flagged ?? false,
      time_spent_sec: a.timeSpentSec ?? 0,
      updated_at: new Date().toISOString(),
    }));

  if (rows.length > 0) {
    const { error } = await admin
      .from("test_answers")
      .upsert(rows, { onConflict: "test_id,question_id" });

    if (error) {
      return NextResponse.json({ error: "Could not save" }, { status: 500 });
    }
  }

  // Reported only once the rest are safe, so the student still sees that
  // something was not saved.
  if (refused.size > 0) {
    return NextResponse.json(
      { error: "Invalid answer", saved: rows.length },
      { status: 400 }
    );
  }
  if (rows.length === 0) {
    return NextResponse.json({ saved: 0 });
  }

  return NextResponse.json({ saved: rows.length, at: new Date().toISOString() });
}

/** The same save, sent as the page closes: navigator.sendBeacon can only POST. */
export const POST = PATCH;
