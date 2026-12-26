import { z } from "zod";

import { storableText } from "@/lib/storable-text";

/**
 * The Next Generation NCLEX formats: content shapes, limits, and what a
 * legal response looks like. Pure and safe for Client Components: it holds
 * no answer keys and does no scoring (that is lib/scoring.ts, server-side).
 *
 * A response and an answer key have the same shape: slot id → choice ids.
 * What the slots ARE differs per format; `slotSpecs` is the one place that
 * says so, and every rule below is derived from it.
 *
 * `numeric` is the exception: the response is `{ answer: ["12.5"] }`, the
 * number as typed, and the key is `{ value, min?, max? }`.
 */

export type SlotMap = Record<string, string[]>;
export type ScoringRule = "zero_one" | "plus_minus" | "rationale";

export const NGN_FORMATS = [
  "highlight",
  "matrix",
  "dropdown",
  "dragdrop",
  "grouped",
  "bowtie",
  "numeric",
] as const;

export const NGN_FORMAT_LABEL: Record<(typeof NGN_FORMATS)[number], string> = {
  highlight: "Highlight",
  matrix: "Matrix",
  dropdown: "Drop-down",
  dragdrop: "Drag and drop",
  grouped: "Grouped multiple response",
  bowtie: "Bow-tie",
  numeric: "Calculation",
};

/** How a calculated answer must be rounded, and the decimals that leaves. */
export const ROUND_TO = { whole: 0, tenth: 1, hundredth: 2 } as const;
export type RoundTo = keyof typeof ROUND_TO;

export const ROUND_TO_LABEL: Record<RoundTo, string> = {
  whole: "whole number",
  tenth: "tenth",
  hundredth: "hundredth",
};

export const MAX_SLOTS = 20;
export const MAX_PICKS_PER_SLOT = 30;
export const MAX_ID_LENGTH = 20;

// ── Content ─────────────────────────────────────────────────

const id = z
  .string()
  .max(MAX_ID_LENGTH)
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/, "Ids are short letters-and-digits codes");
const text = () => z.string().overwrite(storableText);
const label = text().trim().min(1, "Every choice needs text").max(500, "Keep each choice under 500 characters");
const choice = z.object({ id, label });
const choices = z.array(choice).min(2, "Add at least two choices").max(MAX_PICKS_PER_SLOT, "That is too many choices for one list");
const template = text().trim().min(1, "Write the sentence with its blanks").max(4000, "The sentence is too long");
const exhibitMd = text().trim().min(1).max(20_000, "The patient chart is too long").optional();

const contentShape = z.discriminatedUnion("format", [
  z.object({
    format: z.literal("highlight"),
    exhibitMd,
    blocks: z
      .array(
        z.object({
          // An id marks the segment as one the student can highlight.
          segments: z
            .array(z.object({ text: text().min(1).max(4000, "A paragraph is too long"), id: id.optional() }))
            .min(1)
            .max(100, "Mark fewer phrases in one paragraph"),
        })
      )
      .min(1, "Write the passage")
      .max(20, "Use fewer paragraphs"),
  }),
  z.object({
    format: z.literal("matrix"),
    exhibitMd,
    rows: z.array(choice).min(1, "Add at least one row").max(MAX_SLOTS),
    columns: z.array(choice).min(2, "Add at least two columns").max(8),
  }),
  z.object({
    format: z.literal("dropdown"),
    exhibitMd,
    template,
    slots: z.array(z.object({ id, choices })).min(1).max(MAX_SLOTS),
  }),
  z.object({
    format: z.literal("dragdrop"),
    exhibitMd,
    template,
    banks: z.array(z.object({ id, label: text().trim().max(200), choices })).min(1).max(6),
    slots: z.array(z.object({ id, bankId: id })).min(1).max(MAX_SLOTS),
  }),
  z.object({
    format: z.literal("grouped"),
    exhibitMd,
    groups: z.array(z.object({ id, label, choices })).min(1).max(MAX_SLOTS),
  }),
  z.object({
    format: z.literal("bowtie"),
    exhibitMd,
    conditions: choices,
    actions: choices,
    parameters: choices,
  }),
  z.object({
    format: z.literal("numeric"),
    exhibitMd,
    unit: text()
      .trim()
      .min(1, "Say what unit the answer is in, like mL/hr")
      .max(40, "Keep the unit under 40 characters"),
    roundTo: z.enum(["whole", "tenth", "hundredth"], "Say how to round the answer"),
  }),
]);

export type NgnContent = z.infer<typeof contentShape>;
export type NgnFormat = NgnContent["format"];
export type NgnContentOf<F extends NgnFormat> = Extract<NgnContent, { format: F }>;
export type NgnChoice = z.infer<typeof choice>;

export type TemplatePart =
  | { kind: "text"; text: string }
  /** `slot` indexes content.slots: `[1]` is slots[0]. */
  | { kind: "blank"; slot: number };

/** "Give [1] because of [2]." → text and blanks, in reading order. */
export function templateParts(source: string): TemplatePart[] {
  return source.split(/(\[\d{1,2}\])/).flatMap((piece): TemplatePart[] => {
    const blank = /^\[(\d{1,2})\]$/.exec(piece);
    if (blank) return [{ kind: "blank", slot: Number(blank[1]) - 1 }];
    return piece === "" ? [] : [{ kind: "text", text: piece }];
  });
}

/** Rules that span the whole item, which the field-by-field schema can't see. */
function contentIssue(content: NgnContent): string | null {
  const ids: string[] = [];
  const addChoices = (list: readonly NgnChoice[]) => ids.push(...list.map((c) => c.id));

  switch (content.format) {
    case "highlight": {
      const marked = content.blocks.flatMap((b) =>
        b.segments.flatMap((s) => (s.id ? [s.id] : []))
      );
      if (marked.length < 2) return "Mark at least two phrases that can be highlighted";
      if (marked.length > MAX_PICKS_PER_SLOT) {
        return `At most ${MAX_PICKS_PER_SLOT} phrases can be highlighted`;
      }
      ids.push(...marked);
      break;
    }
    case "matrix":
      addChoices(content.rows);
      addChoices(content.columns);
      break;
    case "dropdown":
      for (const s of content.slots) {
        ids.push(s.id);
        addChoices(s.choices);
      }
      break;
    case "dragdrop":
      for (const b of content.banks) {
        ids.push(b.id);
        addChoices(b.choices);
      }
      for (const s of content.slots) {
        ids.push(s.id);
        if (!content.banks.some((b) => b.id === s.bankId)) {
          return `Blank "${s.id}" uses a choice list that doesn't exist`;
        }
      }
      break;
    case "grouped":
      for (const g of content.groups) {
        ids.push(g.id);
        addChoices(g.choices);
      }
      break;
    case "bowtie":
      addChoices(content.conditions);
      addChoices(content.actions);
      addChoices(content.parameters);
      break;
    case "numeric":
      break;
  }

  if (new Set(ids).size !== ids.length) return "Every id in the item must be different";

  if (content.format === "dropdown" || content.format === "dragdrop") {
    const blanks = templateParts(content.template).flatMap((p) =>
      p.kind === "blank" ? [p.slot] : []
    );
    const expected = content.slots.map((_, i) => i);
    if ([...blanks].sort((a, b) => a - b).join() !== expected.join()) {
      return `The sentence must contain each blank once: ${expected
        .map((i) => `[${i + 1}]`)
        .join(", ")}`;
    }
  }
  return null;
}

export const ngnContentSchema = contentShape.superRefine((content, ctx) => {
  const issue = contentIssue(content);
  if (issue) ctx.addIssue({ code: "custom", message: issue });
});

export const slotMapSchema = z
  .record(
    z.string().min(1).max(MAX_ID_LENGTH),
    z.array(z.string().min(1).max(MAX_ID_LENGTH)).max(MAX_PICKS_PER_SLOT)
  )
  .refine((map) => Object.keys(map).length <= MAX_SLOTS, "Too many answers");

/** A stored response or key; null when it isn't one. */
export function parseSlotMap(raw: unknown): SlotMap | null {
  const parsed = slotMapSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

// ── Typed numbers ───────────────────────────────────────────

/**
 * Digits with at most one decimal point; up to 7 before and 4 after it.
 * Anything else is refused, never interpreted: reading "1,5" as 1.5 when 15
 * was meant (or the reverse) is a tenfold dosing error.
 */
export function parseNumericAnswer(raw: string): number | null {
  const text = raw.trim();
  return /^(\d{1,7}(\.\d{0,4})?|\.\d{1,4})$/.test(text) ? Number(text) : null;
}

/** Whether a typed answer falls in a key's range: `value`, or `min` to `max`. */
export function numericMatches(key: SlotMap, raw: string | undefined): boolean {
  const typed = raw === undefined ? null : parseNumericAnswer(raw);
  const target = picksIn(key, "value")[0];
  if (typed === null || target === undefined) return false;
  return (
    typed >= Number(picksIn(key, "min")[0] ?? target) &&
    typed <= Number(picksIn(key, "max")[0] ?? target)
  );
}

/** Why this isn't a usable key for a typed number, or null. */
function numericKeyIssue(roundTo: RoundTo, key: SlotMap): string | null {
  const known = ["value", "min", "max"];
  if (Object.entries(key).some(([k, v]) => !known.includes(k) || v.length > 1)) {
    return "The answer key is unreadable";
  }
  const [value, min, max] = known.map((k) => picksIn(key, k)[0]);
  if (value === undefined) return "Fill in the correct answer";
  const numbers = [value, min, max].map((v) =>
    v === undefined ? undefined : parseNumericAnswer(v)
  );
  if (numbers.includes(null)) {
    return "Write answers as plain numbers, like 12.5, with no commas or units";
  }
  const decimals = (value.trim().split(".")[1] ?? "").replace(/0+$/, "").length;
  if (decimals > ROUND_TO[roundTo]) {
    return `The correct answer must be rounded to the nearest ${ROUND_TO_LABEL[roundTo]}`;
  }
  const [target, low, high] = numbers as [number, number?, number?];
  if ((low === undefined) !== (high === undefined)) {
    return "Give both ends of the accepted range, or neither";
  }
  if (low !== undefined && high !== undefined && !(low <= target && target <= high)) {
    return "The correct answer must be inside the accepted range";
  }
  return null;
}

// ── Slots ───────────────────────────────────────────────────

export type SlotSpec = {
  id: string;
  choiceIds: string[];
  /** Picks needed before the slot counts as filled in. */
  min: number;
  /** Most picks the slot takes. */
  max: number;
};

export function slotSpecs(content: NgnContent): SlotSpec[] {
  const ids = (list: readonly NgnChoice[]) => list.map((c) => c.id);
  const one = (slot: string, choiceIds: string[]): SlotSpec => ({
    id: slot,
    choiceIds,
    min: 1,
    max: 1,
  });

  switch (content.format) {
    case "highlight": {
      const choiceIds = content.blocks.flatMap((b) =>
        b.segments.flatMap((s) => (s.id ? [s.id] : []))
      );
      return [{ id: "text", choiceIds, min: 1, max: choiceIds.length }];
    }
    case "matrix":
      return content.rows.map((r) => one(r.id, ids(content.columns)));
    case "dropdown":
      return content.slots.map((s) => one(s.id, ids(s.choices)));
    case "dragdrop":
      return content.slots.map((s) =>
        one(s.id, ids(content.banks.find((b) => b.id === s.bankId)?.choices ?? []))
      );
    case "grouped":
      return content.groups.map((g) => ({
        id: g.id,
        choiceIds: ids(g.choices),
        min: 1,
        max: g.choices.length,
      }));
    case "bowtie":
      return [
        one("condition", ids(content.conditions)),
        { id: "actions", choiceIds: ids(content.actions), min: 2, max: 2 },
        { id: "parameters", choiceIds: ids(content.parameters), min: 2, max: 2 },
      ];
    case "numeric":
      // The one slot holding typed text; `responseIssue` checks it as a number.
      return [one("answer", [])];
  }
}

/** What an author would call a slot; ids mean nothing to them. */
export function slotLabel(content: NgnContent, slotId: string): string {
  switch (content.format) {
    case "matrix":
      return content.rows.find((r) => r.id === slotId)?.label ?? slotId;
    case "grouped":
      return content.groups.find((g) => g.id === slotId)?.label ?? slotId;
    case "dropdown":
    case "dragdrop":
      return `blank [${content.slots.findIndex((s) => s.id === slotId) + 1}]`;
    case "highlight":
      return "the highlighted phrases";
    case "bowtie":
      return slotId;
    case "numeric":
      return "the answer";
  }
}

/** Own properties only: a slot called "constructor" must not find a function. */
export function picksIn(map: SlotMap | null | undefined, slot: string): string[] {
  return map && Object.hasOwn(map, slot) ? map[slot] : [];
}

/**
 * Why this response is not one the item allows, or null. An unfinished
 * response is fine (autosave stores those); an over-picked one is not, since
 * under zero_one scoring picking everything would earn full marks.
 */
export function responseIssue(content: NgnContent, response: SlotMap): string | null {
  const specs = new Map(slotSpecs(content).map((s) => [s.id, s]));
  const placed = new Set<string>();

  for (const [slot, picks] of Object.entries(response)) {
    const spec = specs.get(slot);
    if (!spec) return `Unknown answer slot "${slot}"`;
    if (new Set(picks).size !== picks.length) return `Repeated choice in "${slot}"`;
    if (picks.length > spec.max) return `Too many choices in "${slot}"`;
    for (const pick of picks) {
      if (content.format === "numeric") {
        if (parseNumericAnswer(pick) === null) return "The answer is not a number";
        continue;
      }
      if (!spec.choiceIds.includes(pick)) return `Unknown choice "${pick}" in "${slot}"`;
      if (content.format === "dragdrop") {
        if (placed.has(pick)) return `Choice "${pick}" fills more than one blank`;
        placed.add(pick);
      }
    }
  }
  return null;
}

/** Every slot filled in; for a calculation, with something that reads as a number. */
export function isComplete(content: NgnContent, response: SlotMap | null): boolean {
  return slotSpecs(content).every((s) => {
    const picks = picksIn(response, s.id);
    return (
      picks.length >= s.min &&
      (content.format !== "numeric" || picks.every((p) => parseNumericAnswer(p) !== null))
    );
  });
}

export function hasResponse(response: SlotMap | null | undefined): boolean {
  return response ? Object.values(response).some((picks) => picks.length > 0) : false;
}

/**
 * The one meaning of "answered" for the palette, submit dialog and results.
 * NGN items leave the option selection empty, so checking its length alone
 * would show every one of them as blank.
 */
export function isAnswered(
  question: { type: string },
  answer: { selected: readonly string[]; response?: SlotMap | null } | undefined
): boolean {
  if (!answer) return false;
  return question.type === "ngn"
    ? hasResponse(answer.response)
    : answer.selected.length > 0;
}

/**
 * Put a choice into place `index` of a slot, replacing what was there. A
 * choice sits in one place at a time, so it leaves wherever it was.
 */
export function placeChoice(
  response: SlotMap,
  slot: string,
  index: number,
  choiceId: string
): SlotMap {
  const target = [...picksIn(response, slot)];
  if (index < target.length) target[index] = choiceId;
  else target.push(choiceId);

  const next: SlotMap = {};
  for (const [key, picks] of Object.entries(response)) {
    if (key !== slot) next[key] = picks.filter((p) => p !== choiceId);
  }
  const position = index < target.length ? index : target.length - 1;
  next[slot] = target.filter((p, i) => p !== choiceId || i === position);
  return next;
}

export function removeChoice(response: SlotMap, slot: string, choiceId: string): SlotMap {
  return { ...response, [slot]: picksIn(response, slot).filter((p) => p !== choiceId) };
}

// ── Authoring checks ────────────────────────────────────────

/** plus_minus where any number may be picked, otherwise picking everything
 * would be free; zero_one where the number of picks is fixed. */
const RULES: Record<NgnFormat, readonly ScoringRule[]> = {
  highlight: ["plus_minus"],
  grouped: ["plus_minus"],
  matrix: ["zero_one"],
  bowtie: ["zero_one"],
  dropdown: ["zero_one", "rationale"],
  dragdrop: ["zero_one", "rationale"],
  numeric: ["zero_one"],
};

/** Why this key can't score the item, or null. */
export function keyIssue(
  content: NgnContent,
  rule: ScoringRule,
  causeSlot: string | null,
  key: SlotMap
): string | null {
  if (!RULES[content.format].includes(rule)) {
    return `${NGN_FORMAT_LABEL[content.format]} items can't use the "${rule}" scoring rule`;
  }
  const specs = slotSpecs(content);
  if (rule === "rationale") {
    if (!causeSlot || !specs.some((s) => s.id === causeSlot)) {
      return "Say which blank is the cause";
    }
    if (specs.length < 2) return "A rationale item needs a cause and at least one effect";
  } else if (causeSlot !== null) {
    return "Only rationale items have a cause";
  }

  // The one format whose key isn't shaped like a response.
  if (content.format === "numeric") return numericKeyIssue(content.roundTo, key);

  const illegal = responseIssue(content, key);
  if (illegal) return `Answer key: ${illegal}`;
  const missing = specs.find((s) => picksIn(key, s.id).length < s.min);
  return missing ? `The answer key is incomplete for "${slotLabel(content, missing.id)}"` : null;
}

/** A question_ngn row joined to its key, exactly as stored. */
export type NgnVersionRow = {
  format: string;
  scoring_rule: ScoringRule;
  cause_slot: string | null;
  content: unknown;
  answer_key: unknown;
};

/** Why a stored version must not go live, or null. */
export function versionIssue(row: NgnVersionRow): string | null {
  const content = ngnContentSchema.safeParse(row.content);
  if (!content.success) return content.error.issues[0].message;
  // The column is what lists and filters read; a mismatch would mislabel it.
  if (content.data.format !== row.format) return "The stored format doesn't match the item";
  const key = parseSlotMap(row.answer_key);
  if (!key) return "The answer key is missing or unreadable";
  return keyIssue(content.data, row.scoring_rule, row.cause_slot, key);
}
