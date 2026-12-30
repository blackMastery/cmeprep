"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { audit } from "@/lib/admin/audit";
import {
  questionInScope,
  questionsBasePath,
  questionsInScope,
  requireContentAuthor,
  scopeOrgId,
  subjectInScope,
  type ContentScope,
} from "@/lib/admin/content-scope";
import {
  correctnessChanged,
  diffOptions,
  OptionOwnershipError,
  optionsChanged,
} from "@/lib/admin/option-diff";
import { getQuestionForEdit, loadPublishBlockers } from "@/lib/admin/questions";
import { insertNgnVersion, nextNgnVersion, storedItem } from "@/lib/admin/ngn-write";
import {
  authoredKeyChanged,
  checkAuthoredItem,
  describeKey,
  sameItem,
  type AuthoredItem,
} from "@/lib/ngn-authoring-core";
import { resolveOpenReports } from "@/lib/admin/question-reports";
import {
  bulkQuestionIdsSchema,
  parseQuestionForm,
  questionSchema,
  resolveQuestionReportsSchema,
  uuid,
} from "@/lib/validation";
import {
  ALLOWED_IMAGE_TYPES,
  extensionForType,
  QUESTION_IMAGE_BUCKET,
  QUESTION_IMPORT_BUCKET,
} from "@/lib/storage";

export type QuestionState = {
  error?: string;
  success?: string;
  /** Zod issue path → message, keyed to match input names. */
  fieldErrors?: Record<string, string>;
} | null;

/**
 * Result of a bulk action on the questions list.
 *
 * Separate from QuestionState because a batch can half-succeed: bulk publish
 * takes the questions it can and reports the rest rather than refusing the
 * whole selection, which would make one broken answer key block nineteen good
 * questions.
 */
export type BulkState = {
  error?: string;
  success?: string;
  /** Publish only: what was left behind, and why. */
  skipped?: { id: string; stem: string; reason: string }[];
} | null;

/**
 * requireContentAuthor() is the FIRST statement of every action, outside any
 * try/catch. Layouts do not gate actions — the mutation runs before any
 * layout renders — and the guard signals by throwing NEXT_REDIRECT, which a
 * catch block would swallow. These actions serve BOTH /admin (platform
 * scope) and /org/content (org scope); every target id is pinned to the
 * caller's scope before anything is written.
 */

const CASE_PUBLISHING = "Publish or unpublish it from its case study's page.";
const CASE_PLACE_TAKEN = "Another question has taken its place in the case study.";

function fieldErrorsFrom(issues: { path: PropertyKey[]; message: string }[]) {
  // Built by hand rather than with flattenError, which collapses nested array
  // paths and would lose `options.2.label`.
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".") || "form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function subjectInExam(
  admin: ReturnType<typeof createAdminClient>,
  subjectId: string,
  examId: string
): Promise<boolean> {
  const { data } = await admin
    .from("subjects")
    .select("id, specialties!inner(exam_id)")
    .eq("id", subjectId)
    .eq("specialties.exam_id", examId)
    .maybeSingle();
  return data !== null;
}

/** Where a new question goes: its case and the first free place, or neither. */
async function caseSlot(
  admin: ReturnType<typeof createAdminClient>,
  rawCaseId: FormDataEntryValue | null,
  input: { subjectId: string; type: string },
  scope: ContentScope
): Promise<
  { case_id: string; case_position: number } | { case_id: null } | { error: string }
> {
  if (!rawCaseId) return { case_id: null };
  const caseId = uuid().safeParse(rawCaseId);
  if (!caseId.success || scope.kind === "org") return { error: "Unknown case study." };
  const { data: parent } = await admin
    .from("case_studies")
    .select("id, exam_id")
    .eq("id", caseId.data)
    .is("deleted_at", null)
    .maybeSingle();
  if (!parent) return { error: "Unknown case study." };
  if (input.type === "osce") {
    return { error: "A case study question can't be an OSCE question." };
  }
  if (!(await subjectInExam(admin, input.subjectId, parent.exam_id))) {
    return { error: "Choose a subject in the case study's exam." };
  }
  const { data: items, error } = await admin
    .from("questions")
    .select("case_position")
    .eq("case_id", parent.id)
    .is("deleted_at", null);
  if (error) return { error: "Could not read the case study." };
  const taken = new Set(items.map((i) => i.case_position));
  const free = [1, 2, 3, 4, 5, 6].find((n) => !taken.has(n));
  return free
    ? { case_id: parent.id, case_position: free }
    : { error: "This case study already has six questions." };
}

export async function saveQuestion(
  _prev: QuestionState,
  formData: FormData
): Promise<QuestionState> {
  const { user, scope } = await requireContentAuthor();

  const existingId = String(formData.get("questionId") ?? "").trim();
  const isEdit = existingId.length > 0;

  const parsed = questionSchema.safeParse(parseQuestionForm(formData));
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0].message,
      fieldErrors: fieldErrorsFrom(parsed.error.issues),
    };
  }
  const input = parsed.data;
  const admin = createAdminClient();

  // An interactive item: its choices, key and scoring travel as one field.
  let item: AuthoredItem | null = null;
  const rawItem = String(formData.get("ngn") ?? "");
  if (input.type === "ngn" && rawItem !== "") {
    if (scope.kind === "org") {
      return { error: "Only platform admins can edit case studies and interactive questions." };
    }
    const checked = checkAuthoredItem(parseJson(rawItem));
    if (!checked.ok) return { error: checked.error, fieldErrors: { ngn: checked.error } };
    item = checked.item;
  }
  const now = new Date().toISOString();

  // Scope pin: an org-admin can only file questions under their own bank —
  // this also blocks MOVING a question out of (or into) foreign taxonomy.
  if (!(await subjectInScope(admin, input.subjectId, scope))) {
    return { error: "Unknown subject." };
  }

  // ── Create ────────────────────────────────────────────────
  if (!isEdit) {
    if (input.type === "ngn" && !item) {
      return { error: "Fill in the question's answer choices." };
    }
    const place = await caseSlot(admin, formData.get("caseId"), input, scope);
    if ("error" in place) return place;
    // A case goes live as a whole, from its own page.
    const publish = input.isPublished && place.case_id === null;
    // Always insert unpublished, then flip at the end — see the publish fence
    // below. A create that dies mid-way leaves a draft, not a broken live
    // question.
    const { data: created, error } = await admin
      .from("questions")
      .insert({
        subject_id: input.subjectId,
        type: input.type,
        difficulty: input.difficulty,
        stem: input.stem,
        explanation: input.explanation,
        image_path: input.imagePath,
        is_published: false,
        created_by: user.id,
        updated_at: now,
        content_updated_at: now,
        ...place,
      })
      .select("id")
      .single();

    if (error || !created) return { error: "Could not create the question." };

    if (item) {
      const failed = await insertNgnVersion(admin, created.id, 1, item);
      if (failed) {
        // Nothing to come back to: an item without content can't be edited
        // into shape, and the form still holds everything typed.
        await admin.from("questions").delete().eq("id", created.id);
        return { error: "Could not create the question. Try again." };
      }
    }

    const { rows } = diffOptions(created.id, [], input.options);
    if (rows.length > 0) {
      const { error: optError } = await admin
        .from("question_options")
        .insert(rows);
      if (optError) {
        return {
          error: "The question was saved as a draft but its options failed. Re-save to retry.",
        };
      }
    }

    // OSCE's answer key. Must land before the publish flip below — a live
    // station without a model answer is ungradeable.
    if (input.type === "osce") {
      const { error: maError } = await admin
        .from("question_model_answers")
        .upsert({
          question_id: created.id,
          model_answer: input.modelAnswer,
          updated_at: now,
        });
      if (maError) {
        return {
          error: "The question was saved as a draft but its model answer failed. Re-save to retry.",
        };
      }
    }

    if (publish) {
      await admin
        .from("questions")
        .update({ is_published: true, updated_at: now })
        .eq("id", created.id);
    }

    await audit(
      user.id,
      "question.create",
      created.id,
      {
        subjectId: input.subjectId,
        type: input.type,
        published: publish,
        ...(place.case_id ? { caseId: place.case_id } : {}),
      },
      scopeOrgId(scope)
    );

    // Must come BEFORE redirect(), which throws NEXT_REDIRECT — anything
    // after it never runs, and the subject counts would go stale.
    revalidateQuestions();

    redirect(`${questionsBasePath(scope)}/${created.id}?created=1`);
  }

  // ── Update ────────────────────────────────────────────────
  const id = uuid().safeParse(existingId);
  if (!id.success) return { error: "Unknown question." };
  if (!(await questionInScope(admin, id.data, scope))) {
    return { error: "Unknown question." };
  }

  const current = await getQuestionForEdit(id.data);
  if (!current) return { error: "Unknown question." };

  if ((current.question.type === "ngn") !== (input.type === "ngn")) {
    // Past papers read the question's type to know how to show it, so a
    // converted question would break every one it was dealt in.
    return { error: "An NGN question can't be changed to or from another type." };
  }
  const caseStudy = current.caseStudy;
  if (scope.kind === "org" && (input.type === "ngn" || caseStudy)) {
    return { error: "Only platform admins can edit case studies and interactive questions." };
  }
  if (caseStudy && input.type === "osce") {
    return { error: "A case study question can't be an OSCE question." };
  }
  if (caseStudy && !(await subjectInExam(admin, input.subjectId, caseStudy.examId))) {
    return { error: "Choose a subject in the case study's exam." };
  }

  // A case's items are published with it. The case's own state, not the
  // item's: a failed save leaves the item a draft (see the fence below), and
  // reading that back would keep it one on every later save.
  const publish = caseStudy ? caseStudy.isPublished : input.isPublished;

  const before = current.ngn ? storedItem(current.ngn) : null;
  if (input.type === "ngn" && !item && publish) {
    // Sent without its item (it could not be read): nothing to publish.
    return { error: "This question's answer choices are missing. Fill them in first." };
  }
  // An unreadable stored version counts as changed: saving replaces it.
  const newVersion = item && !(before && sameItem(before, item)) ? item : null;
  const itemKeyChanged =
    newVersion !== null && (!before || authoredKeyChanged(before, newVersion));

  let diff;
  try {
    diff = diffOptions(id.data, current.options, input.options);
  } catch (error) {
    if (error instanceof OptionOwnershipError) {
      return { error: "That option does not belong to this question." };
    }
    throw error;
  }

  const keyChanged =
    itemKeyChanged || correctnessChanged(current.options, diff.rows);
  if (keyChanged && current.usageCount > 0) {
    const confirmed = formData.get("confirmKeyChange") === "true";
    if (!confirmed) {
      return {
        error:
          `This question has already been used in ${current.usageCount} test(s). ` +
          (itemKeyChanged
            ? "Those tests keep the old answers; new tests get the new ones. "
            : "Changing which option is correct will make past reviews disagree with the " +
              "scores students were given. ") +
          "Tick the confirmation to proceed.",
        fieldErrors: { confirmKeyChange: "Confirmation required" },
      };
    }
  }

  // Publish fence: PostgREST has no multi-statement transaction, so options
  // and the question row are separate requests. Unpublishing first means any
  // partial failure lands on a draft rather than a live question with a
  // half-written answer key.
  const needsFence = current.question.is_published;
  if (needsFence) {
    await admin
      .from("questions")
      .update({ is_published: false })
      .eq("id", id.data);
  }

  if (newVersion) {
    // A new version, never an update: papers keep the one they were dealt.
    const failed = await insertNgnVersion(
      admin,
      id.data,
      await nextNgnVersion(admin, id.data),
      newVersion
    );
    if (failed) {
      return { error: "Could not save the answer choices. The question is now a draft." };
    }
  }

  if (diff.rows.length > 0) {
    const { error: upsertError } = await admin
      .from("question_options")
      .upsert(diff.rows, { onConflict: "id" });

    if (upsertError) {
      return { error: "Could not save the options. The question is now a draft." };
    }
  }

  if (diff.retireIds.length > 0) {
    // Retire, never delete: test_questions.option_order and
    // attempts.selected_option_ids hold these ids with no FK to protect them.
    const { error: retireError } = await admin
      .from("question_options")
      .update({ deleted_at: now })
      .in("id", diff.retireIds);

    if (retireError) {
      return { error: "Could not retire removed options. The question is now a draft." };
    }
  }

  // The OSCE answer key rides inside the same publish fence as the options:
  // written for osce, removed when a question is converted away so a stale
  // key can't linger behind an MCQ row.
  const modelAnswerChanged =
    (input.type === "osce" ? input.modelAnswer : null) !==
    current.modelAnswer;
  if (input.type === "osce") {
    const { error: maError } = await admin
      .from("question_model_answers")
      .upsert({
        question_id: id.data,
        model_answer: input.modelAnswer,
        updated_at: now,
      });
    if (maError) {
      return { error: "Could not save the model answer. The question is now a draft." };
    }
  } else if (current.modelAnswer !== null) {
    const { error: maError } = await admin
      .from("question_model_answers")
      .delete()
      .eq("question_id", id.data);
    if (maError) {
      return { error: "Could not update the question. It is now a draft." };
    }
  }

  // content_updated_at is the question-report pick-split boundary: it moves
  // only when what students SEE changed. A publish toggle or no-op save
  // leaves it alone, so the evidence that a fix landed survives.
  const q = current.question;
  const contentChanged =
    q.stem !== input.stem ||
    q.explanation !== input.explanation ||
    q.image_path !== input.imagePath ||
    q.type !== input.type ||
    modelAnswerChanged ||
    newVersion !== null ||
    optionsChanged(current.options, diff);

  const { error: updateError } = await admin
    .from("questions")
    .update({
      subject_id: input.subjectId,
      type: input.type,
      difficulty: input.difficulty,
      stem: input.stem,
      explanation: input.explanation,
      image_path: input.imagePath,
      is_published: publish,
      updated_at: now,
      ...(contentChanged ? { content_updated_at: now } : {}),
    })
    .eq("id", id.data);

  if (updateError) return { error: "Could not save the question." };

  await audit(
    user.id,
    "question.update",
    id.data,
    {
      retired: diff.retireIds.length,
      optionCount: diff.rows.length,
      published: publish,
      ...(newVersion ? { newVersion: true } : {}),
      // OSCE's analogue of a correctness change — surfaced in the log even
      // though it needs no confirmation tick (there is no scored key to
      // contradict; past verdicts stand either way).
      ...(modelAnswerChanged ? { modelAnswerChanged: true } : {}),
    },
    scopeOrgId(scope)
  );

  if (keyChanged) {
    await audit(
      user.id,
      "option.correctness_change",
      id.data,
      {
        before: item
          ? before && describeKey(before)
          : current.options
              .filter((o) => !o.deleted_at && o.is_correct)
              .map((o) => ({ id: o.id, label: o.label })),
        after: item
          ? describeKey(item)
          : diff.rows
              .filter((r) => r.is_correct)
              .map((r) => ({ id: r.id, label: r.label })),
        usedInTests: current.usageCount,
      },
      scopeOrgId(scope)
    );
  }

  // "Resolve as Fixed?" — offered on the editor, never assumed. Auto-
  // resolving on save would silently close 41 "the key is wrong" reports
  // when all that changed was a comma.
  // The save has committed by here; a failure closing reports must report
  // as a partial success, never throw the whole action (which would read
  // as "the save failed" and invite a re-submit).
  let resolvedNote = "";
  if (formData.get("resolveReports") === "true") {
    try {
      const closed = await resolveOpenReports(admin, [id.data], {
        resolution: "fixed",
        note: null,
        resolvedBy: user.id,
      });
      if (closed > 0) {
        await audit(
          user.id,
          "question.report_resolve",
          id.data,
          { resolution: "fixed", closed, via: "editor_save" },
          scopeOrgId(scope)
        );
        resolvedNote = ` ${closed} report${closed === 1 ? "" : "s"} resolved as fixed.`;
      }
      revalidateReports();
    } catch {
      resolvedNote = " The reports could not be resolved — use the queue.";
    }
  }

  revalidateQuestions();
  revalidatePath(`/admin/questions/${id.data}`);
  revalidatePath(`/org/content/questions/${id.data}`);
  return { success: `Saved.${resolvedNote}` };
}

export async function togglePublish(
  _prev: QuestionState,
  formData: FormData
): Promise<QuestionState> {
  const { user, scope } = await requireContentAuthor();

  const id = uuid().safeParse(formData.get("id"));
  if (!id.success) return { error: "Unknown question." };
  const publish = formData.get("publish") === "true";

  const admin = createAdminClient();
  if (!(await questionInScope(admin, id.data, scope))) {
    return { error: "Unknown question." };
  }

  const current = (await loadPublishBlockers([id.data])).get(id.data);
  if (!current) return { error: "Unknown question." };
  if (current.caseId) return { error: CASE_PUBLISHING };
  // Refuse to publish something that would fail validation — otherwise a
  // malformed question reaches students.
  if (publish && current.blocker) return { error: current.blocker };

  const { error } = await admin
    .from("questions")
    .update({ is_published: publish, updated_at: new Date().toISOString() })
    .eq("id", id.data);

  if (error) return { error: "Could not change the publish state." };

  await audit(
    user.id,
    publish ? "question.publish" : "question.unpublish",
    id.data,
    undefined,
    scopeOrgId(scope)
  );
  revalidateQuestions();
  revalidatePath(`/admin/questions/${id.data}`);
  revalidatePath(`/org/content/questions/${id.data}`);
  return { success: publish ? "Published." : "Moved to drafts." };
}

export async function setQuestionDeleted(
  _prev: QuestionState,
  formData: FormData
): Promise<QuestionState> {
  const { user, scope } = await requireContentAuthor();

  const id = uuid().safeParse(formData.get("id"));
  if (!id.success) return { error: "Unknown question." };
  const restore = formData.get("restore") === "true";

  const admin = createAdminClient();
  if (!(await questionInScope(admin, id.data, scope))) {
    return { error: "Unknown question." };
  }
  const refused = (await caseItemRefusals(admin, [id.data], restore)).get(id.data);
  if (refused) return { error: refused };

  const { error } = await admin
    .from("questions")
    .update({
      // Soft delete only — historical papers still resolve this question.
      deleted_at: restore ? null : new Date().toISOString(),
      is_published: restore ? false : false,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id.data);

  if (error?.code === "23505") return { error: CASE_PLACE_TAKEN };
  if (error) return { error: "Could not update the question." };

  await audit(
    user.id,
    restore ? "question.restore" : "question.delete",
    id.data,
    undefined,
    scopeOrgId(scope)
  );

  // A deleted question can't be fixed, and it would sit at the top of a
  // rate-ranked queue — close its reports. Unpublishing deliberately does
  // NOT do this: you are usually mid-fix and the notes are the spec.
  const reportsNote = restore
    ? ""
    : await closeReportsForDeleted(user.id, [id.data], scope);

  revalidateQuestions();
  return {
    success: (restore ? "Restored as a draft." : "Question deleted.") + reportsNote,
  };
}

/**
 * Case items that must not be deleted or restored on their own. Taking one
 * out of a live case would silently stop the whole case being dealt, and one
 * restored into a deleted case would belong to nothing.
 */
async function caseItemRefusals(
  admin: ReturnType<typeof createAdminClient>,
  ids: string[],
  restore: boolean
): Promise<Map<string, string>> {
  const { data, error } = await admin
    .from("questions")
    .select("id, case_studies!inner(is_published, deleted_at)")
    .in("id", ids);
  if (error) throw new Error(`Could not check case studies: ${error.message}`);
  const items = data as unknown as {
    id: string;
    case_studies: { is_published: boolean; deleted_at: string | null };
  }[];
  const refusals = new Map<string, string>();
  for (const { id, case_studies: parent } of items) {
    if (restore && parent.deleted_at) refusals.set(id, "Its case study was deleted.");
    else if (parent.is_published) refusals.set(id, "Unpublish its case study first.");
  }
  return refusals;
}

/* ── Bulk actions ───────────────────────────────────────────
 *
 * One action per click that loops server-side, rather than dispatching the
 * single-row action N times: Next dispatches Server Actions one at a time per
 * client, so twenty round-trips would run strictly in series, and twenty audit
 * rows would say nothing that one summary row doesn't.
 */

function bulkIds(formData: FormData) {
  return bulkQuestionIdsSchema.safeParse(formData.getAll("ids").map(String));
}

export async function bulkSetPublished(
  _prev: BulkState,
  formData: FormData
): Promise<BulkState> {
  const { user, scope } = await requireContentAuthor();

  const parsed = bulkIds(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const publish = formData.get("publish") === "true";
  const now = new Date().toISOString();

  const admin = createAdminClient();
  // Filtered, not refused: a selection that strays outside the caller's
  // scope (stale tab, crafted ids) just loses the foreign rows.
  const ids = await questionsInScope(admin, parsed.data, scope);
  if (ids.length === 0) return { error: "Nothing selected." };

  if (!publish) {
    const { data, error } = await admin
      .from("questions")
      .update({ is_published: false, updated_at: now })
      .in("id", ids)
      // A deleted question is already out of circulation; leave its row alone
      // so the reported count means what it says.
      .is("deleted_at", null)
      // Case items follow their case.
      .is("case_id", null)
      .select("id");

    if (error) return { error: "Could not change the publish state." };
    const affected = data?.length ?? 0;
    if (affected === 0) {
      return {
        error: "Nothing to unpublish. Case study questions are unpublished from their case study's page.",
      };
    }

    await audit(
      user.id,
      "question.bulk_unpublish",
      null,
      { ids: data?.map((r) => r.id) ?? [], count: affected },
      scopeOrgId(scope)
    );
    revalidateQuestions();
    return { success: `${affected} moved to drafts.` };
  }

  // Deleted questions are left out rather than reported — a deleted row is not
  // a fixable publish failure.
  const publishable: string[] = [];
  const skipped: { id: string; stem: string; reason: string }[] = [];
  for (const [questionId, q] of await loadPublishBlockers(ids)) {
    const reason = q.caseId ? CASE_PUBLISHING : q.blocker;
    if (reason) skipped.push({ id: questionId, stem: q.stem, reason });
    else publishable.push(questionId);
  }

  if (publishable.length === 0) {
    return {
      error:
        skipped.length > 0
          ? "Nothing could be published — every question selected has a problem."
          : "Nothing to publish.",
      skipped,
    };
  }

  const { error } = await admin
    .from("questions")
    .update({ is_published: true, updated_at: now })
    .in("id", publishable);

  if (error) return { error: "Could not change the publish state." };

  await audit(
    user.id,
    "question.bulk_publish",
    null,
    { ids: publishable, count: publishable.length, skipped: skipped.length },
    scopeOrgId(scope)
  );
  revalidateQuestions();

  // "published", not "changed": some of these were already live, and claiming
  // otherwise would misreport what happened.
  return {
    success:
      skipped.length > 0
        ? `${publishable.length} published, ${skipped.length} skipped.`
        : `${publishable.length} published.`,
    skipped,
  };
}

export async function bulkSetDeleted(
  _prev: BulkState,
  formData: FormData
): Promise<BulkState> {
  const { user, scope } = await requireContentAuthor();

  const parsed = bulkIds(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const restore = formData.get("restore") === "true";
  const now = new Date().toISOString();

  const admin = createAdminClient();
  const inScope = await questionsInScope(admin, parsed.data, scope);
  if (inScope.length === 0) return { error: "Nothing selected." };
  const refusals = await caseItemRefusals(admin, inScope, restore);
  const ids = inScope.filter((id) => !refusals.has(id));
  if (ids.length === 0) return { error: [...refusals.values()][0] };
  const keptNote =
    refusals.size > 0 ? ` ${refusals.size} left alone: ${[...refusals.values()][0]}` : "";

  const update = admin
    .from("questions")
    .update({
      // Soft delete only — historical papers still resolve these questions.
      deleted_at: restore ? null : now,
      // Restore lands in Draft, never straight back to live.
      is_published: false,
      updated_at: now,
    })
    .in("id", ids);

  // Scope to rows the action can actually move. Without this, Restore would
  // reach every selected question and quietly unpublish the live ones, since
  // it writes is_published: false unconditionally.
  const { data, error } = restore
    ? await update.not("deleted_at", "is", null).select("id")
    : await update.is("deleted_at", null).select("id");

  if (error?.code === "23505") return { error: CASE_PLACE_TAKEN };
  if (error) return { error: "Could not update the questions." };

  const affected = data?.length ?? 0;
  if (affected === 0) {
    return { error: restore ? "Nothing to restore." : "Nothing to delete." };
  }

  await audit(
    user.id,
    restore ? "question.bulk_restore" : "question.bulk_delete",
    null,
    { ids: data?.map((r) => r.id) ?? [], count: affected },
    scopeOrgId(scope)
  );
  const reportsNote = restore
    ? ""
    : await closeReportsForDeleted(user.id, data?.map((r) => r.id) ?? [], scope);
  revalidateQuestions();

  return {
    success:
      (restore
        ? `${affected} restored as draft${affected === 1 ? "" : "s"}.`
        : `${affected} question${affected === 1 ? "" : "s"} deleted.`) +
      reportsNote +
      keptNote,
  };
}

/**
 * Soft-delete lifecycle hook: open reports close as not_actionable. Runs
 * AFTER the delete committed, so it never throws — it returns a suffix for
 * the success message instead ("" when nothing needed saying).
 */
async function closeReportsForDeleted(
  actorId: string,
  questionIds: string[],
  scope: ContentScope
): Promise<string> {
  let closed: number;
  try {
    closed = await resolveOpenReports(createAdminClient(), questionIds, {
      resolution: "not_actionable",
      note: "Question deleted.",
      resolvedBy: actorId,
    });
  } catch {
    return " Its open reports could not be closed — resolve them from the queue.";
  }
  if (closed > 0) {
    await audit(
      actorId,
      "question.report_resolve",
      questionIds.length === 1 ? questionIds[0] : null,
      { resolution: "not_actionable", closed, via: "delete", ids: questionIds },
      scopeOrgId(scope)
    );
    revalidateReports();
  }
  return "";
}

/**
 * Resolve every open report on one question under one ruling. `no_change`
 * is the valuable one: the rollup reopens carrying it forward. Nothing is
 * deleted — resolved rows stay queryable and the editor shows them.
 */
export async function resolveQuestionReports(
  _prev: QuestionState,
  formData: FormData
): Promise<QuestionState> {
  const { user, scope } = await requireContentAuthor();

  const parsed = resolveQuestionReportsSchema.safeParse({
    questionId: formData.get("questionId"),
    resolution: formData.get("resolution"),
    note: formData.get("note") ?? undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { questionId, resolution, note } = parsed.data;

  const admin = createAdminClient();
  if (!(await questionInScope(admin, questionId, scope))) {
    return { error: "Unknown question." };
  }

  let closed: number;
  try {
    closed = await resolveOpenReports(admin, [questionId], {
      resolution,
      note: note && note.length > 0 ? note : null,
      resolvedBy: user.id,
    });
  } catch {
    return { error: "Could not resolve the reports." };
  }
  if (closed === 0) return { error: "Nothing open — someone got there first." };

  await audit(
    user.id,
    "question.report_resolve",
    questionId,
    { resolution, closed, ...(note ? { note } : {}) },
    scopeOrgId(scope)
  );
  revalidateReports();
  revalidatePath(`/admin/questions/${questionId}`);
  revalidatePath(`/org/content/questions/${questionId}`);
  return {
    success: `${closed} report${closed === 1 ? "" : "s"} resolved.`,
  };
}

function revalidateReports() {
  revalidatePath("/admin/questions/reports");
  revalidatePath("/org/content/reports");
  // The nav badge lives in the layouts.
  revalidatePath("/admin", "layout");
  revalidatePath("/org", "layout");
}

function revalidateQuestions() {
  revalidatePath("/admin/questions");
  // The dynamic-route form invalidates every question's detail page at once —
  // a bulk action can touch twenty of them.
  revalidatePath("/admin/questions/[id]", "page");
  revalidatePath("/admin/questions/cases");
  revalidatePath("/admin/questions/cases/[id]", "page");
  // Subject counts are derived from questions, so they go stale too.
  revalidatePath("/admin/subjects");
  // An exam's page lists its questions, and the exam list counts them.
  revalidatePath("/admin/exams");
  revalidatePath("/admin/exams/[id]", "page");
  // The org storefront renders the same rows; refresh both unconditionally.
  revalidatePath("/org/content");
  revalidatePath("/org/content/questions");
  revalidatePath("/org/content/questions/[id]", "page");
}

/**
 * Mint a one-time signed upload URL so the browser sends image bytes straight
 * to Storage. Keeps files away from the Server Action 1MB body cap, the proxy
 * body buffer, and serverless request limits.
 */
export async function createImageUploadUrl(
  contentType: string
): Promise<
  { ok: true; path: string; token: string } | { ok: false; error: string }
> {
  await requireContentAuthor();

  // Server-side allowlist is the real check; the client one is only UX.
  if (!ALLOWED_IMAGE_TYPES.includes(contentType as (typeof ALLOWED_IMAGE_TYPES)[number])) {
    return { ok: false, error: "Only PNG, JPEG or WebP images are allowed." };
  }
  const ext = extensionForType(contentType);
  if (!ext) return { ok: false, error: "Unsupported image type." };

  // Flat path: a brand-new question has no id yet, so keying by question id
  // would require an orphan-move step on first save.
  const path = `q/${crypto.randomUUID()}.${ext}`;

  const { data, error } = await createAdminClient()
    .storage.from(QUESTION_IMAGE_BUCKET)
    .createSignedUploadUrl(path);

  if (error || !data) return { ok: false, error: "Could not start the upload." };
  return { ok: true, path: data.path, token: data.token };
}

/**
 * Same trick for the bulk importer's workbook.
 *
 * A sheet with embedded pictures passes the ~4.5MB serverless body limit after
 * about ten images, so the .xlsx goes browser → Storage and the import
 * endpoints receive only this path. It also means the file is uploaded once
 * rather than re-sent for preview and again for commit.
 *
 * The path shape is load-bearing: `isImportObjectPath` gates every server-side
 * read of it. Keep the two in step.
 */
export async function createImportUploadUrl(): Promise<
  { ok: true; path: string; token: string } | { ok: false; error: string }
> {
  await requireContentAuthor();

  const path = `imports/${crypto.randomUUID()}.xlsx`;

  const { data, error } = await createAdminClient()
    .storage.from(QUESTION_IMPORT_BUCKET)
    .createSignedUploadUrl(path);

  if (error || !data) return { ok: false, error: "Could not start the upload." };
  return { ok: true, path: data.path, token: data.token };
}
