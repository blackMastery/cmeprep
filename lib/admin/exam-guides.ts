import "server-only";

import { guideContent, guideTableMissing } from "@/lib/exam-guides";
import {
  EMPTY_GUIDE,
  type GuideContent,
  type GuideState,
} from "@/lib/exam-guides-core";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Saving and version history for /admin/exams/[id]/guide. Service-role
 * throughout, so callers run requireAdmin() first.
 */

export const GUIDE_HISTORY_LIMIT = 30;

export type GuideVersion = {
  version: number;
  state: GuideState;
  savedAt: string;
  savedBy: string | null;
};

export type GuideForEditing = {
  /** False until the migration has run, when nothing can be saved. */
  ready: boolean;
  /** Version 0 and empty until the first save. */
  latest: { version: number; content: GuideContent };
  live: { version: number; content: GuideContent } | null;
};

/** Throws on a failed read, so nobody starts over on a guide that exists. */
export async function loadGuideForEditing(
  examId: string
): Promise<GuideForEditing> {
  const newest = (states: GuideState[]) =>
    createAdminClient()
      .from("exam_guide_versions")
      .select("*")
      .eq("exam_id", examId)
      .in("state", states)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();
  const [latest, decided] = await Promise.all([
    newest(["draft", "published", "withdrawn"]),
    newest(["published", "withdrawn"]),
  ]);
  const error = latest.error ?? decided.error;
  if (error && !guideTableMissing(error)) {
    throw new Error(`exam_guide_versions: ${error.message}`);
  }
  return {
    ready: !error,
    latest: latest.data
      ? { version: latest.data.version, content: guideContent(latest.data) }
      : { version: 0, content: EMPTY_GUIDE },
    live:
      decided.data?.state === "published"
        ? { version: decided.data.version, content: guideContent(decided.data) }
        : null,
  };
}

export async function listGuideVersions(examId: string): Promise<GuideVersion[]> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("exam_guide_versions")
    .select("version, state, created_at, created_by")
    .eq("exam_id", examId)
    .order("version", { ascending: false })
    .limit(GUIDE_HISTORY_LIMIT);
  const rows = data ?? [];
  const ids = [...new Set(rows.flatMap((r) => r.created_by ?? []))];
  const { data: people } =
    ids.length > 0
      ? await admin.from("profiles").select("id, full_name").in("id", ids)
      : { data: [] };
  const names = new Map((people ?? []).map((p) => [p.id, p.full_name]));
  return rows.map((r) => ({
    version: r.version,
    state: r.state,
    savedAt: r.created_at,
    savedBy: (r.created_by && names.get(r.created_by)) || null,
  }));
}

export async function loadGuideVersion(
  examId: string,
  version: number
): Promise<GuideContent | null> {
  const { data } = await createAdminClient()
    .from("exam_guide_versions")
    .select("*")
    .eq("exam_id", examId)
    .eq("version", version)
    .maybeSingle();
  return data ? guideContent(data) : null;
}

/** Insert the version after `baseVersion`. The primary key is the concurrency
 * check: if someone saved in between, that number is taken. */
export async function insertGuideVersion(
  examId: string,
  baseVersion: number,
  state: GuideState,
  content: GuideContent,
  adminId: string
): Promise<"saved" | "conflict" | "failed"> {
  const { error } = await createAdminClient().from("exam_guide_versions").insert({
    exam_id: examId,
    version: baseVersion + 1,
    state,
    subtitle: content.subtitle,
    about: content.about,
    questions_help: content.questionsHelp,
    checked_on: content.checkedOn || null,
    created_by: adminId,
  });
  if (!error) return "saved";
  if (error.code === "23505") return "conflict";
  console.error("exam_guide_save_failed", { examId, error });
  return "failed";
}
