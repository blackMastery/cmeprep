import "server-only";

import type { createAdminClient } from "@/lib/supabase/admin";
import { fetchAllRows } from "@/lib/fetch-all";
import {
  dealableCases,
  type CaseItem,
  type ChartPanel,
} from "@/lib/nclex-core";
import { latestNgnVersionNumbers } from "@/lib/ngn";
import type { Difficulty } from "@/lib/supabase/types";

type Admin = ReturnType<typeof createAdminClient>;

/** Every case of the exam that this test may deal. Throws on a failed read. */
export async function loadDealableCases(
  admin: Admin,
  filters: {
    examId: string;
    subjectIds: readonly string[];
    difficulty: Difficulty | "mixed";
  }
): Promise<CaseItem[][]> {
  const { data, error } = await fetchAllRows((from, to) =>
    admin
      .from("questions")
      .select(
        "id, case_id, case_position, subject_id, type, difficulty, is_published, " +
          "case_studies!inner(exam_id, is_published, deleted_at)"
      )
      .eq("case_studies.exam_id", filters.examId)
      .eq("case_studies.is_published", true)
      .is("case_studies.deleted_at", null)
      .is("deleted_at", null)
      .order("id")
      .range(from, to)
  );
  if (error) throw new Error(`Failed to load case studies: ${error.message}`);

  const items = data as unknown as CaseItem[];
  const versions = await latestNgnVersionNumbers(
    admin,
    items.filter((i) => i.type === "ngn").map((i) => i.id)
  );
  return dealableCases(items, { ...filters, hasVersion: (id) => versions.has(id) });
}

export type CaseChart = { title: string; panels: ChartPanel[] };

/**
 * Charts by case id. Not limited to published cases: a paper already dealt
 * keeps its chart after the case is withdrawn. No query without cases.
 */
export async function loadCaseCharts(
  admin: Admin,
  caseIds: readonly (string | null)[]
): Promise<Map<string, CaseChart>> {
  const ids = [...new Set(caseIds.filter((id): id is string => id !== null))];
  if (ids.length === 0) return new Map();

  const [cases, exhibits] = await Promise.all([
    admin.from("case_studies").select("id, title").in("id", ids),
    admin
      .from("case_exhibits")
      .select("id, case_id, visible_from, title, body_md")
      .in("case_id", ids)
      .order("visible_from")
      .order("position"),
  ]);
  if (cases.error || exhibits.error) {
    throw new Error(
      `Failed to load case charts: ${(cases.error ?? exhibits.error)!.message}`
    );
  }
  return new Map(
    cases.data.map((c) => [
      c.id,
      {
        title: c.title,
        panels: exhibits.data
          .filter((e) => e.case_id === c.id)
          .map((e) => ({
            id: e.id,
            visibleFrom: e.visible_from,
            title: e.title,
            bodyMd: e.body_md,
          })),
      },
    ])
  );
}
