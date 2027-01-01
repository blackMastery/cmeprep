import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/lib/auth";
import { resolveNewTestLanguage } from "@/lib/translations";
import {
  assignmentModeSchema,
  createTestSchema,
  planGoalsDocSchema,
  startPlanGoalSchema,
  uuid,
} from "@/lib/validation";
import { examAccessFrom, orgGrantContextFrom } from "@/lib/entitlements";
import {
  canAccessExam,
  consumesTrialCredit,
  maxQuestionsFor,
} from "@/lib/entitlements-core";
import {
  countsTowardDeptAssignment,
  guyanaDay,
  mondayOf,
  orgDeniedMessage,
} from "@/lib/orgs-core";
import {
  pickSessionQuestions,
  prescriptionForGoal,
  type PlanPrescription,
} from "@/lib/plan-core";
import { retryPoolQuestionIds } from "@/lib/plan";
import { loadDealableCases } from "@/lib/cases";
import { dealPaper } from "@/lib/nclex-core";
import { latestNgnVersionNumbers } from "@/lib/ngn";
import { fetchAllRows } from "@/lib/fetch-all";
import { shuffle } from "@/lib/scoring";
import type {
  OrgAssignment,
  QuestionType,
  StudyPlanWeek,
  TestConfig,
} from "@/lib/supabase/types";

/**
 * POST /api/tests — create a test: a timed exam, an untimed tutor session,
 * or an untimed OSCE station session (free-text, AI-graded, paid-only).
 *
 * Server-authoritative: picks the questions, freezes the option order, sets
 * expires_at (exam mode only — tutor/OSCE sessions never expire), and
 * consumes a trial credit atomically. The response contains no correctness
 * data.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  if (user.profile.banned_at) {
    return NextResponse.json({ error: "Account suspended" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const admin = createAdminClient();

  // ── Assignment launch: the SERVER supplies the config, verbatim from the
  // prescription — the client sends only the assignment id (SPEC §7).
  let assignment: OrgAssignment | null = null;
  const rawAssignmentId =
    typeof body === "object" && body !== null && "assignmentId" in body
      ? String((body as Record<string, unknown>).assignmentId)
      : null;
  if (rawAssignmentId !== null) {
    const assignmentId = uuid().safeParse(rawAssignmentId);
    if (!assignmentId.success) {
      return NextResponse.json({ error: "Unknown assignment" }, { status: 404 });
    }
    const { data } = await admin
      .from("org_assignments")
      .select("*")
      .eq("id", assignmentId.data)
      .is("deleted_at", null)
      .maybeSingle();
    assignment = (data as OrgAssignment | null) ?? null;
    if (!assignment) {
      return NextResponse.json({ error: "Unknown assignment" }, { status: 404 });
    }

    // Addressed to this member? Membership + (all | targeted | department
    // cohort). Late starts are allowed — a late completion beats none, and
    // it is flagged.
    const [{ data: membership }, { data: target }] = await Promise.all([
      admin
        .from("org_members")
        .select("org_id, department_id, department_changed_at")
        .eq("user_id", user.id)
        .eq("org_id", assignment.org_id)
        .maybeSingle(),
      admin
        .from("org_assignment_targets")
        .select("user_id")
        .eq("assignment_id", assignment.id)
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);
    const addressed =
      membership !== null &&
      (assignment.audience === "all" ||
        (assignment.audience === "selected" && target !== null) ||
        (assignment.audience === "department" &&
          countsTowardDeptAssignment(membership, assignment)));
    if (!addressed) {
      return NextResponse.json({ error: "Unknown assignment" }, { status: 404 });
    }
  }

  // The member may launch an assignment in the other mode ("do this mock as
  // practice") — completions still count, labeled with the mode actually used.
  // Pinned to exam/tutor: an assignment prescribes MCQ questions, which an
  // OSCE session could never grade.
  let modeOverride: "exam" | "tutor" | null = null;
  if (
    assignment &&
    typeof body === "object" &&
    body !== null &&
    "mode" in body
  ) {
    const override = assignmentModeSchema.safeParse(
      (body as Record<string, unknown>).mode
    );
    if (!override.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    modeOverride = override.data;
  }

  // ── Plan-goal launch (SPEC §17): like an assignment, the SERVER supplies
  // the config — the client sends only { planWeekId, goalId } and the frozen
  // week row is the prescription. The `.eq("user_id")` on the load is the
  // ownership wall (admin client bypasses RLS); the goal→config rules live
  // in prescriptionForGoal (lib/plan-core.ts), where vitest pins them.
  let planPrescription: PlanPrescription | null = null;
  /** Kicked off as soon as the focus subject is known — resolves alongside
   * the candidates query so seeding costs no extra serial round trip. */
  let retryPoolPromise: Promise<string[]> | null = null;
  if (
    !assignment &&
    typeof body === "object" &&
    body !== null &&
    "planWeekId" in body
  ) {
    const parsedPlan = startPlanGoalSchema.safeParse(body);
    if (!parsedPlan.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    const { data: weekRow } = await admin
      .from("study_plan_weeks")
      .select("*")
      .eq("id", parsedPlan.data.planWeekId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!weekRow) {
      return NextResponse.json({ error: "Unknown plan goal" }, { status: 404 });
    }
    const week = weekRow as StudyPlanWeek;
    // A stale tab must not launch last week's prescription.
    if (week.week_start !== mondayOf(guyanaDay(new Date()))) {
      return NextResponse.json(
        {
          error: "plan_week_ended",
          message: "That plan week has ended — refresh your plan.",
        },
        { status: 400 }
      );
    }
    const doc = planGoalsDocSchema.safeParse(week.goals);
    const goal = doc.success
      ? doc.data.goals.find((g) => g.id === parsedPlan.data.goalId)
      : undefined;
    if (!goal) {
      return NextResponse.json({ error: "Unknown plan goal" }, { status: 404 });
    }
    // Mocks span every subject of the exam that has published questions. The
    // full count, not mcq_question_count: that leaves case studies out, and a
    // subject holding only those still has something to deal. A subject with
    // only OSCE stations adds nothing, as the candidates query skips them.
    const { data: roster } = await admin
      .from("exam_subject_counts")
      .select("subject_id, question_count")
      .eq("exam_id", week.exam_id);
    const prescription = prescriptionForGoal(
      goal,
      week.exam_id,
      (roster ?? [])
        .filter((s) => s.question_count > 0)
        .map((s) => s.subject_id)
    );
    if (prescription === "not_launchable") {
      // total_questions is a target, not a session — the UI links it to the
      // wizard instead of a Start button.
      return NextResponse.json({ error: "Unknown plan goal" }, { status: 404 });
    }
    if (prescription === "no_questions") {
      return NextResponse.json(
        {
          error: "no_questions",
          message: "No published questions in this examination yet.",
        },
        { status: 422 }
      );
    }
    planPrescription = prescription;
    if (prescription.seedSubjectId !== null) {
      retryPoolPromise = retryPoolQuestionIds(
        user.id,
        prescription.seedSubjectId
      );
    }
  }

  const parsed =
    assignment || planPrescription ? null : createTestSchema.safeParse(body);
  if (parsed && !parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request" },
      { status: 400 }
    );
  }

  const {
    examId,
    subjectIds,
    difficulty,
    numQuestions: requestedQuestions,
    durationMin,
    mode,
  } =
    assignment
      ? {
          examId: assignment.config.exam_id ?? "",
          subjectIds: assignment.config.subject_ids,
          difficulty: assignment.config.difficulty,
          numQuestions: assignment.config.num_questions,
          // Tutor prescriptions carry no duration; if the member overrides
          // one INTO exam mode, default to a minute per question so the
          // override never dies for lack of a timer setting.
          durationMin: Math.round(
            (assignment.config.duration_sec ??
              assignment.config.num_questions * 60) / 60
          ),
          mode: modeOverride ?? assignment.config.mode ?? ("exam" as const),
        }
      : (planPrescription ?? parsed!.data);
  if (!examId) {
    return NextResponse.json({ error: "Unknown assignment" }, { status: 404 });
  }
  // createTestSchema guarantees this pair for wizard requests; assignments
  // get the fallback above. Belt-and-braces so exam inserts can never trip
  // the tests_expires_at_by_mode CHECK with a null deadline.
  if (mode === "exam" && durationMin === undefined) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  // ── Translation language, frozen on the paper (resolveTranslationLanguage
  // with nothing frozen yet). The wizard sends a code, `null` for an
  // explicit "English only", or nothing; a since-disabled explicit choice is
  // refused, a since-disabled profile default quietly means English.
  // Assignment and plan launches carry no choice — profile default.
  const requestedLanguage = parsed?.success ? parsed.data.language : undefined;
  const { language, refused } = await resolveNewTestLanguage(
    requestedLanguage,
    user.profile.preferred_language
  );
  if (refused) {
    return NextResponse.json(
      {
        error: "language_not_enabled",
        message: "That translation language isn't available.",
      },
      { status: 400 }
    );
  }

  // ── Entitlement: a paid plan buys ONE exam. This is the hard block — the
  // wizard only renders locks. Trial users pass for any exam on sale; the
  // quota below is their limiter. Checked BEFORE the trial claim, so a
  // blocked request never burns a credit. The exam row is fetched for its
  // org_id: private banks are members-only and the admin client bypasses the
  // RLS that would otherwise enforce that wall.
  const [access, { data: exam }] = await Promise.all([
    examAccessFrom(admin, user.id, user.profile.role),
    admin
      .from("exams")
      .select("id, org_id, is_active, scoring_profile")
      .eq("id", examId)
      .maybeSingle(),
  ]);
  if (
    !exam ||
    !canAccessExam(access, {
      id: exam.id,
      orgId: exam.org_id,
      isActive: exam.is_active,
    })
  ) {
    // Default copy assumes a personal purchase is the fix. When the block is
    // org-shaped — an assignment (the ORG chose this exam), or the caller's
    // own org's private bank — say what the org's billing state actually is
    // instead, so members don't go looking for a plan they can't buy.
    let message = "Your subscription doesn't include that examination.";
    if (exam && (assignment || exam.org_id !== null)) {
      const orgCtx = await orgGrantContextFrom(admin, user.id);
      if (orgCtx && (exam.org_id === null || exam.org_id === orgCtx.org_id)) {
        message = orgDeniedMessage(orgCtx, new Date());
      }
    }
    return NextResponse.json(
      { error: "exam_locked", message },
      { status: 403 }
    );
  }

  // ── Integrity: every chosen subject must belong to the chosen exam.
  // Checked BEFORE the trial claim so no refund path is needed.
  const { data: examSubjects, error: examCheckError } = await admin
    .from("subjects")
    .select("id, specialties!inner(exam_id)")
    .in("id", subjectIds)
    .eq("specialties.exam_id", examId);

  if (examCheckError) {
    return NextResponse.json({ error: "Could not start test" }, { status: 500 });
  }
  if ((examSubjects?.length ?? 0) !== subjectIds.length) {
    return NextResponse.json(
      {
        error: "exam_mismatch",
        message: "Those subjects don't belong to the chosen exam.",
      },
      { status: 400 }
    );
  }

  // ── Trial quota: one atomic statement, so two concurrent requests can
  // never both consume the final credit. Org-COVERED exams are unmetered —
  // the org bought this exam (or comps everything, or owns the bank), so a
  // trial-ROLE member neither burns a credit nor gets blocked at zero on it;
  // anything outside the org's coverage rides the quota as usual (SPEC §3).
  const consumesTrial = consumesTrialCredit(user.profile.role, access, {
    id: exam.id,
    orgId: exam.org_id,
  });

  // ── OSCE is paid-only: every graded station is a real OpenAI call, so the
  // trial quota doesn't cover it. `consumesTrial` is exactly "this access
  // rides the trial" — org-covered trial-role members pass (the org paid).
  // Known seam: a just-paid user whose role hasn't synced from 'trial' yet is
  // briefly blocked here.
  // ── Trial sessions are short: clamp rather than reject, so a plan
  // prescription (SESSION_QUESTIONS) or an older wizard still starts a test
  // instead of dead-ending. Assignments are org-covered and never clamped.
  const numQuestions = maxQuestionsFor(consumesTrial, requestedQuestions);

  if (mode === "osce" && consumesTrial) {
    return NextResponse.json(
      {
        error: "osce_requires_subscription",
        message: "OSCE stations are part of the paid plan. Upgrade to practise them.",
      },
      { status: 403 }
    );
  }

  if (consumesTrial) {
    const { data: claimed, error: claimError } = await admin
      .from("profiles")
      .update({ trials_used: user.profile.trials_used + 1 })
      .eq("id", user.id)
      .lt("trials_used", user.profile.trials_limit)
      .eq("trials_used", user.profile.trials_used)
      .select("trials_used")
      .maybeSingle();

    if (claimError) {
      return NextResponse.json(
        { error: "Could not start test" },
        { status: 500 }
      );
    }
    if (!claimed) {
      return NextResponse.json(
        {
          error: "trial_limit_reached",
          message:
            "You've used all your free practice tests. Upgrade to keep going.",
        },
        { status: 403 }
      );
    }
  }

  // ── Select candidate questions. The type filter is load-bearing BOTH
  // ways: an OSCE session grades only free-text stations, and an MCQ test
  // that picked up an option-less OSCE question would deal an unanswerable
  // paper — publishing one OSCE question must never corrupt MCQ tests.
  // The whole pool is read, however large: any cap would make the questions
  // past it impossible to ever be dealt.
  // Whole cases are loaded beside it; OSCE sessions never hold one.
  const casesPromise =
    mode === "osce"
      ? Promise.resolve([])
      : loadDealableCases(admin, { examId, subjectIds, difficulty }).catch(
          (error) => {
            console.error("could not load case studies", error);
            return null;
          }
        );
  const { data: candidates, error: qError } = await fetchAllRows((from, to) => {
    let query = admin
      .from("questions")
      .select("id, subject_id, type")
      .eq("is_published", true)
      .is("deleted_at", null)
      // Case items only make sense together and in order: they come in
      // through loadDealableCases, never one at a time.
      .is("case_id", null)
      .in("subject_id", subjectIds);

    query =
      mode === "osce" ? query.eq("type", "osce") : query.neq("type", "osce");

    if (difficulty !== "mixed") {
      query = query.eq("difficulty", difficulty);
    }

    return query.order("id").range(from, to);
  });

  const cases = await casesPromise;

  if (qError || !cases) {
    await refundTrial(consumesTrial, user.id, user.profile.trials_used);
    return NextResponse.json(
      { error: "Could not load questions" },
      { status: 500 }
    );
  }

  if (candidates.length === 0 && cases.length === 0) {
    await refundTrial(consumesTrial, user.id, user.profile.trials_used);
    return NextResponse.json(
      {
        error: "no_questions",
        message:
          "No published questions match those filters yet. Try widening your selection.",
      },
      { status: 422 }
    );
  }

  // ── Retry seeding (plan focus sessions only): ~30% of the session comes
  // from questions whose latest attempt was wrong, the rest is a fresh draw
  // (pickSessionQuestions, plan-core — the mix rules are unit-tested there).
  // Entirely server-side; the response stays { id }.
  // Cases take their places first (dealPaper), so the mix applies to the rest.
  const retryPool = retryPoolPromise ? new Set(await retryPoolPromise) : null;
  const drawn = dealPaper<{ id: string; type: QuestionType }>({
    target: numQuestions,
    cases,
    pickStandalone: (count) =>
      retryPool
        ? pickSessionQuestions(
            candidates,
            retryPool,
            Math.min(count, candidates.length),
            shuffle
          )
        : shuffle(candidates).slice(0, count),
    shuffle,
  });

  // ── Pin the version of each NGN item, so editing it later can't change
  // this paper. One without a version can't be shown or graded; publishing
  // prevents that, so meeting one means the row was changed by hand.
  let ngnVersions: Map<string, number>;
  try {
    ngnVersions = await latestNgnVersionNumbers(
      admin,
      drawn.filter((q) => q.type === "ngn").map((q) => q.id)
    );
  } catch (error) {
    console.error("could not pin NGN versions", error);
    await refundTrial(consumesTrial, user.id, user.profile.trials_used);
    return NextResponse.json(
      { error: "Could not load questions" },
      { status: 500 }
    );
  }
  const picked = drawn.filter((q) => {
    const dealable = q.type !== "ngn" || ngnVersions.has(q.id);
    if (!dealable) console.error("published NGN question has no version", q.id);
    return dealable;
  });
  if (picked.length === 0) {
    await refundTrial(consumesTrial, user.id, user.profile.trials_used);
    return NextResponse.json(
      { error: "Could not load questions" },
      { status: 500 }
    );
  }

  // ── Freeze option order per question — in authored (position) order.
  // Explanations reference options by their imported letters ("choice B"),
  // so shuffling here would desynchronise the prose from the screen.
  const { data: options, error: optError } = await admin
    .from("question_options")
    .select("id, question_id")
    .is("deleted_at", null) // retired options never enter a new paper
    .in(
      "question_id",
      picked.map((q) => q.id)
    )
    .order("position");

  if (optError || !options) {
    await refundTrial(consumesTrial, user.id, user.profile.trials_used);
    return NextResponse.json(
      { error: "Could not load options" },
      { status: 500 }
    );
  }

  const optionsByQuestion = new Map<string, string[]>();
  for (const opt of options) {
    const list = optionsByQuestion.get(opt.question_id) ?? [];
    list.push(opt.id);
    optionsByQuestion.set(opt.question_id, list);
  }

  // config.mode is deliberately NOT set here — tests.mode (the column) is
  // the single source of truth on test rows; config.mode exists only as an
  // assignment prescription input.
  const config: TestConfig = {
    subject_ids: subjectIds,
    difficulty,
    num_questions: picked.length,
    ...(mode === "exam" ? { duration_sec: durationMin! * 60 } : {}),
    exam_id: examId,
  };

  // Tutor/OSCE sessions are untimed and resumable indefinitely
  // (CHECK-constrained to a null deadline).
  const expiresAt =
    mode === "exam"
      ? new Date(Date.now() + durationMin! * 60_000).toISOString()
      : null;

  const { data: test, error: testError } = await admin
    .from("tests")
    .insert({
      user_id: user.id,
      status: "in_progress",
      mode,
      config,
      expires_at: expiresAt,
      total_questions: picked.length,
      assignment_id: assignment?.id ?? null,
      language,
      scoring_profile: exam.scoring_profile,
    })
    .select("id")
    .single();

  if (testError || !test) {
    await refundTrial(consumesTrial, user.id, user.profile.trials_used);
    return NextResponse.json(
      { error: "Could not create test" },
      { status: 500 }
    );
  }

  const rows = picked.map((q, index) => ({
    test_id: test.id,
    question_id: q.id,
    position: index,
    // NGN items have no options; what they show is the pinned version.
    option_order: optionsByQuestion.get(q.id) ?? [],
    ngn_version: ngnVersions.get(q.id) ?? null,
  }));

  const { error: linkError } = await admin.from("test_questions").insert(rows);

  if (linkError) {
    await admin.from("tests").delete().eq("id", test.id);
    await refundTrial(consumesTrial, user.id, user.profile.trials_used);
    return NextResponse.json(
      { error: "Could not create test" },
      { status: 500 }
    );
  }

  return NextResponse.json({ id: test.id }, { status: 201 });
}

/** Give a trial credit back when test creation fails after consuming it. */
async function refundTrial(
  consumed: boolean,
  userId: string,
  previousUsed: number
): Promise<void> {
  if (!consumed) return;
  const admin = createAdminClient();
  await admin
    .from("profiles")
    .update({ trials_used: previousUsed })
    .eq("id", userId);
}
