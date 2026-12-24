import "server-only";

import type { AuthoredItem } from "@/lib/ngn-authoring-core";
import {
  ngnContentSchema,
  parseSlotMap,
  type NgnVersionRow,
} from "@/lib/ngn-core";
import { latestNgnVersionNumbers } from "@/lib/ngn";
import type { createAdminClient } from "@/lib/supabase/admin";

type Admin = ReturnType<typeof createAdminClient>;

/** A stored version as the editor's shape, or null if it can't be read. */
export function storedItem(row: NgnVersionRow): AuthoredItem | null {
  const content = ngnContentSchema.safeParse(row.content);
  const key = parseSlotMap(row.answer_key);
  return content.success && key
    ? { content: content.data, key, rule: row.scoring_rule, causeSlot: row.cause_slot }
    : null;
}

export async function nextNgnVersion(admin: Admin, questionId: string): Promise<number> {
  return ((await latestNgnVersionNumbers(admin, [questionId])).get(questionId) ?? 0) + 1;
}

/**
 * Write one immutable version. Returns true on failure, having left nothing
 * behind: a newest version without its key could be dealt but never graded.
 * Two admins saving at once collide on the primary key, so one of them fails.
 */
export async function insertNgnVersion(
  admin: Admin,
  questionId: string,
  version: number,
  item: AuthoredItem
): Promise<boolean> {
  const { error } = await admin.from("question_ngn").insert({
    question_id: questionId,
    version,
    format: item.content.format,
    scoring_rule: item.rule,
    cause_slot: item.causeSlot,
    content: item.content,
  });
  if (error) {
    console.error("could not write NGN version", questionId, version, error);
    return true;
  }
  const { error: keyError } = await admin
    .from("question_ngn_keys")
    .insert({ question_id: questionId, version, answer_key: item.key });
  if (!keyError) return false;
  console.error("could not write NGN key", questionId, version, keyError);
  await admin
    .from("question_ngn")
    .delete()
    .eq("question_id", questionId)
    .eq("version", version);
  return true;
}
