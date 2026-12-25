import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { parseMatrix, type TaxonomySnapshot } from "@/lib/admin/import-core";
import {
  CASE_SHEET,
  parseNgnWorkbook,
  STANDALONE_SHEET,
  WRONG_KIND,
  type ImportItem,
  type NgnAnalysis,
  type NgnSheet,
} from "@/lib/admin/ngn-import-core";
import { authoredKeyChanged, parseHighlightMarkup, type AuthoredItem } from "@/lib/ngn-authoring-core";
import type { NgnContent } from "@/lib/ngn-core";

// The workbook reader is `server-only`, which throws outside a React Server
// Component. Nothing here reaches a database: only the .xlsx opening is used.
vi.mock("server-only", () => ({}));

// Acceptance tests for nclex-spec.md §8 (M5) and the Calculation rows of §9.
// Rows are written from the spec's own column list and item type table, not
// from the template's Guide sheet, so the two can disagree.

const EXAM = { id: "11111111-1111-4111-8111-111111111111", name: "Test exam" };
const TAXONOMY: TaxonomySnapshot = {
  exams: [{ ...EXAM, specialties: [] }],
  defaultExamName: null,
  defaultSpecialtyName: null,
};

/** §8 L576-577, in the spec's order. */
const HEADER = [
  "Case ID", "Case title", "Specialty", "Client Needs (2026)", "Item #", "NCJMM step", "Item type",
  "Exhibit", "Stem", "Answer choices", "Correct answer(s)", "Scoring", "Rationale",
];

type Row = Partial<Record<(typeof HEADER)[number], unknown>>;

const BASE: Row = {
  "Case ID": "SA-01",
  "Case title": "Standalone item",
  Specialty: "Medical-Surgical",
  "Client Needs (2026)": "Physiological Adaptation",
  "Item #": 1,
  "NCJMM step": "Analyze cues",
  "Item type": "Matrix multiple choice",
  Exhibit: "The client is restless. Skin is warm and dry.",
  Stem: "For each finding, choose the best column.",
  "Answer choices": "Rows: Heart rate | Urine output\nColumns: Improving | Worsening",
  "Correct answer(s)": "Heart rate – Improving; Urine output – Worsening",
  Scoring: "0/1 per row (2 points)",
  Rationale: "Because the findings say so.",
};

const sheet = (name: string, rows: Row[], header: string[] = HEADER): NgnSheet => ({
  name,
  header,
  rows: rows.map((row, i) => ({ rowNumber: i + 2, cells: header.map((h) => row[h] ?? null) })),
});

const parse = (sheets: NgnSheet[], existingRefs: string[] = []) =>
  parseNgnWorkbook(sheets, TAXONOMY, { autoCreateTaxonomy: true, exam: EXAM, existingRefs });

const parseOne = (over: Row, header?: string[]) => parse([sheet(STANDALONE_SHEET, [{ ...BASE, ...over }], header)]);

const errors = (a: NgnAnalysis) => [...a.fileErrors, ...a.lines.filter((l) => l.severity === "error").map((l) => l.message)];

/** The one item of a file expected to be clean. */
function item(over: Row): ImportItem {
  const analysis = parseOne(over);
  expect(errors(analysis)).toEqual([]);
  expect(analysis.standalone).toHaveLength(1);
  return analysis.standalone[0];
}

function ngn(over: Row): AuthoredItem {
  const parsed = item(over);
  if (parsed.type !== "ngn") throw new Error("Expected an NGN item");
  return parsed.ngn;
}

/** Choice id → its text, whatever the format; ids themselves aren't specified. */
function labels(content: NgnContent): Map<string, string> {
  const all = (() => {
    switch (content.format) {
      case "highlight":
        return content.blocks.flatMap((b) => b.segments.flatMap((s) => (s.id ? [{ id: s.id, label: s.text }] : [])));
      case "matrix": return [...content.rows, ...content.columns];
      case "dropdown": return content.slots.flatMap((s) => s.choices);
      case "dragdrop": return content.banks.flatMap((b) => b.choices);
      case "grouped": return content.groups.flatMap((g) => g.choices);
      case "bowtie": return [...content.conditions, ...content.actions, ...content.parameters];
      case "numeric": return [];
    }
  })();
  return new Map(all.map((c) => [c.id, c.label]));
}

/** The keyed answers as text, slot by slot in the item's own order. */
const keyed = ({ content, key }: AuthoredItem, slots: string[]) =>
  slots.map((slot) => key[slot].map((id) => labels(content).get(id)));

describe("item types (§8 L584-594)", () => {
  it("AC-M5-17a (L586) Highlight → highlight, +/−", () => {
    const it_ = ngn({
      "Item type": "Highlight (text)",
      "Answer choices": "Findings available to highlight: restless | warm and dry",
      "Correct answer(s)": "restless",
    });
    expect([it_.content.format, it_.rule]).toEqual(["highlight", "plus_minus"]);
    expect([...labels(it_.content).values()]).toEqual(["restless", "warm and dry"]);
    expect(keyed(it_, ["text"])).toEqual([["restless"]]);
  });

  it.each(["Matrix multiple choice", "Trend item (matrix multiple choice)"])("AC-M5-17b (L587) %s → matrix, 0/1", (type) => {
    const it_ = ngn({ "Item type": type });
    if (it_.content.format !== "matrix") throw new Error(it_.content.format);
    expect(it_.rule).toBe("zero_one");
    expect(it_.content.rows.map((r) => r.label)).toEqual(["Heart rate", "Urine output"]);
    expect(it_.content.columns.map((c) => c.label)).toEqual(["Improving", "Worsening"]);
    expect(keyed(it_, it_.content.rows.map((r) => r.id))).toEqual([["Improving"], ["Worsening"]]);
  });

  it("AC-M5-17b (L587) “All rows – x” keys every row", () => {
    const it_ = ngn({ "Correct answer(s)": "All rows – Worsening" });
    if (it_.content.format !== "matrix") throw new Error(it_.content.format);
    expect(keyed(it_, it_.content.rows.map((r) => r.id))).toEqual([["Worsening"], ["Worsening"]]);
  });

  const DROPDOWN = {
    Stem: "Complete the sentence.\nThe client has [1] because of [2].",
    "Answer choices": "[1]: sepsis | stroke\n[2]: infection | a clot",
    "Correct answer(s)": "[1] sepsis; [2] infection",
  };

  it.each([
    ["Drop-down cloze", "zero_one"],
    ["Drop-down rationale (cloze)", "rationale"],
  ])("AC-M5-17c (L588-589) %s → dropdown, %s", (type, rule) => {
    const it_ = ngn({ ...DROPDOWN, "Item type": type });
    if (it_.content.format !== "dropdown") throw new Error(it_.content.format);
    expect(it_.rule).toBe(rule);
    // For a rationale the cause is blank [1].
    expect(it_.causeSlot).toBe(rule === "rationale" ? it_.content.slots[0].id : null);
    expect(it_.content.slots.map((s) => s.choices.map((c) => c.label))).toEqual([["sepsis", "stroke"], ["infection", "a clot"]]);
    expect(keyed(it_, it_.content.slots.map((s) => s.id))).toEqual([["sepsis"], ["infection"]]);
  });

  it("AC-M5-17d (L590) Drag-and-drop (cloze) → dragdrop, 0/1, answers in blank order", () => {
    const it_ = ngn({
      "Item type": "Drag-and-drop (cloze)",
      Stem: "Give ____ to prevent seizures and ____ to lower blood pressure.",
      "Answer choices": "Word choices: labetalol | magnesium sulfate | oxytocin",
      "Correct answer(s)": "magnesium sulfate; labetalol",
    });
    if (it_.content.format !== "dragdrop") throw new Error(it_.content.format);
    expect([it_.rule, it_.causeSlot, it_.content.banks.length]).toEqual(["zero_one", null, 1]);
    expect(keyed(it_, it_.content.slots.map((s) => s.id))).toEqual([["magnesium sulfate"], ["labetalol"]]);
  });

  it("AC-M5-17e (L591) Drag-and-drop (rationale) → dragdrop, cause = blank 1", () => {
    const it_ = ngn({
      "Item type": "Drag-and-drop (rationale)",
      Stem: "The nurse should ____ because ____.",
      "Answer choices": "Actions: apply oxygen | lower the bed\nRationales: the saturation is 86% | the heart rate is 88",
      "Correct answer(s)": "apply oxygen; the saturation is 86%",
    });
    if (it_.content.format !== "dragdrop") throw new Error(it_.content.format);
    expect(it_.rule).toBe("rationale");
    expect(it_.causeSlot).toBe(it_.content.slots[0].id);
    expect(keyed(it_, it_.content.slots.map((s) => s.id))).toEqual([["apply oxygen"], ["the saturation is 86%"]]);
  });

  it("AC-M5-17f (L592) Extended multiple response → mcq_multi", () => {
    const parsed = item({
      "Item type": "Extended multiple response (select all that apply)",
      "Answer choices": "A. Stop the infusion\nB. Notify the provider\nC. Increase the rate\nD. Check reflexes",
      "Correct answer(s)": "A,B,D",
    });
    if (parsed.type !== "mcq_multi") throw new Error(parsed.type);
    expect(parsed.options).toEqual([
      { label: "Stop the infusion", isCorrect: true },
      { label: "Notify the provider", isCorrect: true },
      { label: "Increase the rate", isCorrect: false },
      { label: "Check reflexes", isCorrect: true },
    ]);
  });

  it("AC-M5-17g (L593) Multiple response grouping → grouped, +/−", () => {
    const it_ = ngn({
      "Item type": "Multiple response grouping",
      "Answer choices": "Fluids: Give a bolus | Restrict fluids | Weigh daily\nSafety: Raise the rails | Dim the lights",
      "Correct answer(s)": "Fluids: Give a bolus; Weigh daily. Safety: Raise the rails",
    });
    if (it_.content.format !== "grouped") throw new Error(it_.content.format);
    expect(it_.rule).toBe("plus_minus");
    expect(it_.content.groups.map((g) => g.label)).toEqual(["Fluids", "Safety"]);
    expect(keyed(it_, it_.content.groups.map((g) => g.id))).toEqual([["Give a bolus", "Weigh daily"], ["Raise the rails"]]);
  });

  it("AC-M5-17h (L594) Bowtie → bowtie, 0/1", () => {
    const it_ = ngn({
      "Item type": "Bowtie",
      "Answer choices": "Conditions: Opioid toxicity | Stroke\nActions: Give naloxone | Stop the infusion | Lie flat\nParameters: Respiratory rate | Sedation level | Blood glucose",
      "Correct answer(s)": "Condition: Opioid toxicity. Actions: Give naloxone; Stop the infusion. Parameters: Respiratory rate; Sedation level",
    });
    expect([it_.content.format, it_.rule]).toEqual(["bowtie", "zero_one"]);
    expect(keyed(it_, ["condition", "actions", "parameters"])).toEqual([
      ["Opioid toxicity"], ["Give naloxone", "Stop the infusion"], ["Respiratory rate", "Sedation level"],
    ]);
  });
});

describe("calculation rows (§9 L698-707)", () => {
  const CALC = {
    "Item type": "Calculation",
    Exhibit: null,
    Stem: "How many mL per hour should the pump be set to?",
    "Answer choices": "Unit: mL/hr\nRound to: tenth",
  };

  // Excel stores a bare 12.5 as a number, not text.
  it.each(["12.5", 12.5])("AC-M5b-14 (L701-705) %j is an exact answer", (answer) => {
    const it_ = ngn({ ...CALC, "Correct answer(s)": answer });
    expect(it_.content).toMatchObject({ format: "numeric", unit: "mL/hr", roundTo: "tenth" });
    expect(it_.rule).toBe("zero_one");
    expect(it_.key).toEqual({ value: ["12.5"] });
  });

  it("AC-M5b-14 (L705) “12.5 (12 to 13)” is a range", () => {
    expect(ngn({ ...CALC, "Correct answer(s)": "12.5 (12 to 13)" }).key).toEqual({ value: ["12.5"], min: ["12"], max: ["13"] });
  });

  it.each([["the unit", "Round to: tenth"], ["the rounding", "Unit: mL/hr"]])("AC-M5b-15 (L707) a row without %s is refused", (_, choices) => {
    expect(errors(parseOne({ ...CALC, "Answer choices": choices, "Correct answer(s)": "12.5" }))).not.toEqual([]);
  });

  it.each(["12,5", "12.55", "12.5 (13 to 14)"])("AC-M5b-08 (§9 L671) key %j is refused", (answer) => {
    expect(errors(parseOne({ ...CALC, "Correct answer(s)": answer }))).not.toEqual([]);
  });
});

describe("matching answers to choices (§8 L596-598)", () => {
  it("AC-M5-18 ignores case and extra spaces", () => {
    const it_ = ngn({ "Correct answer(s)": "  HEART   rate – improving;  urine output –  Worsening " });
    if (it_.content.format !== "matrix") throw new Error(it_.content.format);
    expect(keyed(it_, it_.content.rows.map((r) => r.id))).toEqual([["Improving"], ["Worsening"]]);
  });

  it("AC-M5-18 never guesses a near match: it gives the row and the closest choice", () => {
    const analysis = parseOne({
      "Item type": "Drop-down cloze",
      Stem: "The client has [1].",
      "Answer choices": "[1]: septic shock | heart failure",
      "Correct answer(s)": "[1] septic shok",
    });
    const line = analysis.lines.find((l) => l.severity === "error");
    expect(line?.row).toBe(2);
    expect(line?.message).toContain("septic shock");
    expect(analysis.standalone).toEqual([]);
  });

  it.each([
    ["isn't in the chart", "The client is calm.", "restless"],
    ["is in the chart twice", "The client is restless. Family is restless.", "restless"],
  ])("AC-M5-20 (L602) a highlight phrase that %s is refused", (_, chart, phrase) => {
    const analysis = parseOne({
      "Item type": "Highlight",
      Exhibit: `${chart} Skin is warm and dry.`,
      "Answer choices": `Findings available to highlight: ${phrase} | warm and dry`,
      "Correct answer(s)": phrase,
    });
    expect(errors(analysis).join("\n")).toContain(phrase);
  });
});

describe("cases", () => {
  const CHART = ["Admitted at 1400.", "At 1530, cultures were sent.", "At 1900, the client is alert."];
  /** Six matrix rows; the chart grows at items 3 and 6. */
  const caseRows = (id: string): Row[] =>
    [1, 2, 3, 4, 5, 6].map((n) => ({
      ...BASE,
      "Case ID": id,
      "Case title": `Case ${id}`,
      "Item #": n,
      Stem: `Question ${n} of ${id}: choose the best column.`,
      Exhibit: CHART.slice(0, n < 3 ? 1 : n < 6 ? 2 : 3).join("\n\n"),
    }));

  it("AC-M5-19 (§8 L599-601) splits the chart into panels, each from the item that adds it", () => {
    const analysis = parse([sheet(CASE_SHEET, caseRows("CS-01"))]);
    expect(errors(analysis)).toEqual([]);
    expect(analysis.cases).toHaveLength(1);
    const [found] = analysis.cases;
    expect([found.ref, found.title, found.items.length]).toEqual(["CS-01", "Case CS-01", 6]);
    expect(found.panels.map((p) => p.visibleFrom)).toEqual([1, 3, 6]);
    expect(found.panels.map((p) => p.bodyMd)).toEqual(CHART.map((text) => expect.stringContaining(text)));
    // A panel holds only what is new, or item 1's text would repeat.
    expect(found.panels[1].bodyMd).not.toContain(CHART[0]);
  });

  it("AC-M5-19 (§8 L600-601) earlier chart text that changed is an error", () => {
    const rows = caseRows("CS-01");
    rows[3].Exhibit = "Admitted at 1500.\n\nAt 1530, cultures were sent.";
    expect(errors(parse([sheet(CASE_SHEET, rows)]))).not.toEqual([]);
  });

  it("AC-M5-15 (§8 L565, L581) a case missing an item isn't imported in part", () => {
    const analysis = parse([sheet(CASE_SHEET, caseRows("CS-01").slice(0, 5))]);
    expect(errors(analysis)).not.toEqual([]);
    expect(analysis.cases).toEqual([]);
  });

  it("AC-M5-15 (§8 L581) “all-or-nothing per file”: a broken case holds back a good one too", () => {
    const broken = caseRows("CS-02");
    broken[1]["Correct answer(s)"] = "Heart rate – Sideways; Urine output – Worsening";
    const analysis = parse([sheet(CASE_SHEET, [...caseRows("CS-01"), ...broken])]);
    expect(errors(analysis)).not.toEqual([]);
    expect(analysis.cases).toEqual([]);
    expect(analysis.standalone).toEqual([]);
  });

  it("AC-M5-16 (§8 L581-582) a Case ID already in the exam is an error, not an overwrite", () => {
    const analysis = parse([sheet(CASE_SHEET, caseRows("CS-01"))], ["CS-01"]);
    expect(errors(analysis).join("\n")).toContain("CS-01");
    expect(analysis.cases).toEqual([]);
  });
});

describe("columns", () => {
  const swap = (to: string[]) => HEADER.flatMap((h) => (h === "Client Needs (2026)" ? to : [h]));

  it("AC-M5-13 (§8 L579-580) the subject comes from Client Needs (2026) or from Subject", () => {
    expect(item({}).subjectName).toBe("Physiological Adaptation");
    const analysis = parseOne({ Subject: "Cardiology" }, swap(["Subject"]));
    expect(errors(analysis)).toEqual([]);
    expect(analysis.standalone[0].subjectName).toBe("Cardiology");
  });

  it("AC-M5-13 (§8 L580) exactly one of the two columns is required", () => {
    expect(errors(parseOne({ Subject: "Cardiology" }, swap(["Client Needs (2026)", "Subject"])))).not.toEqual([]);
    expect(errors(parseOne({}, swap([])))).not.toEqual([]);
  });

  it("AC-M5-14 (§8 L581) NCJMM step is optional", () => {
    expect(errors(parseOne({}, HEADER.filter((h) => h !== "NCJMM step")))).toEqual([]);
    expect(errors(parseOne({ "NCJMM step": null }))).toEqual([]);
  });

  it("AC-M5-22 (§8 L604) the preview shows the sheet's Scoring text for the row", () => {
    const { lines } = parseOne({ Scoring: "0/1 per row (2 points)" });
    expect(lines.filter((l) => l.row === 2).map((l) => l.message).join("\n")).toContain("0/1 per row (2 points)");
  });

  it("AC-M5-21 (§8 L603) runs of a | b | c lines in the chart become a markdown table", () => {
    const { exhibitMd } = ngn({ Exhibit: "Admitted today.\nTime | BP | HR\n1200 | 128/78 | 84\n1600 | 104/64 | 112" }).content;
    const lines = (exhibitMd ?? "").split("\n").map((l) => l.trim());
    const head = lines.findIndex((l) => /^\|?\s*Time\s*\|\s*BP\s*\|\s*HR\s*\|?$/.test(l));
    expect(head).toBeGreaterThan(0);
    // GFM needs the rule under the header, and a blank line before the table
    // or it runs into the paragraph above.
    expect(lines[head + 1]).toMatch(/^\|?(\s*:?-{3,}:?\s*\|){2}\s*:?-{3,}:?\s*\|?$/);
    expect(lines[head - 1]).toBe("");
    expect(lines[head + 3]).toMatch(/1600\s*\|\s*104\/64\s*\|\s*112/);
  });
});

describe("writing by hand", () => {
  it("AC-M5-09 (§8 L562-563) [[phrase]] can be selected and [[*phrase]] is also correct", () => {
    const parsed = parseHighlightMarkup("Client is [[*restless]]. Skin is [[warm and dry]].");
    if (!parsed.ok) throw new Error(parsed.error);
    const content: NgnContent = { format: "highlight", blocks: parsed.blocks };
    expect([...labels(content).values()]).toEqual(["restless", "warm and dry"]);
    expect(parsed.key.text.map((id) => labels(content).get(id))).toEqual(["restless"]);
    expect(parsed.blocks.flatMap((b) => b.segments.map((s) => s.text)).join("")).toBe("Client is restless. Skin is warm and dry.");
  });

  it("AC-M5-10 (§8 L564) a changed key is noticed, so it can be confirmed", () => {
    const before = ngn({});
    const after = ngn({ "Correct answer(s)": "All rows – Worsening" });
    expect(authoredKeyChanged(before, after)).toBe(true);
    expect(authoredKeyChanged(before, ngn({}))).toBe(false);
  });
});

// ── The real files ──────────────────────────────────────────
// .gitignore keeps /NCLEX_*.xlsx out of the repo, so a fresh clone doesn't
// have them. They are the client's content: skip rather than commit a copy.

const FILES = {
  original: "NCLEX_NGN_Case_Studies.xlsx",
  corrected: "NCLEX_NGN_Case_Studies_corrected.xlsx",
  standard: "NCLEX_2026_TestPlan_562_import_ready.xlsx",
};
const HAVE_FILES = Object.values(FILES).every((f) => existsSync(path.join(process.cwd(), f)));

describe.skipIf(!HAVE_FILES)("the client's workbooks", () => {
  const buffer = (file: string) => new Uint8Array(readFileSync(path.join(process.cwd(), file))).buffer;

  let reader: typeof import("@/lib/admin/import");
  beforeAll(async () => {
    reader = await import("@/lib/admin/import");
  });

  async function sheetsOf(file: string): Promise<NgnSheet[]> {
    const loaded = await reader.loadWorkbook(buffer(file));
    if (!loaded.ok) throw new Error(loaded.error);
    return loaded.workbook.worksheets.map((ws) => ({
      name: ws.name,
      header: reader.readCells(ws, 1),
      rows: Array.from({ length: Math.max(0, ws.rowCount - 1) }, (_, i) => ({
        rowNumber: i + 2,
        cells: reader.readCells(ws, i + 2),
      })),
    }));
  }

  it("AC-M5-23 (§8 L626) the corrected workbook gives 3 cases and 3 standalone items, no errors", async () => {
    const analysis = parse(await sheetsOf(FILES.corrected));
    expect(errors(analysis)).toEqual([]);
    expect(analysis.cases.map((c) => [c.ref, c.items.length])).toEqual([["CS-01", 6], ["CS-02", 6], ["CS-03", 6]]);
    expect(analysis.standalone).toHaveLength(3);
  });

  it("AC-M5-24 (§8 L606-621, L627) the uncorrected workbook is refused, naming each mismatched item", async () => {
    const sheets = await sheetsOf(FILES.original);
    const analysis = parse(sheets);
    expect(analysis.cases).toEqual([]);
    expect(analysis.standalone).toEqual([]);

    // CS-01 Q2 is in the spec's table too, but for its scoring, not its text.
    const expected = ["CS-01 Q1", "CS-01 Q5", "CS-01 Q6", "CS-02 Q1", "CS-03 Q1", "CS-03 Q4", "CS-03 Q6", "SA-01", "SA-02"];
    const messages = errors(analysis);
    const named = expected.filter((name) => {
      const [ref, question] = name.split(" Q");
      return messages.some((m) => m.includes(ref) && (question === undefined || new RegExp(`\\b(Q|item |question )${question}\\b`, "i").test(m)));
    });
    expect(named).toEqual(expected);
  });

  it("AC-M5-04 (§8 L546-547, L628) a standard file sent as a case-study file names the right type", async () => {
    const analysis = parse(await sheetsOf(FILES.standard));
    expect(analysis.fileErrors.join("\n")).toContain("Standard questions");
    expect(analysis.standalone).toEqual([]);
  });

  it("AC-M5-04 (§8 L546-547) a case-study file sent as a standard one is recognised, in the spec's words", async () => {
    const read = await reader.workbookToMatrix(buffer(FILES.corrected));
    if (!read.ok) throw new Error(read.error);
    expect(read.matrix.isNgnFile).toBe(true);
    expect(WRONG_KIND.standard).toBe("This looks like a case-study file. Choose Case studies and interactive questions.");
  });

  it("AC-M1-04 (§4 L160-162, §8 L629) the 562-question file still imports as standard questions", async () => {
    const read = await reader.workbookToMatrix(buffer(FILES.standard));
    if (!read.ok) throw new Error(read.error);
    expect(read.matrix.isNgnFile).toBe(false);
    const analysis = parseMatrix(read.matrix, TAXONOMY, { autoCreateTaxonomy: true, forcedExam: EXAM });
    expect(analysis.fileErrors).toEqual([]);
    expect(analysis.counts).toMatchObject({ valid: 562, errorRows: 0, withImages: 3 });
    expect(analysis.validRows.filter((r) => r.input.type === "mcq_multi")).toHaveLength(39);
    // The spec counts 7 specialties and 38 subjects, then (L163-164) says to
    // move the only question under "Nursing" first. That move has been made in
    // this file, which takes one specialty and its one subject off.
    expect(analysis.validRows.some((r) => r.specialtyName === "Nursing")).toBe(false);
    expect(new Set(analysis.validRows.map((r) => r.specialtyName)).size).toBe(6);
    expect(new Set(analysis.validRows.map((r) => `${r.specialtyName}/${r.subjectName}`)).size).toBe(37);
    // §8 L581: everything arrives as a draft.
    expect(analysis.validRows.some((r) => r.input.isPublished)).toBe(false);
  });
});
