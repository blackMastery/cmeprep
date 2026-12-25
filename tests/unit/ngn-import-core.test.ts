import { describe, expect, it } from "vitest";
import {
  CASE_SHEET,
  chartMarkdown,
  looksLikeNgnSheet,
  NGN_COLUMNS,
  parseNgnWorkbook,
  splitChart,
  STANDALONE_SHEET,
  TYPE_GUIDE,
  WRONG_KIND,
} from "@/lib/admin/ngn-import-core";
import { COLUMNS, type TaxonomySnapshot } from "@/lib/admin/import-core";
import {
  authoredKeyChanged,
  blankItem,
  checkAuthoredItem,
  highlightMarkup,
  parseHighlightMarkup,
  sameItem,
  type AuthoredItem,
} from "@/lib/ngn-authoring-core";
import { NGN_FORMATS } from "@/lib/ngn-core";

const HEADER = NGN_COLUMNS.map((c) => c.header);
const TAXONOMY: TaxonomySnapshot = {
  exams: [
    {
      id: "e1",
      name: "NCLEX",
      specialties: [{ id: "sp1", name: "Adult", subjects: [{ id: "su1", name: "Care" }] }],
    },
  ],
  defaultExamName: null,
  defaultSpecialtyName: null,
};
type Cells = Partial<Record<(typeof NGN_COLUMNS)[number]["key"], string>>;
const MATRIX = TYPE_GUIDE[1];
const row = (cells: Cells) => {
  const full: Cells = {
    caseId: "SA-1", title: "T", specialty: "Adult", subject: "Care", item: "1",
    rationale: "Because of the findings.", ...MATRIX, ...cells,
  };
  return NGN_COLUMNS.map((c) => full[c.key] ?? "");
};
const sheet = (name: string, rows: unknown[][], header: unknown[] = HEADER) => ({
  name, header, rows: rows.map((cells, i) => ({ rowNumber: i + 2, cells })),
});
const parse = (sheets: ReturnType<typeof sheet>[], existingRefs: string[] = [], autoCreate = true) =>
  parseNgnWorkbook(sheets, TAXONOMY, {
    autoCreateTaxonomy: autoCreate, exam: { id: "e1", name: "NCLEX" }, existingRefs,
  });
const one = (cells: Cells) => parse([sheet(STANDALONE_SHEET, [row(cells)])]);
const errors = (a: ReturnType<typeof parse>) =>
  a.lines.filter((l) => l.severity === "error").map((l) => l.message).join("\n");
const CHART = "Notes, 0800\nClient has chills.";
const caseRows = (patch: (n: number) => Cells = () => ({})) =>
  [1, 2, 3, 4, 5, 6].map((n) =>
    row({
      caseId: "CS-1", title: "Sepsis", item: String(n),
      stem: `Question number ${n} about this client`,
      exhibit: n < 5 ? CHART : `${CHART}\n\n1700: Better.`,
      ...patch(n),
    })
  );

describe("item types", () => {
  it.each(TYPE_GUIDE.map((g) => [g.itemType, g] as const))(
    "the Guide's %s example imports without a word",
    (_, guide) => {
      const a = one(guide);
      expect(errors(a)).toBe("");
      expect(a.standalone).toHaveLength(1);
    }
  );

  it("keys each format as written", () => {
    const keyOf = (i: number, cells: Cells = {}) => {
      const item = one({ ...TYPE_GUIDE[i], ...cells }).standalone[0];
      return item.type === "ngn" ? [item.ngn.rule, item.ngn.causeSlot, item.ngn.key] : item.options;
    };
    expect(keyOf(0)).toEqual(["plus_minus", null, { text: ["h1"] }]);
    expect(keyOf(1)).toEqual(["zero_one", null, { r1: ["c1"], r2: ["c2"] }]);
    expect(keyOf(2)).toEqual(["zero_one", null, { r1: ["c2"], r2: ["c2"] }]);
    expect(keyOf(4)).toEqual(["rationale", "s1", { s1: ["s1-1"], s2: ["s2-1"] }]);
    expect(keyOf(5)).toEqual(["zero_one", null, { s1: ["k1-1"], s2: ["k1-2"] }]);
    expect(keyOf(6)).toEqual(["rationale", "s1", { s1: ["k1-1"], s2: ["k2-1"] }]);
    expect(keyOf(7)).toEqual([
      { label: "Stop the infusion", isCorrect: true },
      { label: "Notify the provider", isCorrect: true },
      { label: "Increase the rate", isCorrect: false },
    ]);
    expect(keyOf(8)).toEqual(["plus_minus", null, { "g1": ["g1-1"], "g2": ["g2-1"] }]);
    expect(keyOf(9)).toEqual([
      "zero_one", null, { condition: ["n1"], actions: ["t1", "t2"], parameters: ["p1", "p2"] },
    ]);
  });

  it("ignores case and spacing in answers, and nothing else", () => {
    expect(errors(one({ correct: "blood  CULTURES – expected; Fluid restriction – Not expected" }))).toBe("");
    const a = one({ correct: "Cultures – Expected; Fluid restriction – Not expected" });
    expect(errors(a)).toContain('"Cultures" doesn\'t match any of the rows. Closest: "Blood cultures"');
    expect(a.standalone).toEqual([]);
  });

  it("names every bad answer in the row, not only the first", () => {
    const a = one({ ...TYPE_GUIDE[9], correct: "Condition: Stroke. Actions: naloxone; Stop it. Parameters: Respiratory rate; Sedation" });
    expect(errors(a)).toMatch(/"naloxone".*"Stop it".*"Sedation"/);
  });

  it("copes with separators inside a choice", () => {
    expect(errors(one({
      choices: "Rows: BP – lying | HR; resting\nColumns: Up | Down",
      correct: "BP – lying – Up; HR; resting – Down",
    }))).toContain("HR"); // a semicolon in a row name can't be told apart, so it is refused
    expect(errors(one({
      choices: "Rows: BP – lying | HR\nColumns: Up | Down", correct: "BP – lying – Up; HR – Down",
    }))).toBe("");
    expect(errors(one({
      ...TYPE_GUIDE[8],
      choices: "Fluids: Give 0.9% saline; slowly | Water\nCare: Turn | Rest",
      correct: "Fluids: Give 0.9% saline; slowly. Care: Turn; Rest.",
    }))).toBe("");
  });

  it("needs an answer for every slot", () => {
    expect(errors(one({ correct: "Blood cultures – Expected" }))).toContain('don\'t cover "Fluid restriction"');
    expect(errors(one({ ...TYPE_GUIDE[5], correct: "labetalol" }))).toContain("2 blanks and 1 correct");
  });

  it("wants each highlight phrase once, as a whole phrase", () => {
    const h = TYPE_GUIDE[0];
    expect(errors(one({ ...h, exhibit: "Skin is warm and dry." }))).toContain('"restless" is not in the chart');
    expect(errors(one({ ...h, exhibit: "restless, then Restless; warm and dry" }))).toContain("appears 2 times");
    expect(errors(one({ ...h, exhibit: "restlessness; warm and dry" }))).toContain("is not in the chart");
  });

  it("never reads a * or [[ in the chart as a mark", () => {
    const h = { ...TYPE_GUIDE[0], choices: "Findings available to highlight: restless | *warm and dry", correct: "restless" };
    expect(errors(one({ ...h, exhibit: "restless; *warm and dry" }))).toContain("starts with *");
    expect(errors(one({ ...h, choices: "Findings available to highlight: restless | warm and dry", exhibit: "restless; warm and dry; [[calm]]" })))
      .toContain("can't contain [[");
    // Brackets and stars around a phrase stay text, and the key is unchanged.
    const a = one({ ...h, choices: "Findings available to highlight: restless | warm and dry", exhibit: "[restless]; *warm and dry" });
    expect(errors(a)).toBe("");
    const item = a.standalone[0];
    expect(item.type === "ngn" && item.ngn.key).toEqual({ text: ["h1"] });
    expect(item.type === "ngn" && item.ngn.content).toMatchObject({
      blocks: [{ segments: [{ text: "[" }, { text: "restless", id: "h1" }, { text: "]; *" }, { text: "warm and dry", id: "h2" }] }],
    });
  });

  it("refuses a type it doesn't know", () => {
    expect(errors(one({ itemType: "Essay" }))).toContain('Item type "Essay" isn\'t recognised');
  });

  it("points out a scoring note that differs from the rule applied", () => {
    const a = one({ scoring: "0/1 per row (5 points)" });
    expect(a.lines[0]).toMatchObject({ severity: "warning" });
    expect(a.lines[0].message).toContain("2 points");
    expect(a.counts).toMatchObject({ valid: 1, warnings: 1 });
  });
});

describe("cases", () => {
  it("collects six items and splits the chart into panels", () => {
    const a = parse([sheet(CASE_SHEET, caseRows().reverse())]);
    expect(errors(a)).toBe("");
    expect(a.cases[0]).toMatchObject({ ref: "CS-1", title: "Sepsis" });
    expect(a.cases[0].items.map((i) => i.stem[16])).toEqual(["1", "2", "3", "4", "5", "6"]);
    expect(a.cases[0].panels).toEqual([
      { visibleFrom: 1, position: 0, title: "Notes, 0800", bodyMd: "Client has chills." },
      { visibleFrom: 5, position: 0, title: "Update at 1700", bodyMd: "1700: Better." },
    ]);
  });

  it("refuses the whole file for one bad row", () => {
    const a = parse([
      sheet(CASE_SHEET, caseRows((n) => (n === 3 ? { correct: "nope" } : {}))),
      sheet(STANDALONE_SHEET, [row({})]),
    ]);
    expect(a.cases).toEqual([]);
    expect(a.standalone).toEqual([]);
    expect(a.counts).toMatchObject({ valid: 6, errorRows: 1 });
    expect(errors(a)).toContain("CS-1 item 3");
  });

  it("needs items 1 to 6 once each, one title and a new Case ID", () => {
    expect(errors(parse([sheet(CASE_SHEET, caseRows().slice(1))]))).toContain("exactly 6 rows");
    expect(errors(parse([sheet(CASE_SHEET, caseRows((n) => ({ item: n === 6 ? "5" : String(n) })))]))).toContain("exactly 6 rows");
    expect(errors(parse([sheet(CASE_SHEET, caseRows((n) => ({ title: n === 2 ? "Other" : "Sepsis" })))]))).toContain("different case titles");
    expect(errors(parse([sheet(CASE_SHEET, caseRows())], ["cs-1"]))).toContain("already in this exam");
  });

  it("refuses a chart that drops or rewrites an earlier note", () => {
    const exhibits = [CHART, `${CHART}\n\n1030: IV.`, `${CHART}\n\n1600: Better.`];
    expect(splitChart(exhibits)).toMatchObject({ ok: false, item: 3, error: expect.stringContaining("1030: IV.") });
    expect(splitChart([CHART, `${CHART} And more.`])).toMatchObject({ ok: false, item: 2 });
    expect(splitChart([CHART, `${CHART.replace("\n", "  \r\n")}\n`])).toMatchObject({ ok: true, panels: [{}] });
  });
});

describe("the file", () => {
  it("tells the two upload types apart", () => {
    expect(looksLikeNgnSheet(HEADER)).toBe(true);
    const standard = COLUMNS.map((c) => c.header);
    expect(looksLikeNgnSheet(standard)).toBe(false);
    expect(parse([sheet("Questions", [], standard)]).fileErrors).toEqual([WRONG_KIND.ngn]);
  });

  it("takes Client Needs in place of Subject, but not both", () => {
    const needs = HEADER.map((h) => (h === "Subject" ? "Client Needs (2026)" : h));
    expect(parse([sheet(STANDALONE_SHEET, [row({})], needs)]).standalone[0].subjectId).toBe("su1");
    expect(parse([sheet(STANDALONE_SHEET, [row({})], [...HEADER, "Client Needs (2026)"])]).fileErrors[0]).toContain("more than one subject");
    expect(parse([sheet(STANDALONE_SHEET, [row({})], HEADER.filter((h) => h !== "Subject"))]).fileErrors[0]).toContain('missing the column "Subject"');
  });

  it("plans missing subjects once, or refuses them", () => {
    const rows = [row({ subject: "New" }), row({ subject: "new", rationale: "Another reason entirely." })];
    expect(parse([sheet(STANDALONE_SHEET, rows)]).creationPlan.subjects).toHaveLength(1);
    expect(errors(parse([sheet(STANDALONE_SHEET, rows)], [], false))).toContain("doesn't exist under");
  });

  it("says an empty file is empty", () => {
    expect(parse([sheet(CASE_SHEET, [HEADER.map(() => "")])]).fileErrors).toHaveLength(1);
  });
});

describe("chartMarkdown", () => {
  it("turns runs of cells into a table and keeps other lines apart", () => {
    expect(chartMarkdown("Vitals\nTime | BP\n1200 | 90/50\nDry")).toBe(
      "Vitals  \n\n| Time | BP |\n| --- | --- |\n| 1200 | 90/50 |\n\nDry"
    );
  });
  it("keeps characters markdown would swallow", () => {
    expect(chartMarkdown("# *x* <5\n- y")).toBe("\\# \\*x\\* \\<5  \n\\- y");
  });
});

describe("authoring", () => {
  const item = (text: string): AuthoredItem => {
    const m = parseHighlightMarkup(text);
    if (!m.ok) throw new Error(m.error);
    return { content: { format: "highlight", blocks: m.blocks }, rule: "plus_minus", causeSlot: null, key: m.key };
  };
  it("round-trips highlight markup", () => {
    const text = "Client is [[*restless]] and [[warm]].\n\nHR [[*124]].";
    const a = item(text);
    expect(a.key).toEqual({ text: ["h1", "h3"] });
    expect(a.content.format === "highlight" && highlightMarkup(a.content, a.key)).toBe(text);
    expect(checkAuthoredItem(a).ok).toBe(true);
  });
  it.each(["[[open", "shut]]", "[[]] x", "[[a [[b]] c]]"])("refuses %s", (text) => {
    expect(parseHighlightMarkup(text).ok).toBe(false);
  });
  it("sees a highlight key change through renumbered ids", () => {
    const before = item("[[*a]] b [[c]]");
    expect(authoredKeyChanged(before, item("[[b]] [[*a]] [[c]]"))).toBe(false);
    expect(authoredKeyChanged(before, item("[[a]] b [[*c]]"))).toBe(true);
  });
  it("compares other formats by id, so rewording is not a key change", () => {
    const before: AuthoredItem = {
      content: { format: "matrix", rows: [{ id: "r1", label: "x" }], columns: [{ id: "c1", label: "a" }, { id: "c2", label: "b" }] },
      rule: "zero_one", causeSlot: null, key: { r1: ["c1"] },
    };
    const reworded = structuredClone(before);
    if (reworded.content.format === "matrix") reworded.content.columns[0].label = "A!";
    expect(authoredKeyChanged(before, reworded)).toBe(false);
    expect(sameItem(before, reworded)).toBe(false);
    expect(authoredKeyChanged(before, { ...before, key: { r1: ["c2"] } })).toBe(true);
    // Postgres returns jsonb keys in its own order.
    expect(sameItem(before, { key: before.key, causeSlot: null, rule: "zero_one", content: before.content })).toBe(true);
  });
  it.each(NGN_FORMATS)("a blank %s is refused until it is filled in", (format) => {
    let n = 0;
    expect(checkAuthoredItem(blankItem(format, () => `x${n++}`)).ok).toBe(false);
  });
});
