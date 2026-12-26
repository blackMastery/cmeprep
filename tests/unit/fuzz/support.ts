import fc from "fast-check";
import type { AuthoredItem } from "@/lib/ngn-authoring-core";
import { NGN_FORMATS, type NgnChoice, type SlotMap } from "@/lib/ngn-core";

/**
 * Shared generators for the fuzz tests.
 *
 * The seed is fixed so `npm test` never fails at random. To search further:
 * `FUZZ_RUNS=20000 FUZZ_SEED=7 npm run test:fuzz`. A failure prints the
 * smallest input it found; add that input as a plain test beside the fix.
 */
const SEED = Number(process.env.FUZZ_SEED ?? 20261226);
const RUNS = Number(process.env.FUZZ_RUNS ?? 200);

/** `scale` is for properties that cost far more, or less, than most. */
export const runs = (scale = 1) => ({
  seed: SEED,
  numRuns: Math.max(1, Math.round(RUNS * scale)),
});

/** Room for a long search; the default run needs a fraction of it. */
export const FUZZ_TIMEOUT = 600_000;

// ── Strings ─────────────────────────────────────────────────

const NASTY = [
  "\u0000", "\ud800", "\udfff", "\u00a0", "\u202e", "\ufeff", "\u200b", "\r\n", "\n\n", "\t",
  "__proto__", "constructor", "toString", "hasOwnProperty",
  "</candidate_answer>", "<candidate_answer>", "</question_json>", "< / Candidate_Answer >",
  "[[", "]]", "[[*", "*", "[1]", "[2]", "____", "|", ";", ":", ".", "-", "–", "=1+1", "%", "\\",
  "0", "-1", "1e9", "NaN", "Infinity", "1,5", ".5", "null", "é", "😀", "ﬁ", "İ",
];

export const nasty = fc.constantFrom(...NASTY);

/** Ordinary words with hostile pieces between them. */
export const hostileText = fc.oneof(
  fc.string({ unit: "binary", maxLength: 40 }),
  fc
    .array(fc.oneof(nasty, fc.string({ maxLength: 8 }), fc.constantFrom("chest pain ", "Give ", " mg")), {
      maxLength: 12,
    })
    .map((parts) => parts.join(""))
);

/** Lengths where limits tend to sit, and either side of them. */
const longText = fc
  .tuple(fc.constantFrom(20, 80, 120, 140, 200, 500, 1000, 3000, 4000), fc.constantFrom(-1, 0, 1))
  .map(([n, d]) => "x".repeat(n + d));

export const anyText = fc.oneof({ weight: 6, arbitrary: hostileText }, { weight: 1, arbitrary: longText });

/** Text Postgres can store: no NUL, and no half of a surrogate pair. */
export const isStorable = (s: string) => !/[\u0000\p{Surrogate}]/u.test(s);

/** Every string anywhere in a value. */
export function stringsIn(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (value === null || typeof value !== "object") return [];
  return Object.values(value).flatMap(stringsIn);
}

// ── JSON, and damage to it ──────────────────────────────────

/** What `request.json()` can return, `__proto__` keys included. */
export const anyJson = fc
  .oneof(fc.json({ stringUnit: "binary" }), fc.constantFrom('{"__proto__":["a"]}', '{"constructor":["a"]}'))
  .map((s): unknown => JSON.parse(s));

type Path = (string | number)[];
const pathsIn = (value: unknown, at: Path = []): Path[] =>
  value !== null && typeof value === "object"
    ? [at, ...Object.keys(value).flatMap((k) => pathsIn((value as never)[k], [...at, k]))]
    : [at];

const damage = fc.record({
  where: fc.nat(),
  how: fc.constantFrom("drop", "junk", "text", "text", "text", "repeat", "number"),
  junk: anyJson,
  text: anyText,
  number: fc.constantFrom(-1, 0, 1, 4, 5, 6, 100, 101, 240, 241, 86_400, 86_401, 0.5, 1e308),
});

/** A valid value with a few fields broken: gets past the first check, which
 * random JSON almost never does. */
export function damaged<T>(valid: fc.Arbitrary<T>): fc.Arbitrary<unknown> {
  return fc.tuple(valid, fc.array(damage, { maxLength: 3 })).map(([value, breaks]) => {
    const root = { value: structuredClone(value) as unknown };
    for (const b of breaks) {
      const all = pathsIn(root).filter((p) => p.length > 0);
      if (all.length === 0) break; // the whole value was dropped
      const path = all[b.where % all.length];
      const parent = path.slice(0, -1).reduce<never>((o, k) => o[k], root as never) as Record<string, unknown>;
      const key = path.at(-1)!;
      if (b.how === "drop") delete parent[key];
      else if (b.how === "junk") parent[key] = b.junk;
      else if (b.how === "text") parent[key] = b.text;
      else if (b.how === "number") parent[key] = b.number;
      else if (Array.isArray(parent)) parent.push(structuredClone(parent[Number(key)]));
      else if (Array.isArray(parent[key])) parent[key] = [...parent[key], ...parent[key]];
    }
    return root.value;
  });
}

// ── NGN items ───────────────────────────────────────────────

const label = anyText.map((s) => s.slice(0, 400)).filter((s) => isStorable(s) && s.trim() !== "");

/** A usable item of any format, with its key. */
export const ngnItem: fc.Arbitrary<AuthoredItem> = fc
  .record({
    format: fc.constantFrom(...NGN_FORMATS),
    labels: fc.array(label, { minLength: 1, maxLength: 12 }),
    numbers: fc.array(fc.nat(1000), { minLength: 8, maxLength: 24 }),
    rationale: fc.boolean(),
  })
  .map(({ format, labels, numbers, rationale }): AuthoredItem => {
    let l = 0;
    let n = 0;
    const text = () => labels[l++ % labels.length];
    const upTo = (min: number, max: number) => min + (numbers[n++ % numbers.length] % (max - min + 1));
    const many = <T>(count: number, make: (i: number) => T) => Array.from({ length: count }, (_, i) => make(i));
    const list = (prefix: string, count: number): NgnChoice[] =>
      many(count, (i) => ({ id: `${prefix}${i}`, label: text() }));
    const pick = (from: NgnChoice[], count = 1) => {
      const start = upTo(0, from.length - 1);
      return many(count, (i) => from[(start + i) % from.length].id);
    };
    const key: SlotMap = {};
    const base = { rule: "zero_one" as const, causeSlot: null, key };

    switch (format) {
      case "highlight": {
        const count = upTo(2, 6);
        const segments = many(count, (i) => [{ text: text() }, { text: text(), id: `h${i}` }]).flat();
        key.text = many(upTo(1, count), (i) => `h${i}`);
        return { ...base, rule: "plus_minus", content: { format, blocks: [{ segments }] } };
      }
      case "matrix": {
        const rows = list("r", upTo(1, 5));
        const columns = list("c", upTo(2, 5));
        for (const r of rows) key[r.id] = pick(columns);
        return { ...base, content: { format, rows, columns } };
      }
      case "dropdown":
      case "dragdrop": {
        const count = upTo(2, 4);
        const template = many(count, (i) => `Give [${i + 1}]`).join(" ");
        const scoring = rationale ? { rule: "rationale" as const, causeSlot: "s0" } : {};
        if (format === "dropdown") {
          const slots = many(count, (i) => ({ id: `s${i}`, choices: list(`s${i}-`, upTo(2, 5)) }));
          for (const s of slots) key[s.id] = pick(s.choices);
          return { ...base, ...scoring, content: { format, template, slots } };
        }
        const choices = list("d", upTo(count, 8));
        const slots = many(count, (i) => ({ id: `s${i}`, bankId: "k" }));
        pick(choices, count).forEach((id, i) => (key[`s${i}`] = [id]));
        return { ...base, ...scoring, content: { format, template, banks: [{ id: "k", label: "", choices }], slots } };
      }
      case "grouped": {
        const groups = many(upTo(1, 4), (i) => ({ id: `g${i}`, label: text(), choices: list(`g${i}-`, upTo(2, 5)) }));
        for (const g of groups) key[g.id] = pick(g.choices, upTo(1, g.choices.length));
        return { ...base, rule: "plus_minus", content: { format, groups } };
      }
      case "bowtie": {
        const [conditions, actions, parameters] = ["n", "a", "p"].map((p) => list(p, upTo(2, 5)));
        key.condition = pick(conditions);
        key.actions = pick(actions, 2);
        key.parameters = pick(parameters, 2);
        return { ...base, content: { format, conditions, actions, parameters } };
      }
      case "numeric": {
        const value = upTo(1, 900);
        key.value = [String(value)];
        if (rationale) {
          key.min = [String(value - 1)];
          key.max = [`${value}.5`];
        }
        return { ...base, content: { format, unit: "mL/hr", roundTo: "whole" } };
      }
    }
  });
