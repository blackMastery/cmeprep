import "server-only";

import type { SessionUser } from "@/lib/auth";
import { listExamCatalog } from "@/lib/catalog";
import type { CatalogExam } from "@/lib/catalog-core";
import { getExamDocumentAccess } from "@/lib/entitlements";
import { canAccessExam, visibleExamsFor } from "@/lib/entitlements-core";
import type { GuideContent, GuideStatus } from "@/lib/exam-guides-core";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ExamGuideRow } from "@/lib/supabase/types";

/**
 * Reads for exam guides. The table is closed to client roles, so all of them
 * use the service-role client. Admin-only reads are in lib/admin/exam-guides.ts.
 */

/** Postgres and PostgREST's codes for a table that isn't there. */
const TABLE_MISSING = new Set(["42P01", "PGRST205"]);

export function guideTableMissing(error: { code: string }): boolean {
  return TABLE_MISSING.has(error.code);
}

export function guideContent(
  row: Pick<ExamGuideRow, "subtitle" | "about" | "questions_help" | "checked_on">
): GuideContent {
  return {
    subtitle: row.subtitle,
    about: row.about,
    questionsHelp: row.questions_help,
    checkedOn: row.checked_on ?? "",
  };
}

/**
 * Every exam that has a guide, by exam id. No guide text, so no gate. A
 * missing table means there are no guides: the site keeps working if the code
 * is deployed before the migration.
 */
async function loadGuideStatuses(): Promise<Map<string, GuideStatus>> {
  const { data, error } = await createAdminClient()
    .from("exam_guide_status")
    .select("*");
  if (error && !guideTableMissing(error)) {
    throw new Error(`exam_guide_status: ${error.message}`);
  }
  return new Map(
    (data ?? []).map((row) => [
      row.exam_id,
      {
        latestVersion: row.latest_version,
        latestState: row.latest_state,
        live:
          row.live_version !== null && row.live_checked_on !== null
            ? { version: row.live_version, checkedOn: row.live_checked_on }
            : null,
      },
    ])
  );
}

/** For pages where guides are one part: a failed read must not take down the
 * dashboard or Resources, so it shows no guides instead. */
export async function listGuideStatuses(): Promise<Map<string, GuideStatus>> {
  try {
    return await loadGuideStatuses();
  } catch (error) {
    console.error("exam_guide_status_read_failed", { error });
    return new Map();
  }
}

export type GuidePage =
  | { access: "locked"; exam: CatalogExam }
  | { access: "open"; exam: CatalogExam; guide: GuideContent };

/**
 * One exam's published guide, for this reader. SECURITY BOUNDARY: this is the
 * only function that returns guide text outside /admin, and it checks the
 * PAID rule itself (the one for exam documents), so no page can forget to.
 *
 * Null when there is nothing to show: no such exam, one this reader may not
 * know about, or no published guide.
 */
export async function getExamGuideFor(
  user: SessionUser,
  examId: string
): Promise<GuidePage | null> {
  const [catalog, access, statuses] = await Promise.all([
    listExamCatalog(),
    getExamDocumentAccess(user),
    loadGuideStatuses(),
  ]);
  const exam = visibleExamsFor(catalog, access).find((e) => e.id === examId);
  const live = statuses.get(examId)?.live;
  if (!exam || !live) return null;
  if (!canAccessExam(access, { id: exam.id, orgId: exam.orgId })) {
    return { access: "locked", exam };
  }

  const { data, error } = await createAdminClient()
    .from("exam_guide_versions")
    .select("subtitle, about, questions_help, checked_on")
    .eq("exam_id", exam.id)
    .eq("version", live.version)
    .single();
  if (error) throw new Error(`exam_guide_versions: ${error.message}`);
  return { access: "open", exam, guide: guideContent(data) };
}
