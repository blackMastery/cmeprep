/**
 * Wording for deleting a subject and for permanently deleting its hidden
 * questions. Shared by the subject page and its actions, so the page never
 * gives advice the action would contradict.
 */

const count = (n: number) =>
  `${n.toLocaleString("en-US")} question${n === 1 ? "" : "s"}`;
const deletedCount = (n: number) =>
  `${n.toLocaleString("en-US")} deleted question${n === 1 ? "" : "s"}`;

/**
 * Why a subject can't be deleted yet, or null when it can.
 *
 * Deleting a question only hides it, and the hidden row still belongs to the
 * subject. A subject that looks empty can therefore be blocked, so the hidden
 * ones are named, with the step that clears them.
 */
export function subjectDeleteBlocker(
  live: number,
  deleted: number
): string | null {
  if (live === 0 && deleted === 0) return null;
  if (deleted === 0) {
    return `This subject still has ${count(live)}. Move them to another subject, or delete them and then permanently delete them here.`;
  }
  if (live === 0) {
    return `This subject has no live questions, but ${deletedCount(deleted)} still belong${deleted === 1 ? "s" : ""} to it. Permanently delete ${deleted === 1 ? "it" : "them"} first.`;
  }
  return `This subject still has ${count(live)}, plus ${deletedCount(deleted)}. Move or delete the live ones, then permanently delete the deleted ones.`;
}

/** What a permanent delete did. `kept` questions have student history. */
export function purgeResult(
  purged: number,
  kept: number
): { error?: string; success?: string } {
  if (purged === 0 && kept === 0) {
    return { error: "There are no deleted questions to remove." };
  }
  const keptNote = `${count(kept)} kept because students have used ${kept === 1 ? "it" : "them"}, so this subject can't be deleted.`;
  if (purged === 0) return { error: `Nothing was removed: ${keptNote}` };
  const done = `${count(purged)} permanently deleted.`;
  return { success: kept > 0 ? `${done} ${keptNote}` : done };
}
