import "server-only";

import { fetchAllRows } from "@/lib/fetch-all";
import { createAdminClient } from "@/lib/supabase/admin";

/** `.in()` rides the URL, so ids go in batches. */
const ID_CHUNK = 100;

/**
 * Every table where a row means a student has used the question. Most of
 * these foreign keys would refuse the delete anyway, but one refusal fails
 * its whole batch, so used questions are left out first. `notes` and
 * `bookmarks` CASCADE: without this check a student's own notes would be
 * deleted silently. A new table that references questions belongs here.
 */
const HISTORY_TABLES = [
  "test_questions",
  "test_answers",
  "attempts",
  "notes",
  "bookmarks",
  "question_reports",
  "osce_grading_events",
  "osce_grade_reports",
  "translation_events",
] as const;

export type PurgeOutcome = {
  purgedIds: string[];
  kept: number;
  /** Set when it stopped early; `purgedIds` are gone regardless. */
  failed: boolean;
};

/**
 * Permanently delete a subject's soft-deleted questions that no student has
 * used. Options, model answers, interactive versions and translations go with
 * them by cascade. The caller must have verified the admin.
 */
export async function purgeDeletedQuestions(
  subjectId: string
): Promise<PurgeOutcome> {
  const admin = createAdminClient();
  const outcome: PurgeOutcome = { purgedIds: [], kept: 0, failed: false };

  const { data: rows, error } = await fetchAllRows((from, to) =>
    admin
      .from("questions")
      .select("id")
      .eq("subject_id", subjectId)
      .not("deleted_at", "is", null)
      .order("id")
      .range(from, to)
  );
  if (error || !rows) return { ...outcome, failed: true };

  for (let i = 0; i < rows.length; i += ID_CHUNK) {
    const ids = rows.slice(i, i + ID_CHUNK).map((r) => r.id);

    const histories = await Promise.all(
      HISTORY_TABLES.map((table) =>
        fetchAllRows((from, to) =>
          admin
            .from(table)
            .select("question_id")
            .in("question_id", ids)
            .order("question_id")
            .range(from, to)
        )
      )
    );
    // An unread table is not an empty one: never delete on a failed check.
    if (histories.some((h) => h.error || !h.data)) {
      return { ...outcome, failed: true };
    }

    const used = new Set(
      histories.flatMap((h) => (h.data ?? []).map((r) => r.question_id))
    );
    outcome.kept += used.size;
    const unused = ids.filter((id) => !used.has(id));
    if (unused.length === 0) continue;

    const { data: gone, error: deleteError } = await admin
      .from("questions")
      .delete()
      .in("id", unused)
      // Again, in case one was restored or moved since the list was read.
      .eq("subject_id", subjectId)
      .not("deleted_at", "is", null)
      .select("id");
    if (deleteError) return { ...outcome, failed: true };
    outcome.purgedIds.push(...(gone ?? []).map((r) => r.id));
  }

  return outcome;
}
