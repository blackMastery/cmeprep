import {
  coerceCellValue,
  normalizeKey,
  normalizeStem,
  PLACEHOLDER_SUBJECT_ID,
  taxonomyResolver,
  type CreationPlan,
  type ReportLine,
  type TaxonomySnapshot,
} from "@/lib/admin/import-core";
import {
  checkAuthoredItem,
  parseHighlightMarkup,
  type AuthoredItem,
} from "@/lib/ngn-authoring-core";
import {
  NGN_FORMAT_LABEL,
  picksIn,
  slotLabel,
  slotSpecs,
  type NgnChoice,
  type NgnContent,
  type ScoringRule,
  type SlotMap,
  parseNumericAnswer,
  ROUND_TO,
  type RoundTo,
} from "@/lib/ngn-core";
import { CASE_SIZE } from "@/lib/nclex-core";
import { gradeNgn } from "@/lib/scoring";
import { questionSchema } from "@/lib/validation";

/**
 * Pure core of the case-study importer: case studies and standalone
 * interactive questions, one row per item. lib/admin/ngn-import.ts reduces
 * the workbook to cells and does the writing.
 *
 * An answer that does not match a choice EXACTLY (ignoring case and extra
 * spaces) is an error naming the closest choice. It is never guessed: a wrong
 * guess here is a wrong answer key.
 */

/** Far above any real file; bounds the commit's work. */
export const NGN_ROW_CAP = 300;

export const CASE_SHEET = "Case studies";
export const STANDALONE_SHEET = "Standalone items";

export const NGN_COLUMNS = [
  { key: "caseId", header: "Case ID", width: 12, required: true, note: "Required. The same on all six rows of a case, and different for every case in the exam. For standalone items it only labels messages." },
  { key: "title", header: "Case title", width: 28, required: true, note: "Required for case studies. Students see it only when reviewing." },
  { key: "specialty", header: "Specialty", width: 20, required: true, note: "Required. The specialty in this exam." },
  { key: "subject", header: "Subject", width: 24, required: true, note: 'Required. The subject in that specialty. A "Client Needs (2026)" column works in its place.' },
  { key: "item", header: "Item #", width: 8, required: true, note: "Required for case studies: 1 to 6, each once per case." },
  { key: "step", header: "NCJMM step", width: 18, required: false, note: "Optional. Shown when you check the file, not stored." },
  { key: "itemType", header: "Item type", width: 26, required: true, note: "Required. See the Guide sheet for the types and how to write each one." },
  { key: "exhibit", header: "Exhibit", width: 60, required: true, note: "The patient chart. In a case, repeat the earlier text exactly and add new text after it. Write tables as lines with | between cells." },
  { key: "stem", header: "Stem", width: 50, required: true, note: "Required. The question. For drop-down items include the sentence with [1], [2]; for drag-and-drop use ____ for each blank." },
  { key: "choices", header: "Answer choices", width: 50, required: true, note: "Required. See the Guide sheet." },
  { key: "correct", header: "Correct answer(s)", width: 40, required: true, note: "Required. Copy the choices word for word. For a calculation, the number alone." },
  { key: "scoring", header: "Scoring", width: 30, required: false, note: "Optional. Shown beside the rule the app applies, so you can compare them." },
  { key: "rationale", header: "Rationale", width: 60, required: true, note: "Required. The explanation students see afterwards." },
] as const;

type ColumnKey = (typeof NGN_COLUMNS)[number]["key"];

/** How to write each type: the template's Guide sheet, tested by parsing it. */
export const TYPE_GUIDE: readonly { itemType: string; exhibit: string; stem: string; choices: string; correct: string }[] = [
  { itemType: "Highlight", exhibit: "The client is restless. Skin is warm and dry.", stem: "Highlight the findings that need follow-up.", choices: "Findings available to highlight: restless | warm and dry", correct: "restless" },
  { itemType: "Matrix multiple choice", exhibit: "", stem: "For each order, say whether to expect it.", choices: "Rows: Blood cultures | Fluid restriction\nColumns: Expected | Not expected", correct: "Blood cultures – Expected; Fluid restriction – Not expected" },
  { itemType: "Trend", exhibit: "Time | BP | HR\n1200 | 128/78 | 84\n1600 | 104/64 | 112", stem: "For each finding, say what the trend shows.", choices: "Rows: Blood pressure | Heart rate\nColumns: Improving | Worsening", correct: "All rows – Worsening" },
  { itemType: "Drop-down cloze", exhibit: "", stem: "Complete the sentence.\nThe client has [1] and is at risk for [2].", choices: "[1]: sepsis | stroke\n[2]: shock | hypoglycemia", correct: "[1] sepsis; [2] shock" },
  { itemType: "Drop-down rationale", exhibit: "", stem: "Complete the sentence.\nGive [1] because of [2].", choices: "[1]: naloxone | furosemide\n[2]: respiratory rate of 6 | potassium of 4.0", correct: "[1] naloxone; [2] respiratory rate of 6" },
  { itemType: "Drag-and-drop (cloze)", exhibit: "", stem: "Drag a choice into each blank.\nExpect ____ to prevent seizures and ____ to lower blood pressure.", choices: "Word choices: magnesium sulfate | labetalol | oxytocin", correct: "magnesium sulfate; labetalol" },
  { itemType: "Drag-and-drop (rationale)", exhibit: "", stem: "Drag a choice into each blank.\nThe nurse should ____ because ____.", choices: "Actions: apply oxygen | lower the bed\nRationales: the saturation is 86% | the heart rate is 88", correct: "apply oxygen; the saturation is 86%" },
  { itemType: "Extended multiple response", exhibit: "", stem: "Which actions should the nurse take? Select all that apply.", choices: "A. Stop the infusion\nB. Notify the provider\nC. Increase the rate", correct: "A,B" },
  { itemType: "Multiple response grouping", exhibit: "", stem: "For each body system, select the expected findings.", choices: "Respiratory: Crackles | Clear sounds\nCardiac: S3 gallop | Regular rhythm", correct: "Respiratory: Crackles. Cardiac: S3 gallop" },
  { itemType: "Bowtie", exhibit: "", stem: "Complete the diagram for this client.", choices: "Conditions: Opioid toxicity | Stroke\nActions: Give naloxone | Stop the infusion | Lie flat\nParameters: Respiratory rate | Sedation level | Blood glucose", correct: "Condition: Opioid toxicity. Actions: Give naloxone; Stop the infusion. Parameters: Respiratory rate; Sedation level" },
  { itemType: "Calculation", exhibit: "", stem: "Give 1 L of 0.9% sodium chloride over 8 hours. How many mL per hour should the pump be set to?", choices: "Unit: mL/hr\nRound to: whole number", correct: "125" },
  { itemType: "Calculation (accepted range)", exhibit: "", stem: "The client weighs 55 lb. What is the weight in kilograms?", choices: "Unit: kg\nRound to: tenth", correct: "25 (24.9 to 25)" },
];

// ── Shapes ──────────────────────────────────────────────────

export type NgnSheet = {
  name: string;
  header: unknown[];
  rows: { rowNumber: number; cells: unknown[] }[];
};

export type ImportItem = {
  rowNumber: number;
  examName: string;
  specialtyName: string;
  subjectName: string;
  /** PLACEHOLDER_SUBJECT_ID when commit will create the subject. */
  subjectId: string;
  stem: string;
  explanation: string;
} & (
  | { type: "ngn"; ngn: AuthoredItem }
  | { type: "mcq_multi"; options: { label: string; isCorrect: boolean }[] }
);

export type ImportPanel = {
  visibleFrom: number;
  position: number;
  title: string;
  bodyMd: string;
};

export type ImportCase = {
  ref: string;
  title: string;
  panels: ImportPanel[];
  /** Items 1 to 6, in order. */
  items: ImportItem[];
};

export type NgnAnalysis = {
  /** Problems with the file as a whole. */
  fileErrors: string[];
  lines: ReportLine[];
  /** Both empty when any row has an error: the file imports whole or not at
   * all. Standalone items have no id to recognise them by, so importing the
   * good ones first would duplicate them when the corrected file came in. */
  cases: ImportCase[];
  standalone: ImportItem[];
  creationPlan: CreationPlan;
  counts: { dataRows: number; valid: number; errorRows: number; warnings: number };
};

// ── Recognising the file ────────────────────────────────────

const headerKeys = (header: unknown[]) =>
  header.map((cell) => {
    const c = coerceCellValue(cell);
    return "text" in c ? normalizeKey(c.text) : "";
  });

export function looksLikeNgnSheet(header: unknown[]): boolean {
  const keys = headerKeys(header);
  return keys.includes("item type") && keys.includes("answer choices");
}

export function looksLikeStandardSheet(header: unknown[]): boolean {
  const keys = headerKeys(header);
  return keys.includes("option a") && keys.includes("correct");
}

export const WRONG_KIND = {
  standard:
    "This looks like a case-study file. Choose Case studies and interactive questions.",
  ngn: "This looks like a standard question file. Choose Standard questions.",
} as const;

// ── Text helpers ────────────────────────────────────────────

/** Item problems are thrown so each parser can stay a straight line. */
class ItemError extends Error {}
const fail = (message: string): never => {
  throw new ItemError(message);
};

const quoted = (list: readonly NgnChoice[]) =>
  list.map((c) => `"${c.label}"`).join(", ");

/** The most similar choice by shared words, or null when none is shared. */
function closest(text: string, choices: readonly NgnChoice[]): string | null {
  const words = (s: string) => new Set(normalizeKey(s).match(/[\p{L}\p{N}]+/gu) ?? []);
  const wanted = words(text);
  let best: { label: string; score: number } | null = null;
  for (const { label } of choices) {
    const have = words(label);
    const shared = [...wanted].filter((w) => have.has(w)).length;
    const score = (2 * shared) / (wanted.size + have.size || 1);
    if (shared > 0 && (!best || score > best.score)) best = { label, score };
  }
  return best?.label ?? null;
}

function findChoice(text: string, choices: readonly NgnChoice[]): NgnChoice | null {
  const exact = (t: string) => choices.find((c) => normalizeKey(c.label) === normalizeKey(t));
  // The full stop that ends the list is not part of the choice.
  return exact(text) ?? exact(text.replace(/\.\s*$/, "")) ?? null;
}

function noMatchMessage(text: string, choices: readonly NgnChoice[], what = "choices"): string {
  const near = closest(text, choices);
  return (
    `Correct answer "${text}" doesn't match any of the ${what}. ` +
    (near ? `Closest: "${near}".` : `The ${what} are ${quoted(choices)}.`)
  );
}

const noMatch = (text: string, choices: readonly NgnChoice[], what?: string): never =>
  fail(noMatchMessage(text, choices, what));

/** "a; b" → choices. A choice may itself contain a semicolon. */
function matchList(text: string, choices: readonly NgnChoice[], what?: string): NgnChoice[] {
  const parts = text.split(";").map((p) => p.trim());
  const found: NgnChoice[] = [];
  const problems: string[] = [];
  for (let i = 0; i < parts.length; ) {
    if (parts[i] === "") {
      i += 1;
      continue;
    }
    let match: NgnChoice | null = null;
    let end = parts.length;
    for (; end > i && !match; end--) {
      match = findChoice(parts.slice(i, end).join("; "), choices);
    }
    if (!match) {
      problems.push(noMatchMessage(parts[i], choices, what));
      i += 1;
      continue;
    }
    if (found.includes(match)) fail(`Correct answer "${match.label}" is listed twice.`);
    found.push(match);
    i = end + 1;
  }
  return problems.length > 0 ? fail(problems.join(" ")) : found;
}

const splitChoices = (text: string) =>
  text.split("|").map((c) => c.trim()).filter((c) => c !== "");

/** Give choices ids, refusing repeats: the key could mean either one. */
function withIds(prefix: string, labels: readonly string[]): NgnChoice[] {
  const seen = new Set<string>();
  return labels.map((label, i) => {
    if (seen.has(normalizeKey(label))) fail(`Answer choice "${label}" is listed twice.`);
    seen.add(normalizeKey(label));
    return { id: `${prefix}${i + 1}`, label };
  });
}

/** "Label: a | b" lines. */
function labelledLines(text: string): { label: string; choices: string[] }[] {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l !== "")
    .map((line) => {
      const colon = line.indexOf(":");
      if (colon <= 0) {
        fail(`Answer choices line "${line}" needs a label, like "Rows: first | second".`);
      }
      return {
        label: line.slice(0, colon).trim(),
        choices: splitChoices(line.slice(colon + 1)),
      };
    });
}

function lineNamed(lines: ReturnType<typeof labelledLines>, name: string): string[] {
  const singular = name.replace(/s$/, "");
  const found = lines.find((l) => {
    const label = normalizeKey(l.label);
    return label === name || label === singular;
  });
  return found?.choices ?? fail(`Answer choices need a "${name[0].toUpperCase()}${name.slice(1)}:" line.`);
}

/** Cut "Group: a; b. Group 2: c" at the labels, which are already known. */
function sectionsByLabel(text: string, labels: readonly string[]): string[] {
  const starts = labels.map((label) => {
    const words = label.trim().split(/\s+/).map(escapeRegExp).join("\\s+");
    const at = new RegExp(`(?:^|[.;\\n])\\s*(${words}\\s*:)`, "i").exec(text);
    if (!at) return fail(`Correct answers need a "${label}:" part.`);
    const from = at.index + at[0].length;
    return { at: at.index, from };
  });
  return starts.map(({ from }) => {
    const next = Math.min(
      text.length,
      ...starts.filter((s) => s.at >= from).map((s) => s.at)
    );
    return text.slice(from, next).trim();
  });
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The instruction above the sentence is the stem; the rest is the template. */
function splitSentence(stem: string, blank: RegExp): { stem: string; template: string } {
  const lines = stem.split("\n");
  const at = lines.findIndex((l) => blank.test(l));
  const before = lines.slice(0, at).join(" ").trim();
  return {
    stem: before || "Complete the sentence by choosing the best option for each blank.",
    template: lines.slice(at).join("\n").trim(),
  };
}

// ── Item types ──────────────────────────────────────────────

type Parsed = { stem: string } & (
  | { type: "ngn"; ngn: AuthoredItem }
  | { type: "mcq_multi"; options: { label: string; isCorrect: boolean }[] }
);

type Fields = Record<ColumnKey, string>;

function ngnItem(
  stem: string,
  content: NgnContent,
  key: SlotMap,
  rule: ScoringRule,
  causeSlot: string | null = null
): Parsed {
  // A calculation's key has its own shape; checkAuthoredItem covers it.
  const missing = content.format !== "numeric" && slotSpecs(content).find((s) => picksIn(key, s.id).length < s.min);
  if (missing) {
    fail(`Correct answers don't cover "${slotLabel(content, missing.id)}".`);
  }
  const checked = checkAuthoredItem({ content, key, rule, causeSlot });
  return checked.ok ? { type: "ngn", stem, ngn: checked.item } : fail(`${checked.error}.`);
}

function parseHighlight(f: Fields): Parsed {
  const lines = labelledLines(f.choices);
  const phrases = withIds("p", lines.flatMap((l) => l.choices));
  const correct = matchList(f.correct, phrases);

  // The chart is marked up as [[phrase]] and [[*correct phrase]] below, and
  // again in the editor, so text that looks like a mark would change the key.
  if (/\[\[|\]\]/.test(f.exhibit)) {
    fail("The chart can't contain [[ or ]], which mark the phrases to highlight.");
  }
  const problems: string[] = [];
  const spans = phrases.flatMap((phrase) => {
    if (phrase.label.startsWith("*")) {
      problems.push(
        `"${phrase.label}" starts with *, which marks a correct answer. Leave the * out of the phrase.`
      );
      return [];
    }
    const words = phrase.label.split(/\s+/).map(escapeRegExp).join("\\s+");
    // Not inside a longer word or number: "HR 9" is not in "HR 92".
    const hits = [
      ...f.exhibit.matchAll(
        new RegExp(`(?<![\\p{L}\\p{N}])${words}(?![\\p{L}\\p{N}])`, "giu")
      ),
    ];
    if (hits.length !== 1) {
      problems.push(
        hits.length === 0
          ? `"${phrase.label}" is not in the chart.`
          : `"${phrase.label}" appears ${hits.length} times in the chart; it must appear once.`
      );
      return [];
    }
    const start = hits[0].index;
    return [{ start, end: start + hits[0][0].length, correct: correct.includes(phrase) }];
  });
  if (problems.length > 0) fail(problems.join(" "));

  spans.sort((a, b) => a.start - b.start);
  let marked = "";
  let at = 0;
  for (const span of spans) {
    if (span.start < at) fail("Two of the phrases to highlight overlap in the chart.");
    marked +=
      f.exhibit.slice(at, span.start) +
      `[[${span.correct ? "*" : ""}${f.exhibit.slice(span.start, span.end)}]]`;
    at = span.end;
  }
  const parsed = parseHighlightMarkup(marked + f.exhibit.slice(at));
  if (!parsed.ok) return fail(`${parsed.error}.`);
  return ngnItem(f.stem, { format: "highlight", blocks: parsed.blocks }, parsed.key, "plus_minus");
}

function parseMatrix(f: Fields): Parsed {
  const lines = labelledLines(f.choices);
  const rows = withIds("r", lineNamed(lines, "rows"));
  const columns = withIds("c", lineNamed(lines, "columns"));
  const key: SlotMap = {};

  const all = /^all rows\s*[-–—:]\s*(.+)$/i.exec(f.correct.trim());
  if (all) {
    const column = findChoice(all[1], columns) ?? noMatch(all[1], columns, "columns");
    for (const row of rows) key[row.id] = [column.id];
  } else {
    const problems: string[] = [];
    for (const pair of f.correct.split(";").map((p) => p.trim()).filter(Boolean)) {
      // Row names can hold dashes too, so try every place the pair could split.
      const cuts = [...pair.matchAll(/\s+[-–—]\s+/g)].map((m) => ({
        row: pair.slice(0, m.index).trim(),
        column: pair.slice(m.index + m[0].length).trim(),
      }));
      if (cuts.length === 0) {
        problems.push(`Write "${pair}" as "row – column".`);
        continue;
      }
      const cut =
        cuts.find((c) => findChoice(c.row, rows) && findChoice(c.column, columns)) ??
        cuts.at(-1)!;
      try {
        const row = findChoice(cut.row, rows) ?? noMatch(cut.row, rows, "rows");
        const column =
          findChoice(cut.column, columns) ?? noMatch(cut.column, columns, "columns");
        if (key[row.id]) fail(`Row "${row.label}" is answered twice.`);
        key[row.id] = [column.id];
      } catch (error) {
        if (!(error instanceof ItemError)) throw error;
        problems.push(error.message);
      }
    }
    // Every bad row at once: fixing them one upload at a time is no fun.
    if (problems.length > 0) fail(problems.join(" "));
  }
  return ngnItem(f.stem, { format: "matrix", rows, columns }, key, "zero_one");
}

function parseDropdown(f: Fields, rationale: boolean): Parsed {
  const lines = labelledLines(f.choices);
  const slots = lines.map(({ label, choices }, i) => {
    if (label !== `[${i + 1}]`) {
      fail(`Answer choices line ${i + 1} must start with "[${i + 1}]:".`);
    }
    return { id: `s${i + 1}`, choices: withIds(`s${i + 1}-`, choices) };
  });

  const key: SlotMap = {};
  const marks = [...f.correct.matchAll(/\[(\d{1,2})\]/g)];
  marks.forEach((mark, i) => {
    const slot = slots[Number(mark[1]) - 1];
    if (!slot) return fail(`Correct answers mention [${mark[1]}], which has no choices.`);
    if (key[slot.id]) return fail(`Correct answers list [${mark[1]}] twice.`);
    const text = f.correct
      .slice(mark.index + mark[0].length, marks[i + 1]?.index)
      .replace(/^\s*:?\s*/, "")
      .replace(/[\s;]+$/, "");
    const choice = findChoice(text, slot.choices) ?? noMatch(text, slot.choices);
    key[slot.id] = [choice.id];
  });

  const { stem, template } = splitSentence(f.stem, /\[\d{1,2}\]/);
  return ngnItem(
    stem,
    { format: "dropdown", template, slots },
    key,
    rationale ? "rationale" : "zero_one",
    rationale ? "s1" : null
  );
}

function parseDragdrop(f: Fields, rationale: boolean): Parsed {
  const banks = labelledLines(f.choices).map(({ label, choices }, i) => ({
    id: `k${i + 1}`,
    label,
    choices: withIds(`k${i + 1}-`, choices),
  }));
  const sentence = splitSentence(f.stem, /_{3,}/);
  let blanks = 0;
  const template = sentence.template.replace(/_{3,}/g, () => `[${++blanks}]`);
  if (blanks === 0) fail("The stem needs ____ for each blank.");
  if (banks.length !== 1 && banks.length !== blanks) {
    fail(`There are ${blanks} blanks and ${banks.length} choice lists. Use one list, or one for each blank.`);
  }

  const bankOf = (blank: number) => banks[banks.length === 1 ? 0 : blank];
  const slots = Array.from({ length: blanks }, (_, i) => ({
    id: `s${i + 1}`,
    bankId: bankOf(i).id,
  }));
  const answers =
    banks.length === 1
      ? matchList(f.correct, banks[0].choices)
      : matchList(f.correct, banks.flatMap((b) => b.choices));
  if (answers.length !== blanks) {
    fail(`There are ${blanks} blanks and ${answers.length} correct answers.`);
  }
  const key: SlotMap = {};
  answers.forEach((answer, i) => {
    if (!bankOf(i).choices.includes(answer)) {
      fail(`Correct answer "${answer.label}" is not in the list for blank ${i + 1}.`);
    }
    key[slots[i].id] = [answer.id];
  });

  return ngnItem(
    sentence.stem,
    { format: "dragdrop", template, banks, slots },
    key,
    rationale ? "rationale" : "zero_one",
    rationale ? "s1" : null
  );
}

function parseGrouped(f: Fields): Parsed {
  const groups = labelledLines(f.choices).map(({ label, choices }, i) => ({
    id: `g${i + 1}`,
    label,
    choices: withIds(`g${i + 1}-`, choices),
  }));
  const sections = sectionsByLabel(f.correct, groups.map((g) => g.label));
  const problems: string[] = [];
  const key: SlotMap = {};
  groups.forEach((group, i) => {
    try {
      key[group.id] = matchList(
        sections[i],
        group.choices,
        `choices in "${group.label}"`
      ).map((c) => c.id);
    } catch (error) {
      if (!(error instanceof ItemError)) throw error;
      problems.push(error.message);
    }
  });
  if (problems.length > 0) fail(problems.join(" "));
  return ngnItem(f.stem, { format: "grouped", groups }, key, "plus_minus");
}

function parseBowtie(f: Fields): Parsed {
  const lines = labelledLines(f.choices);
  const conditions = withIds("n", lineNamed(lines, "conditions"));
  const actions = withIds("t", lineNamed(lines, "actions"));
  const parameters = withIds("p", lineNamed(lines, "parameters"));
  // Both spellings are natural: one condition, two actions.
  const label = (plural: string) =>
    new RegExp(`(?:^|[.;\\n])\\s*${plural}\\s*:`, "i").test(f.correct)
      ? plural
      : plural.replace(/s$/, "");
  const [condition, action, parameter] = sectionsByLabel(f.correct, [
    label("Conditions"),
    label("Actions"),
    label("Parameters"),
  ]);
  const problems: string[] = [];
  const pick = (text: string, choices: NgnChoice[], what: string) => {
    try {
      return matchList(text, choices, what).map((c) => c.id);
    } catch (error) {
      if (!(error instanceof ItemError)) throw error;
      problems.push(error.message);
      return [];
    }
  };
  const key: SlotMap = {
    condition: pick(condition, conditions, "conditions"),
    actions: pick(action, actions, "actions"),
    parameters: pick(parameter, parameters, "parameters"),
  };
  if (problems.length > 0) fail(problems.join(" "));
  return ngnItem(f.stem, { format: "bowtie", conditions, actions, parameters }, key, "zero_one");
}

/** "Unit: mL/hr" and "Round to: tenth"; the answer is "12.5" or
 * "12.5 (12 to 13)". */
function parseCalculation(f: Fields): Parsed {
  const lines = labelledLines(f.choices);
  const unit = lineNamed(lines, "unit").join(" | ");
  const rounding = normalizeKey(lineNamed(lines, "round to").join(" "))
    .replace(/^(the )?nearest /, "")
    .replace(/ number$/, "");
  const roundTo = (Object.keys(ROUND_TO) as RoundTo[]).find((r) => r === rounding);
  if (!roundTo) {
    return fail('"Round to:" must be whole number, tenth or hundredth.');
  }
  const answer = /^([^()]+?)\s*(?:\(\s*(\S+)\s+to\s+(\S+?)\s*\))?$/i.exec(f.correct);
  if (!answer) {
    return fail('Write the correct answer as a number, like "12.5", or "12.5 (12 to 13)" for a range.');
  }
  const [, value, min, max] = answer;
  // Before the key's length limit, which would refuse a sentence less clearly.
  if ([value, min, max].some((v) => v !== undefined && parseNumericAnswer(v) === null)) {
    fail(`Correct answer "${f.correct}" must be a plain number, with no commas or units.`);
  }
  return ngnItem(
    f.stem,
    { format: "numeric", unit, roundTo },
    { value: [value], ...(min && max ? { min: [min], max: [max] } : {}) },
    "zero_one"
  );
}

function parseExtended(f: Fields): Parsed {
  const options = f.choices
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l !== "")
    .map((line, i) => {
      const m = /^([A-Z])[.)]\s*(.+)$/i.exec(line);
      const letter = String.fromCharCode(65 + i);
      if (!m || m[1].toUpperCase() !== letter) {
        return fail(`Answer choices line ${i + 1} must start with "${letter}."`);
      }
      return { letter, label: m[2].trim() };
    });
  const letters = f.correct.toUpperCase().split(/[\s,;]+/).filter((l) => l !== "");
  for (const letter of letters) {
    if (!options.some((o) => o.letter === letter)) {
      fail(`Correct answer "${letter}" is not one of the lettered choices.`);
    }
  }
  return {
    type: "mcq_multi",
    stem: f.stem.replace(/\s*\n\s*/g, " "),
    options: options.map((o) => ({ label: o.label, isCorrect: letters.includes(o.letter) })),
  };
}

function parseItem(f: Fields): Parsed {
  const type = normalizeKey(f.itemType).replace(/[‐‑–]/g, "-");
  const rationale = type.includes("rationale");
  if (type.startsWith("highlight")) return parseHighlight(f);
  if (type.startsWith("matrix") || type.startsWith("trend")) return parseMatrix(f);
  if (/^drop-?\s?down/.test(type)) return parseDropdown(f, rationale);
  if (/^drag/.test(type)) return parseDragdrop(f, rationale);
  if (type.startsWith("extended multiple response")) return parseExtended(f);
  if (type.startsWith("multiple response grouping")) return parseGrouped(f);
  if (/^bow-?\s?tie/.test(type)) return parseBowtie(f);
  if (/^(dosage )?calculation/.test(type)) return parseCalculation(f);
  return fail(
    `Item type "${f.itemType}" isn't recognised. Use one of: ${TYPE_GUIDE.map((t) => t.itemType).join(", ")}.`
  );
}

// ── The chart ───────────────────────────────────────────────

/** Trailing spaces and line-ending style never count as a difference. */
const tidy = (text: string) =>
  text
    .replace(/\r\n?/g, "\n")
    .replace(/\u00a0/g, " ")
    .split("\n")
    .map((l) => l.trimEnd())
    .join("\n")
    .trim();

const cellsOf = (line: string) =>
  line.replace(/^\s*\||\|\s*$/g, "").split("|").map((c) => c.trim());

/** Keep the author's characters literal, and each line on its own line. */
const mdLine = (line: string) =>
  line.replace(/([\\*_`~[\]<])/g, "\\$1").replace(/^(\s*)([#>+-])/, "$1\\$2");

/** Chart text as markdown: runs of "a | b" lines become tables. */
export function chartMarkdown(text: string): string {
  const lines = tidy(text).split("\n");
  const out: string[] = [];
  for (let i = 0; i < lines.length; ) {
    const width = lines[i].includes("|") ? cellsOf(lines[i]).length : 0;
    let end = i;
    while (width > 1 && end < lines.length && lines[end].includes("|") && cellsOf(lines[end]).length === width) {
      end += 1;
    }
    if (end - i >= 2) {
      const row = (line: string) => `| ${cellsOf(line).map(mdLine).join(" | ")} |`;
      out.push("", row(lines[i]), `|${" --- |".repeat(width)}`);
      out.push(...lines.slice(i + 1, end).map(row), "");
      i = end;
      continue;
    }
    const line = lines[i];
    const more = i + 1 < lines.length && lines[i + 1] !== "" && line !== "";
    out.push(mdLine(line).replaceAll("|", "\\|") + (more ? "  " : ""));
    i += 1;
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** Split one addition to the chart into a heading and a body. */
function toPanel(text: string, visibleFrom: number): ImportPanel {
  const [first, ...rest] = text.split("\n");
  const body = rest.join("\n").trim();
  const isHeading =
    body !== "" && first.length <= 80 && !first.includes("|") && !/[.:;]$/.test(first) && !/^\d{3,4}:/.test(first);
  const time = /^(\d{3,4}):/.exec(text)?.[1];
  return {
    visibleFrom,
    position: 0,
    title: isHeading
      ? first.trim()
      : time
        ? `Update at ${time}`
        : visibleFrom === 1
          ? "Patient chart"
          : "Chart update",
    bodyMd: chartMarkdown(isHeading ? body : text),
  };
}

/**
 * Each item repeats the chart so far and adds to it, so a new panel is
 * whatever follows the previous item's text. Text that changed instead is an
 * error: showing the student a chart that silently lost a note is worse.
 */
export function splitChart(
  exhibits: readonly string[]
): { ok: true; panels: ImportPanel[] } | { ok: false; item: number; error: string } {
  const panels: ImportPanel[] = [];
  let soFar = "";
  for (const [i, raw] of exhibits.entries()) {
    const text = tidy(raw);
    if (i === 0 && text === "") {
      return { ok: false, item: 1, error: "Exhibit is required: it is the patient chart." };
    }
    if (text === soFar) continue;
    const added = text.startsWith(soFar) ? text.slice(soFar.length) : null;
    if (added === null || (soFar !== "" && !added.startsWith("\n"))) {
      return {
        ok: false,
        item: i + 1,
        error: `Exhibit must repeat item ${i}'s chart exactly and add to the end. It differs from "${firstDifference(soFar, text)}".`,
      };
    }
    panels.push(toPanel(added.trim(), i + 1));
    soFar = text;
  }
  return { ok: true, panels };
}

/** The first line of the earlier chart that the later one doesn't repeat. */
function firstDifference(before: string, after: string): string {
  const later = after.split("\n");
  const line =
    before.split("\n").find((l, i) => l !== later[i]) ?? before.split("\n").at(-1)!;
  return line.length > 80 ? `${line.slice(0, 79)}…` : line;
}

// ── The file ────────────────────────────────────────────────

function mapHeader(sheet: NgnSheet): {
  columns: Map<ColumnKey, number>;
  errors: string[];
} {
  const columns = new Map<ColumnKey, number>();
  const errors: string[] = [];
  const known = new Map<string, ColumnKey>(
    NGN_COLUMNS.map((c) => [normalizeKey(c.header), c.key])
  );
  headerKeys(sheet.header).forEach((header, index) => {
    const key = header.startsWith("client needs") ? "subject" : known.get(header);
    if (!key) return;
    if (columns.has(key)) {
      errors.push(
        key === "subject"
          ? `The "${sheet.name}" sheet has more than one subject column. Keep either Subject or Client Needs.`
          : `The "${sheet.name}" sheet has two "${header}" columns.`
      );
      return;
    }
    columns.set(key, index);
  });
  for (const c of NGN_COLUMNS) {
    if (c.required && !columns.has(c.key)) {
      errors.push(`The "${sheet.name}" sheet is missing the column "${c.header}".`);
    }
  }
  return { columns, errors };
}

type Row = { rowNumber: number; name: string; fields: Fields; errors: string[] };

function readRows(sheet: NgnSheet, columns: Map<ColumnKey, number>, isCase: boolean): Row[] {
  return sheet.rows.flatMap(({ rowNumber, cells }): Row[] => {
    const errors: string[] = [];
    const fields = {} as Fields;
    for (const { key, header } of NGN_COLUMNS) {
      const index = columns.get(key);
      const cell = index === undefined ? { text: "" } : coerceCellValue(cells[index]);
      fields[key] = "text" in cell ? tidy(cell.text) : "";
      if ("cellError" in cell) errors.push(`${header} ${cell.cellError}`);
    }
    if (errors.length === 0 && Object.values(fields).every((v) => v === "")) return [];
    const ref = fields.caseId || `Row ${rowNumber}`;
    return [
      { rowNumber, fields, errors, name: isCase ? `${ref} item ${fields.item || "?"}` : ref },
    ];
  });
}

const POINTS_IN_SCORING = /\((\d+) points?(?: only[^)]*)?\)/i;

/** What the app will do with the item, beside what the sheet asked for. */
function describeItem(row: Row, parsed: Parsed): { text: string; differs: boolean } {
  const { step, scoring } = row.fields;
  let points: number | null = null;
  let what = "Select all that apply";
  let rule = "scored by the exam's own rule for these questions";
  if (parsed.type === "ngn") {
    const { content, rule: scoringRule } = parsed.ngn;
    points = gradeNgn(parsed.ngn, parsed.ngn.key).points.possible;
    what = NGN_FORMAT_LABEL[content.format];
    rule =
      `${points} point${points === 1 ? "" : "s"}, ` +
      {
        zero_one: "1 for each correct answer",
        plus_minus: "+1 for each correct choice and −1 for each wrong one",
        rationale: "each effect counts only when the cause is right too",
      }[scoringRule];
  }
  const stated = POINTS_IN_SCORING.exec(scoring)?.[1];
  return {
    text:
      `${what}${step ? ` (${step})` : ""}: ${rule}.` +
      (scoring ? ` The sheet says: ${scoring}` : ""),
    differs: points !== null && stated !== undefined && Number(stated) !== points,
  };
}

export function parseNgnWorkbook(
  sheets: readonly NgnSheet[],
  taxonomy: TaxonomySnapshot,
  opts: {
    autoCreateTaxonomy: boolean;
    exam: { id: string; name: string };
    /** Refs of the exam's live cases. */
    existingRefs: readonly string[];
  }
): NgnAnalysis {
  const analysis: NgnAnalysis = {
    fileErrors: [],
    lines: [],
    cases: [],
    standalone: [],
    creationPlan: { exams: [], specialties: [], subjects: [] },
    counts: { dataRows: 0, valid: 0, errorRows: 0, warnings: 0 },
  };
  const { lines, counts } = analysis;

  const named = (name: string) => sheets.find((s) => normalizeKey(s.name) === normalizeKey(name));
  const caseSheet = named(CASE_SHEET);
  const standaloneSheet = named(STANDALONE_SHEET);
  if (!caseSheet && !standaloneSheet) {
    analysis.fileErrors.push(
      sheets.some((s) => looksLikeStandardSheet(s.header))
        ? WRONG_KIND.ngn
        : `The file needs a sheet called "${CASE_SHEET}" or "${STANDALONE_SHEET}".`
    );
    return analysis;
  }

  const read = (sheet: NgnSheet | undefined, isCase: boolean): Row[] => {
    if (!sheet) return [];
    const { columns, errors } = mapHeader(sheet);
    analysis.fileErrors.push(...errors);
    return errors.length > 0 ? [] : readRows(sheet, columns, isCase);
  };
  const caseRows = read(caseSheet, true);
  const standaloneRows = read(standaloneSheet, false);
  counts.dataRows = caseRows.length + standaloneRows.length;
  if (analysis.fileErrors.length === 0 && counts.dataRows === 0) {
    analysis.fileErrors.push("The file has no questions in it.");
  }
  if (counts.dataRows > NGN_ROW_CAP) {
    analysis.fileErrors.push(
      `The file has ${counts.dataRows} rows; the limit is ${NGN_ROW_CAP}. Split it into smaller files.`
    );
  }
  if (analysis.fileErrors.length > 0) return analysis;

  const resolveSubject = taxonomyResolver(
    taxonomy,
    opts.autoCreateTaxonomy,
    analysis.creationPlan,
    lines
  );
  const items = new Map<Row, ImportItem>();
  const seen = new Map<string, string>();

  const readItem = (row: Row, isCase: boolean) => {
    const f = row.fields;
    for (const { key, header } of NGN_COLUMNS) {
      const needed = ["specialty", "subject", "itemType", "stem", "choices", "correct", "rationale"];
      if (needed.includes(key) && f[key] === "") row.errors.push(`${header} is required.`);
    }
    if (row.errors.length > 0) return;

    const subject = resolveSubject(row.rowNumber, opts.exam.name, f.specialty, f.subject);
    row.errors.push(...subject.errors);

    let parsed: Parsed;
    try {
      parsed = parseItem(f);
      // A case shows its chart beside the item; on its own, the item carries it.
      if (!isCase && f.exhibit !== "") {
        if (parsed.type === "mcq_multi") {
          if (f.exhibit.includes("|")) {
            fail("A standalone extended multiple response item can't have a table in its Exhibit.");
          }
          parsed.stem = `${f.exhibit.replace(/\s*\n\s*/g, " ")} ${parsed.stem}`;
        } else if (parsed.ngn.content.format !== "highlight") {
          parsed.ngn.content.exhibitMd = chartMarkdown(f.exhibit);
        }
      }
      const form = questionSchema.safeParse({
        subjectId: PLACEHOLDER_SUBJECT_ID,
        type: parsed.type,
        difficulty: "medium",
        stem: parsed.stem,
        explanation: f.rationale,
        options: parsed.type === "mcq_multi" ? parsed.options : [],
      });
      if (!form.success) fail(`${form.error.issues[0].message}.`);
    } catch (error) {
      if (!(error instanceof ItemError)) throw error;
      row.errors.push(error.message);
      return;
    }

    const { text, differs } = describeItem(row, parsed);
    if (differs) counts.warnings += 1;
    lines.push({
      row: row.rowNumber,
      severity: differs ? "warning" : "info",
      message: `${row.name}: ${differs ? "check the scoring. " : ""}${text}`,
    });

    // The rationale is compared too: every bow-tie has the same stem.
    const print = `${normalizeStem(parsed.stem)}\n${normalizeStem(f.rationale)}`;
    const twin = seen.get(print);
    if (twin) {
      counts.warnings += 1;
      lines.push({
        row: row.rowNumber,
        severity: "warning",
        message: `${row.name}: same question as ${twin}.`,
      });
    } else seen.set(print, row.name);

    items.set(row, {
      ...parsed,
      rowNumber: row.rowNumber,
      examName: opts.exam.name,
      specialtyName: f.specialty,
      subjectName: f.subject,
      subjectId: subject.subjectId ?? PLACEHOLDER_SUBJECT_ID,
      explanation: f.rationale,
    });
  };

  // ── Cases ─────────────────────────────────────────────────
  const byCase = new Map<string, Row[]>();
  for (const row of caseRows) {
    readItem(row, true);
    const ref = normalizeKey(row.fields.caseId);
    if (ref === "") row.errors.push("Case ID is required.");
    else byCase.set(ref, [...(byCase.get(ref) ?? []), row]);
  }
  const taken = new Set(opts.existingRefs.map(normalizeKey));
  for (const [ref, rows] of byCase) {
    const first = rows[0];
    const { caseId, title } = first.fields;
    if (taken.has(ref)) {
      first.errors.push(`Case ID "${caseId}" is already in this exam. Edit that case, or use a new Case ID.`);
    }
    if (title === "") first.errors.push("Case title is required.");
    if (rows.some((r) => normalizeKey(r.fields.title) !== normalizeKey(title))) {
      first.errors.push(`The rows of ${caseId} have different case titles.`);
    }

    const ordered = Array.from({ length: CASE_SIZE }, (_, i) =>
      rows.filter((r) => r.fields.item === String(i + 1))
    );
    if (rows.length !== CASE_SIZE || ordered.some((r) => r.length !== 1)) {
      first.errors.push(
        `${caseId} must have exactly ${CASE_SIZE} rows, with Item # 1 to ${CASE_SIZE} once each.`
      );
      continue;
    }
    const inOrder = ordered.flat();
    const chart = splitChart(inOrder.map((r) => r.fields.exhibit));
    if (!chart.ok) {
      inOrder[chart.item - 1].errors.push(chart.error);
      continue;
    }
    analysis.cases.push({
      ref: caseId,
      title,
      panels: chart.panels,
      items: inOrder.flatMap((r) => items.get(r) ?? []),
    });
  }

  // ── Standalone ────────────────────────────────────────────
  for (const row of standaloneRows) {
    readItem(row, false);
    const item = items.get(row);
    if (item) analysis.standalone.push(item);
  }

  for (const row of [...caseRows, ...standaloneRows]) {
    if (row.errors.length === 0) counts.valid += 1;
    else counts.errorRows += 1;
    lines.push(
      ...row.errors.map((e): ReportLine => ({
        row: row.rowNumber,
        severity: "error",
        message: `${row.name}: ${e}`,
      }))
    );
  }
  if (counts.errorRows > 0) {
    analysis.cases = [];
    analysis.standalone = [];
  }
  // What must be fixed first, then what to check, then the rest.
  const rank = { error: 0, warning: 1, info: 2 };
  lines.sort((a, b) => rank[a.severity] - rank[b.severity]);
  return analysis;
}
