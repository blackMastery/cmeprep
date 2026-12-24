import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { caseBlocker } from "@/lib/admin/publish-gate";
import { loadPublishBlockers } from "@/lib/admin/questions";
import type { CaseExhibit, CaseStudy, QuestionType } from "@/lib/supabase/types";

export type CaseListRow = {
  id: string;
  ref: string;
  title: string;
  examName: string;
  isPublished: boolean;
  itemCount: number;
};

/** Every live case. There are dozens at most, so no paging. */
export async function listCases(): Promise<CaseListRow[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("case_studies")
    .select("id, ref, title, is_published, exams!inner(name), questions(id, deleted_at)")
    .is("deleted_at", null)
    .order("ref");
  if (error) throw new Error(`Could not load case studies: ${error.message}`);
  // Hand-typed: the Database type declares no relationships to infer from.
  const rows = data as unknown as (Pick<CaseStudy, "id" | "ref" | "title" | "is_published"> & {
    exams: { name: string };
    questions: { deleted_at: string | null }[];
  })[];
  return rows.map((c) => ({
    id: c.id,
    ref: c.ref,
    title: c.title,
    examName: c.exams.name,
    isPublished: c.is_published,
    itemCount: c.questions.filter((q) => q.deleted_at === null).length,
  }));
}

export type CaseItemRow = {
  id: string;
  position: number;
  stem: string;
  type: QuestionType;
  /** Why this question holds the case back, or null. */
  blocker: string | null;
};

export type CaseForEdit = {
  study: CaseStudy;
  examName: string;
  panels: CaseExhibit[];
  items: CaseItemRow[];
  /** Why the case can't be published, or null. */
  blocker: string | null;
  /** Papers already dealt with any of its questions. */
  usageCount: number;
};

export async function getCaseForEdit(id: string): Promise<CaseForEdit | null> {
  const admin = createAdminClient();
  const { data: study } = await admin
    .from("case_studies")
    .select("*")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!study) return null;

  const [exam, exhibits, questions] = await Promise.all([
    admin.from("exams").select("name").eq("id", study.exam_id).single(),
    admin
      .from("case_exhibits")
      .select("*")
      .eq("case_id", id)
      .order("visible_from")
      .order("position"),
    admin
      .from("questions")
      .select("id, stem, type, case_position")
      .eq("case_id", id)
      .is("deleted_at", null)
      .order("case_position"),
  ]);
  const error = exam.error ?? exhibits.error ?? questions.error;
  if (error) throw new Error(`Could not load the case study: ${error.message}`);

  const ids = questions.data!.map((q) => q.id);
  const [blockers, usage] = await Promise.all([
    loadPublishBlockers(ids),
    // Its questions are always dealt together, so one of them counts them all.
    ids.length > 0
      ? admin
          .from("test_questions")
          .select("question_id", { count: "exact", head: true })
          .eq("question_id", ids[0])
      : Promise.resolve({ count: 0 }),
  ]);
  const items = questions.data!.map((q) => ({
    id: q.id,
    position: q.case_position!,
    stem: q.stem,
    type: q.type,
    blocker: blockers.get(q.id)?.blocker ?? null,
  }));

  return {
    study: study as CaseStudy,
    examName: exam.data!.name,
    panels: exhibits.data as CaseExhibit[],
    items,
    blocker: caseBlocker({ items, panels: exhibits.data!.map((e) => e.visible_from) }),
    usageCount: usage.count ?? 0,
  };
}
