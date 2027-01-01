import "server-only";

import type { SessionUser } from "@/lib/auth";
import { getExamDocumentAccess } from "@/lib/entitlements";
import { canAccessExam } from "@/lib/entitlements-core";
import { guideTableMissing } from "@/lib/exam-guides";
import {
  byFirstPublished,
  type FreeGuideContent,
  type GuideFile,
} from "@/lib/free-guides-core";
import { fetchAllRows } from "@/lib/fetch-all";
import { parseGuideFilePath } from "@/lib/storage";
import { createAdminClient } from "@/lib/supabase/admin";
import type { FreeGuideStatusRow, FreeGuideVersionRow } from "@/lib/supabase/types";

/**
 * Reads for free guides. The tables hold drafts too and are closed to client
 * roles, so these use the service-role client. Each function that returns
 * something a student sees takes the signed-in reader, as proof the caller
 * checked, and serves the live version only.
 */

export type GuideExam = { id: string; name: string; isActive: boolean };

export type FreeGuideSummary = {
  id: string;
  slug: string;
  version: number;
  title: string;
  summary: string;
  exam: GuideExam | null;
  checkedOn: string;
  updatedAt: string;
  firstPublishedAt: string;
};

export function freeGuideContent(row: FreeGuideVersionRow): FreeGuideContent {
  return {
    title: row.title,
    summary: row.summary,
    body: row.body,
    examId: row.exam_id ?? "",
    checkedOn: row.checked_on ?? "",
    files: row.files,
  };
}

/** Exams a free guide may name: never an organisation's private one, because
 * everyone would see that it exists. */
export async function listGuideExams(): Promise<GuideExam[]> {
  const { data, error } = await createAdminClient()
    .from("exams")
    .select("id, name, is_active")
    .is("org_id", null)
    .order("position")
    .order("name");
  if (error) throw new Error(`exams: ${error.message}`);
  return data.map((e) => ({ id: e.id, name: e.name, isActive: e.is_active }));
}

/** Every guide's status. `ready` is false until the migration has run. */
export async function loadFreeGuideStatuses(): Promise<{
  ready: boolean;
  rows: FreeGuideStatusRow[];
}> {
  const admin = createAdminClient();
  const { data, error } = await fetchAllRows<
    FreeGuideStatusRow,
    { code: string; message: string }
  >((from, to) =>
    admin.from("free_guide_status").select("*").order("guide_id").range(from, to)
  );
  if (!error) return { ready: true, rows: data };
  if (guideTableMissing(error)) return { ready: false, rows: [] };
  throw new Error(`free_guide_status: ${error.message}`);
}

/** Published guides, newest first. */
export async function listFreeGuides(
  reader: SessionUser
): Promise<FreeGuideSummary[]> {
  // Every signed-in account may read every guide. Only the exam's name depends
  // on the reader: one that isn't for sale is named only to people who hold it.
  const [{ rows }, exams, access] = await Promise.all([
    loadFreeGuideStatuses(),
    listGuideExams(),
    getExamDocumentAccess(reader),
  ]);
  const examById = new Map(
    exams
      .filter((exam) => exam.isActive || canAccessExam(access, { ...exam, orgId: null }))
      .map((exam) => [exam.id, exam])
  );
  return rows
    .flatMap((row) =>
      row.live_version === null || row.first_published_at === null
        ? []
        : {
            id: row.guide_id,
            slug: row.slug,
            version: row.live_version,
            title: row.live_title ?? "",
            summary: row.live_summary ?? "",
            // A private or hidden exam isn't in the list, so its name can't
            // get out.
            exam: examById.get(row.live_exam_id ?? "") ?? null,
            checkedOn: row.live_checked_on ?? "",
            updatedAt: row.live_at ?? row.first_published_at,
            firstPublishedAt: row.first_published_at,
          }
    )
    .sort(byFirstPublished);
}

/** For pages where guides are one part: a failed read shows none. */
export async function listFreeGuidesOrNone(
  reader: SessionUser
): Promise<FreeGuideSummary[]> {
  try {
    return await listFreeGuides(reader);
  } catch (error) {
    console.error("free_guides_read_failed", { error });
    return [];
  }
}

export async function getFreeGuide(
  reader: SessionUser,
  slug: string
): Promise<(FreeGuideSummary & { content: FreeGuideContent }) | null> {
  const guide = (await listFreeGuides(reader)).find((g) => g.slug === slug);
  if (!guide) return null;
  const { data, error } = await createAdminClient()
    .from("free_guide_versions")
    .select("*")
    .eq("guide_id", guide.id)
    .eq("version", guide.version)
    .single();
  if (error) throw new Error(`free_guide_versions: ${error.message}`);
  return { ...guide, content: freeGuideContent(data) };
}

/**
 * A file this reader may download. SECURITY BOUNDARY for the private
 * guide-files bucket: a student gets a file only while the live version lists
 * it. An admin can also open one from a draft, to check it before publishing.
 */
export async function getFreeGuideFile(
  reader: SessionUser,
  guideId: string,
  fileId: string
): Promise<GuideFile | null> {
  const admin = createAdminClient();
  let query = admin
    .from("free_guide_versions")
    .select("files")
    .eq("guide_id", guideId)
    .order("version", { ascending: false });
  if (reader.profile.role !== "admin") {
    const { data: status, error } = await admin
      .from("free_guide_status")
      .select("live_version")
      .eq("guide_id", guideId)
      .maybeSingle();
    if (error) throw new Error(`free_guide_status: ${error.message}`);
    if (!status || status.live_version === null) return null;
    query = query.eq("version", status.live_version);
  }
  const { data, error } = await query;
  if (error) throw new Error(`free_guide_versions: ${error.message}`);
  for (const { files } of data) {
    const file = files.find((f) => {
      const parsed = parseGuideFilePath(f.path);
      return parsed?.guideId === guideId && parsed.fileId === fileId;
    });
    if (file) return file;
  }
  return null;
}
