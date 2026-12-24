"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/admin/audit";
import { getCaseForEdit } from "@/lib/admin/cases";
import { createAdminClient } from "@/lib/supabase/admin";
import { createCaseSchema, saveCaseSchema, uuid } from "@/lib/validation";

/**
 * Case studies are platform-admin content, org exams included. requireAdmin()
 * is the FIRST statement of every action, outside any try/catch: layouts do
 * not gate actions, and it signals by throwing NEXT_REDIRECT.
 */

export type CaseState = { error?: string; success?: string } | null;

const UNIQUE_VIOLATION = "23505";
const STALE = "Someone else changed this case study. Reload the page and try again.";

function revalidateCases() {
  revalidatePath("/admin/questions");
  revalidatePath("/admin/questions/[id]", "page");
  revalidatePath("/admin/questions/cases");
  revalidatePath("/admin/questions/cases/[id]", "page");
  revalidatePath("/admin/subjects");
}

export async function createCase(
  _prev: CaseState,
  formData: FormData
): Promise<CaseState> {
  const user = await requireAdmin();
  const parsed = createCaseSchema.safeParse({
    examId: formData.get("examId"),
    ref: formData.get("ref"),
    title: formData.get("title"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { examId, ref, title } = parsed.data;

  const { data, error } = await createAdminClient()
    .from("case_studies")
    .insert({ exam_id: examId, ref, title, is_published: false, created_by: user.id })
    .select("id")
    .single();
  if (error?.code === UNIQUE_VIOLATION) {
    return { error: `This exam already has a case study called ${ref}.` };
  }
  if (error || !data) return { error: "Could not create the case study." };

  await audit(user.id, "case.create", data.id, { examId, ref, title });
  revalidateCases();
  redirect(`/admin/questions/cases/${data.id}`);
}

/** Title, chart panels and question order. */
export async function saveCase(
  _prev: CaseState,
  formData: FormData
): Promise<CaseState> {
  const user = await requireAdmin();
  let raw: unknown = null;
  try {
    raw = JSON.parse(String(formData.get("payload") ?? ""));
  } catch {
    // Reported by the schema below.
  }
  const parsed = saveCaseSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const input = parsed.data;

  const current = await getCaseForEdit(input.caseId);
  if (!current) return { error: "This case study no longer exists." };

  const known = new Set(current.panels.map((p) => p.id));
  if (input.panels.some((p) => p.id && !known.has(p.id))) return { error: STALE };
  const currentOrder = current.items.map((i) => i.id);
  if ([...input.order].sort().join() !== [...currentOrder].sort().join()) {
    return { error: STALE };
  }
  if (current.study.is_published && !input.panels.some((p) => p.visibleFrom === 1)) {
    return { error: "A published case study needs a chart panel that shows from question 1." };
  }

  const admin = createAdminClient();
  // Claims the save: a second one that loaded the same version matches no row.
  const { data: claimed, error: claimError } = await admin
    .from("case_studies")
    .update({ title: input.title, updated_at: new Date().toISOString() })
    .eq("id", input.caseId)
    .eq("updated_at", input.expectedUpdatedAt)
    .select("id");
  if (claimError) return { error: "Could not save the case study." };
  if (claimed.length === 0) return { error: STALE };

  // Written before anything is removed, so a failure can't lose a panel.
  const rows = input.panels.map((p, position) => ({
    id: p.id ?? crypto.randomUUID(),
    case_id: input.caseId,
    visible_from: p.visibleFrom,
    position,
    title: p.title,
    body_md: p.bodyMd,
  }));
  if (rows.length > 0) {
    const { error } = await admin.from("case_exhibits").upsert(rows, { onConflict: "id" });
    if (error) return { error: "Could not save the chart. Reload the page and try again." };
  }
  const kept = new Set(rows.map((r) => r.id));
  const removed = [...known].filter((id) => !kept.has(id));
  if (removed.length > 0) {
    const { error } = await admin.from("case_exhibits").delete().in("id", removed);
    if (error) return { error: "Saved, but the removed panels are still there. Try again." };
  }

  // Positions as stored, not as listed: a removed question leaves a gap.
  const moved = input.order
    .map((id, i) => ({ id, position: i + 1 }))
    .filter((m) => current.items.find((i) => i.id === m.id)?.position !== m.position);
  if (moved.length > 0 && !(await reorder(admin, moved))) {
    return {
      error:
        "The chart was saved but the order was not. If a question is missing, restore it from the questions list with deleted ones shown.",
    };
  }

  await audit(user.id, "case.update", input.caseId, {
    ref: current.study.ref,
    panels: rows.length,
    removedPanels: removed.length,
    ...(moved.length > 0 ? { order: input.order } : {}),
  });
  revalidateCases();
  return { success: "Saved." };
}

/**
 * Two live questions can't share a place, even for a moment, and there is no
 * transaction across requests. The rule ignores deleted rows, so the moving
 * ones are marked deleted, given their new places, and brought back. They
 * stay in their case throughout: freeing the place by detaching them instead
 * would let a published one be dealt on its own.
 */
async function reorder(
  admin: ReturnType<typeof createAdminClient>,
  moved: readonly { id: string; position: number }[]
): Promise<boolean> {
  const ids = moved.map((m) => m.id);
  const hide = await admin
    .from("questions")
    .update({ deleted_at: new Date().toISOString() })
    .in("id", ids);
  if (hide.error) return false;
  const places = await Promise.all(
    moved.map((m) =>
      admin.from("questions").update({ case_position: m.position }).eq("id", m.id)
    )
  );
  const show = await admin.from("questions").update({ deleted_at: null }).in("id", ids);
  return !show.error && places.every((p) => !p.error);
}

export async function setCasePublished(
  _prev: CaseState,
  formData: FormData
): Promise<CaseState> {
  const user = await requireAdmin();
  const id = uuid().safeParse(formData.get("caseId"));
  if (!id.success) return { error: "Unknown case study." };
  const publish = formData.get("publish") === "true";

  const current = await getCaseForEdit(id.data);
  if (!current) return { error: "This case study no longer exists." };
  if (publish && current.blocker) return { error: current.blocker };

  const admin = createAdminClient();
  const now = new Date().toISOString();
  const setItems = () =>
    admin
      .from("questions")
      .update({ is_published: publish, updated_at: now })
      .eq("case_id", id.data)
      .is("deleted_at", null);
  const setCase = () =>
    admin
      .from("case_studies")
      .update({ is_published: publish, updated_at: now })
      .eq("id", id.data);
  // The case itself is the switch: last on, first off.
  for (const step of publish ? [setItems, setCase] : [setCase, setItems]) {
    const { error } = await step();
    if (error) return { error: "Could not change the publish state. Try again." };
  }

  await audit(user.id, publish ? "case.publish" : "case.unpublish", id.data, {
    ref: current.study.ref,
  });
  revalidateCases();
  return { success: publish ? "Published." : "Moved to drafts." };
}

/** Soft: tests already dealt keep the case and its chart. */
export async function deleteCase(
  _prev: CaseState,
  formData: FormData
): Promise<CaseState> {
  const user = await requireAdmin();
  const id = uuid().safeParse(formData.get("caseId"));
  if (!id.success) return { error: "Unknown case study." };
  const current = await getCaseForEdit(id.data);
  if (!current) return { error: "This case study no longer exists." };

  const admin = createAdminClient();
  const gone = {
    deleted_at: new Date().toISOString(),
    is_published: false,
    updated_at: new Date().toISOString(),
  };
  const { error } = await admin.from("case_studies").update(gone).eq("id", id.data);
  if (error) return { error: "Could not delete the case study." };
  const { error: itemsError } = await admin
    .from("questions")
    .update(gone)
    .eq("case_id", id.data)
    .is("deleted_at", null);
  if (itemsError) console.error("case items not deleted", id.data, itemsError);

  await audit(user.id, "case.delete", id.data, {
    ref: current.study.ref,
    items: current.items.length,
  });
  revalidateCases();
  redirect("/admin/questions/cases");
}
