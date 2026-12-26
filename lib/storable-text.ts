/**
 * Text Postgres can store. It refuses NUL in any text or jsonb value, and
 * PostgREST refuses half a surrogate pair, each failing the WHOLE statement:
 * one such character in one answer would lose an entire autosave batch.
 *
 * Removed rather than rejected, because the runner resends a rejected batch
 * until it is accepted, and nobody can see the character to delete it.
 */
export function storableText(text: string): string {
  return text.replace(/[\u0000\p{Surrogate}]/gu, "");
}
