import "server-only";

import type { createAdminClient } from "@/lib/supabase/admin";
import { fetchAllRows } from "@/lib/fetch-all";
import {
  ngnContentSchema,
  parseSlotMap,
  versionIssue,
  type NgnContent,
  type NgnVersionRow,
} from "@/lib/ngn-core";
import type { NgnItem } from "@/lib/scoring";

type Admin = ReturnType<typeof createAdminClient>;

/** A question and the version of it to read. */
export type VersionRef = { question_id: string; ngn_version: number | null };

/** Ids per `.in()`: they travel in the URL (see EXPORT_ID_BATCH). */
const ID_BATCH = 150;

function pinned(refs: readonly VersionRef[]): Map<string, number> {
  return new Map(
    refs.flatMap((r) =>
      r.ngn_version === null ? [] : [[r.question_id, r.ngn_version] as const]
    )
  );
}

/**
 * What the student sees of each pinned item. Deliberately reads only
 * question_ngn: this is the loader for in-progress papers, and the key is in
 * a table it never names. Empty, with no query, on a paper without NGN items.
 */
export async function loadNgnContent(
  admin: Admin,
  refs: readonly VersionRef[]
): Promise<Map<string, NgnContent>> {
  const versions = pinned(refs);
  const contents = new Map<string, NgnContent>();
  if (versions.size === 0) return contents;

  const { data, error } = await fetchAllRows((from, to) =>
    admin
      .from("question_ngn")
      .select("question_id, version, content")
      .in("question_id", [...versions.keys()])
      .in("version", [...new Set(versions.values())])
      .order("question_id")
      .order("version")
      .range(from, to)
  );
  if (error) throw new Error(`Failed to load NGN items: ${error.message}`);

  for (const row of data) {
    if (versions.get(row.question_id) !== row.version) continue;
    const parsed = ngnContentSchema.safeParse(row.content);
    if (parsed.success) contents.set(row.question_id, parsed.data);
    else console.error("unreadable NGN item", row.question_id, row.version);
  }
  return contents;
}

/**
 * Pinned items WITH their answer keys: for grading, for a tutor question
 * already revealed, and for finished papers. Never for an unanswered one.
 * Throws on a failed read, because grading without the key would record a
 * wrong verdict for good.
 */
export async function loadNgnItems(
  admin: Admin,
  refs: readonly VersionRef[]
): Promise<Map<string, NgnItem>> {
  const versions = pinned(refs);
  const items = new Map<string, NgnItem>();
  if (versions.size === 0) return items;

  const rows = await loadVersionRows(admin, [...versions.keys()], [
    ...new Set(versions.values()),
  ]);
  for (const { question_id, version, row } of rows) {
    if (versions.get(question_id) !== version) continue;
    const item = toItem(row);
    if (item) items.set(question_id, item);
    else console.error("ungradeable NGN item", question_id, version, versionIssue(row));
  }
  return items;
}

function toItem(row: NgnVersionRow): NgnItem | null {
  if (versionIssue(row) !== null) return null;
  return {
    content: ngnContentSchema.parse(row.content),
    rule: row.scoring_rule,
    causeSlot: row.cause_slot,
    key: parseSlotMap(row.answer_key)!,
  };
}

/** The newest version of each question, as stored: for the publish gate and
 * the editor. A question missing from the map has no version at all. */
export async function loadLatestNgnVersions(
  admin: Admin,
  questionIds: readonly string[]
): Promise<Map<string, NgnVersionRow>> {
  const latest = new Map<string, NgnVersionRow>();
  for (let i = 0; i < questionIds.length; i += ID_BATCH) {
    const rows = await loadVersionRows(admin, questionIds.slice(i, i + ID_BATCH));
    // Rows come oldest first, so the last one written wins.
    for (const { question_id, row } of rows) latest.set(question_id, row);
  }
  return latest;
}

/** The version to pin when these questions are dealt. */
export async function latestNgnVersionNumbers(
  admin: Admin,
  questionIds: readonly string[]
): Promise<Map<string, number>> {
  const latest = new Map<string, number>();
  for (let i = 0; i < questionIds.length; i += ID_BATCH) {
    const ids = questionIds.slice(i, i + ID_BATCH);
    const { data, error } = await fetchAllRows((from, to) =>
      admin
        .from("question_ngn")
        .select("question_id, version")
        .in("question_id", ids)
        .order("question_id")
        .order("version")
        .range(from, to)
    );
    if (error) throw new Error(`Failed to load NGN versions: ${error.message}`);
    // Oldest first, so the last one written is the newest.
    for (const r of data) latest.set(r.question_id, r.version);
  }
  return latest;
}

async function loadVersionRows(
  admin: Admin,
  questionIds: readonly string[],
  versions?: readonly number[]
): Promise<{ question_id: string; version: number; row: NgnVersionRow }[]> {
  const [contents, keys] = await Promise.all([
    fetchAllRows((from, to) => {
      let query = admin
        .from("question_ngn")
        .select("question_id, version, format, scoring_rule, cause_slot, content")
        .in("question_id", [...questionIds]);
      if (versions) query = query.in("version", [...versions]);
      return query.order("question_id").order("version").range(from, to);
    }),
    fetchAllRows((from, to) => {
      let query = admin
        .from("question_ngn_keys")
        .select("question_id, version, answer_key")
        .in("question_id", [...questionIds]);
      if (versions) query = query.in("version", [...versions]);
      return query.order("question_id").order("version").range(from, to);
    }),
  ]);
  if (contents.error || keys.error) {
    throw new Error(
      `Failed to load NGN answer keys: ${(contents.error ?? keys.error)!.message}`
    );
  }
  const keyOf = new Map(
    keys.data.map((k) => [`${k.question_id}:${k.version}`, k.answer_key])
  );
  return contents.data.map(({ question_id, version, ...row }) => ({
    question_id,
    version,
    row: { ...row, answer_key: keyOf.get(`${question_id}:${version}`) ?? null },
  }));
}
