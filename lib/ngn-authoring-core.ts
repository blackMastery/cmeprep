import { z } from "zod";
import {
  keyIssue,
  ngnContentSchema,
  picksIn,
  slotLabel,
  slotMapSchema,
  slotSpecs,
  type NgnContent,
  type NgnContentOf,
  type NgnFormat,
  type ScoringRule,
  type SlotMap,
} from "@/lib/ngn-core";

/**
 * Writing NGN items: the admin editor and the case-study importer. Pure and
 * safe for Client Components, but it handles answer keys, so only admin
 * screens may use it.
 */

/** A whole item: what question_ngn and question_ngn_keys hold together. */
export type AuthoredItem = {
  content: NgnContent;
  rule: ScoringRule;
  causeSlot: string | null;
  key: SlotMap;
};

const authoredSchema = z.object({
  content: ngnContentSchema,
  rule: z.enum(["zero_one", "plus_minus", "rationale"]),
  causeSlot: z.string().nullable(),
  key: slotMapSchema,
});

/** Check an item from the editor or a file: usable as it stands, or why not. */
export function checkAuthoredItem(
  raw: unknown
): { ok: true; item: AuthoredItem } | { ok: false; error: string } {
  const parsed = authoredSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { content, rule, causeSlot, key } = parsed.data;
  const issue = keyIssue(content, rule, causeSlot, key);
  return issue ? { ok: false, error: issue } : { ok: true, item: parsed.data };
}

// ── Highlight markup ────────────────────────────────────────

/**
 * Highlight items are written as text: [[phrase]] can be selected and
 * [[*phrase]] is also correct. A blank line starts a new block.
 */
export function parseHighlightMarkup(
  text: string
): { ok: true; blocks: NgnContentOf<"highlight">["blocks"]; key: SlotMap } | { ok: false; error: string } {
  const correct: string[] = [];
  let next = 1;
  const blocks = text
    .replace(/\r\n?/g, "\n")
    .split(/\n[ \t]*\n/)
    .map((block) => block.trim())
    .filter((block) => block !== "")
    .map((block) => ({
      segments: block
        // A bracket right before a mark is text: "[[[*a]]" is "[" then "*a".
        .split(/(\[\[(?!\[)[\s\S]*?\]\])/)
        .filter((piece) => piece !== "")
        .map((piece) => {
          const mark = /^\[\[(\*?)([\s\S]*)\]\]$/.exec(piece);
          if (!mark) return { text: piece };
          const id = `h${next++}`;
          if (mark[1]) correct.push(id);
          return { text: mark[2].trim(), id };
        }),
    }));

  for (const { segments } of blocks) {
    for (const segment of segments) {
      if (/\[\[|\]\]/.test(segment.text)) {
        return { ok: false, error: "Every [[ needs a matching ]]" };
      }
      if ("id" in segment && segment.text === "") {
        return { ok: false, error: "Write a phrase between [[ and ]]" };
      }
    }
  }
  return { ok: true, blocks, key: { text: correct } };
}

/** A plain phrase as a mark. Spaces are trimmed on reading, so one keeps a
 * phrase's own "*" from marking it correct, and its brackets from joining the
 * mark's. */
const plainMark = (text: string) =>
  `[[${/^[*[]/.test(text) ? " " : ""}${text}${text.endsWith("]") ? " " : ""}]]`;

const correctMark = (text: string) => `[[*${text}${text.endsWith("]") ? " " : ""}]]`;

export function highlightMarkup(
  content: NgnContentOf<"highlight">,
  key: SlotMap
): string {
  const correct = picksIn(key, "text");
  return content.blocks
    .map((block) =>
      block.segments
        .map((s) =>
          s.id ? (correct.includes(s.id) ? correctMark(s.text) : plainMark(s.text)) : s.text
        )
        .join("")
    )
    .join("\n\n");
}

// ── Comparing keys ──────────────────────────────────────────

/** Every choice by id, for showing a key to a person. */
export function choiceLabels(content: NgnContent): Map<string, string> {
  const lists = (() => {
    switch (content.format) {
      case "highlight":
        return [
          content.blocks.flatMap((b) =>
            b.segments.flatMap((s) => (s.id ? [{ id: s.id, label: s.text }] : []))
          ),
        ];
      case "matrix":
        return [content.columns];
      case "dropdown":
        return content.slots.map((s) => s.choices);
      case "dragdrop":
        return content.banks.map((b) => b.choices);
      case "grouped":
        return content.groups.map((g) => g.choices);
      case "bowtie":
        return [content.conditions, content.actions, content.parameters];
      case "numeric":
        return [];
    }
  })();
  return new Map(lists.flat().map((c) => [c.id, c.label]));
}

/** The key in words, for the audit log. */
export function describeKey({ content, key }: AuthoredItem): Record<string, string[]> {
  if (content.format === "numeric") return key;
  const labels = choiceLabels(content);
  return Object.fromEntries(
    slotSpecs(content).map((s) => [
      slotLabel(content, s.id),
      picksIn(key, s.id).map((id) => labels.get(id) ?? id),
    ])
  );
}

/**
 * Whether the same response could now score differently. Compared by id, so
 * rewording a choice is not a key change, except for highlight: its ids are
 * renumbered on every save, so its phrases are compared instead.
 */
export function authoredKeyChanged(before: AuthoredItem, after: AuthoredItem): boolean {
  if (
    before.content.format !== after.content.format ||
    before.rule !== after.rule ||
    before.causeSlot !== after.causeSlot
  ) {
    return true;
  }
  const canonical = (item: AuthoredItem) => {
    if (item.content.format === "numeric") {
      // By value: rewriting 0.5 as .50 changes nobody's score.
      const at = (slot: string) => picksIn(item.key, slot)[0];
      const value = at("value");
      return [at("min") ?? value, at("max") ?? value].map(Number).join();
    }
    const labels = item.content.format === "highlight" ? choiceLabels(item.content) : null;
    return JSON.stringify(
      slotSpecs(item.content)
        .map((s) => [
          s.id,
          picksIn(item.key, s.id).map((id) => labels?.get(id) ?? id).sort(),
        ])
        .sort()
    );
  };
  return canonical(before) !== canonical(after);
}

/** Whether saving needs a new version at all. */
export function sameItem(a: AuthoredItem, b: AuthoredItem): boolean {
  return stable(a) === stable(b);
}

/** JSON with sorted keys: Postgres does not keep jsonb key order. */
function stable(value: unknown): string {
  return JSON.stringify(value, (_, v: unknown) =>
    v !== null && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
      : v
  );
}

// ── A blank item for the editor ─────────────────────────────

/** `newId` must give a different short id each time. */
export function blankItem(format: NgnFormat, newId: () => string): AuthoredItem {
  const list = (n: number) => Array.from({ length: n }, () => ({ id: newId(), label: "" }));
  const base = { rule: "zero_one" as ScoringRule, causeSlot: null, key: {} };
  switch (format) {
    case "highlight":
      return { ...base, rule: "plus_minus", content: { format, blocks: [] } };
    case "matrix":
      return { ...base, content: { format, rows: list(3), columns: list(2) } };
    case "dropdown":
      return {
        ...base,
        content: { format, template: "", slots: [{ id: newId(), choices: list(3) }] },
      };
    case "dragdrop": {
      const bank = newId();
      return {
        ...base,
        content: {
          format,
          template: "",
          banks: [{ id: bank, label: "Choices", choices: list(4) }],
          slots: [{ id: newId(), bankId: bank }],
        },
      };
    }
    case "grouped":
      return {
        ...base,
        rule: "plus_minus",
        content: {
          format,
          groups: [1, 2].map(() => ({ id: newId(), label: "", choices: list(3) })),
        },
      };
    case "bowtie":
      return {
        ...base,
        content: { format, conditions: list(4), actions: list(5), parameters: list(5) },
      };
    case "numeric":
      return { ...base, content: { format, unit: "", roundTo: "tenth" } };
  }
}
