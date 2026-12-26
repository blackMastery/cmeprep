import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { COLUMNS, parseMatrix, type TaxonomySnapshot } from "@/lib/admin/import-core";
import {
  CASE_SHEET,
  NGN_COLUMNS,
  parseNgnWorkbook,
  STANDALONE_SHEET,
  TYPE_GUIDE,
  type NgnSheet,
} from "@/lib/admin/ngn-import-core";
import { checkAuthoredItem, highlightMarkup, parseHighlightMarkup } from "@/lib/ngn-authoring-core";
import { gradeNgn } from "@/lib/scoring";
import { questionSchema } from "@/lib/validation";
import { anyText, FUZZ_TIMEOUT, hostileText, isStorable, nasty, runs, stringsIn } from "./support";

const EXAM = { id: "e0000000-0000-0000-0000-000000000001", name: "Board" };
const TAXONOMY: TaxonomySnapshot = {
  exams: [
    {
      ...EXAM,
      specialties: [
        {
          id: "5c000000-0000-0000-0000-000000000001",
          name: "General",
          subjects: [{ id: "5b000000-0000-0000-0000-000000000001", name: "Medicine" }],
        },
      ],
    },
  ],
  defaultExamName: "Board",
  defaultSpecialtyName: "General",
};

/** The shapes exceljs gives a cell, and some it doesn't. */
const cell: fc.Arbitrary<unknown> = fc.oneof(
  { weight: 5, arbitrary: anyText },
  { weight: 1, arbitrary: fc.constantFrom(null, undefined, true, 0, -0, 1e21, NaN, new Date(0), new Date(NaN)) },
  { weight: 1, arbitrary: hostileText.map((text) => ({ richText: [{ text }, {}, { text: 4 }] })) },
  { weight: 1, arbitrary: hostileText.map((text) => ({ text, hyperlink: "https://x.test" })) },
  { weight: 1, arbitrary: fc.constantFrom({ formula: "A1" }, { formula: "A1", result: 3 }, { error: "#N/A" }, { sharedFormula: "A1", result: { error: "#REF!" } }) },
  { weight: 1, arbitrary: fc.anything() }
);

const GOOD: Record<string, string> = {
  specialty: "General",
  subject: "Medicine",
  type: "single",
  stem: "A long enough question stem",
  explanation: "A long enough explanation",
  optionA: "First",
  optionB: "Second",
  optionC: "Third",
  correct: "A",
};
const aliases = fc.constantFrom("multi", "osce", "A,B", "a;b", "A A", "H", "constructor", "__proto__", "https://x.test/a.png", "http://x");

const standardRow = fc
  .array(fc.tuple(fc.nat(COLUMNS.length - 1), fc.oneof(cell, aliases)), { maxLength: 4 })
  .map((edits) => {
    const cells: unknown[] = COLUMNS.map((c) => GOOD[c.key] ?? null);
    for (const [i, value] of edits) cells[i] = value;
    return cells;
  });

describe("fuzz: standard question import", { timeout: FUZZ_TIMEOUT }, () => {
  const opts = { autoCreateTaxonomy: true, forcedExam: EXAM };
  const headers = COLUMNS.map((c) => c.header);

  it("accounts for every row and passes only valid questions", () => {
    fc.assert(
      fc.property(fc.array(standardRow, { maxLength: 5 }), fc.boolean(), (rows, autoCreateTaxonomy) => {
        const input = { header: headers, rows: rows.map((cells, i) => ({ rowNumber: i + 2, cells })) };
        const result = parseMatrix(input, TAXONOMY, { ...opts, autoCreateTaxonomy });
        const { counts, validRows, lines } = result;
        expect(result.fileErrors).toEqual([]);
        expect(counts.valid + counts.errorRows + counts.skipped).toBe(counts.dataRows);
        expect(validRows).toHaveLength(counts.valid);
        expect(new Set(lines.filter((l) => l.severity === "error").map((l) => l.row)).size).toBe(counts.errorRows);
        for (const row of validRows) {
          expect(questionSchema.safeParse(row.input).error).toBeUndefined();
          expect(stringsIn(row).filter((s) => !isStorable(s))).toEqual([]);
        }
        if (!autoCreateTaxonomy) expect(result.creationPlan.subjects).toEqual([]);
        expect(parseMatrix(input, TAXONOMY, { ...opts, autoCreateTaxonomy })).toEqual(result);
      }),
      runs(3)
    );
  });

  it("names an unknown type instead of failing on it", () => {
    fc.assert(
      fc.property(fc.oneof(nasty, fc.constantFrom("valueOf", "essay")), (type) => {
        fc.pre(type.replace(/\u00a0/g, " ").trim() !== "" && isStorable(type));
        const cells = COLUMNS.map((c) => (c.key === "type" ? type : (GOOD[c.key] ?? null)));
        const { lines } = parseMatrix({ header: headers, rows: [{ rowNumber: 2, cells }] }, TAXONOMY, opts);
        expect(lines.map((l) => l.message).join()).toContain("isn't recognised");
      }),
      runs(0.5)
    );
  });

  it("reads any header row without throwing", () => {
    const header = fc.array(fc.oneof(cell, fc.constantFrom(...headers)), { maxLength: 24 });
    fc.assert(
      fc.property(header, standardRow, (h, cells) => {
        parseMatrix({ header: h, rows: [{ rowNumber: 2, cells }] }, TAXONOMY, opts);
      }),
      runs()
    );
  });
});

describe("fuzz: case-study and interactive import", { timeout: FUZZ_TIMEOUT }, () => {
  const headers = NGN_COLUMNS.map((c) => c.header);
  const opts = { autoCreateTaxonomy: true, exam: EXAM, existingRefs: ["CS-9"] };

  type Example = Record<string, unknown>;
  const example = fc.constantFrom(...TYPE_GUIDE).map((t): Example => ({
    ...t,
    caseId: "CS-1",
    title: "A case",
    specialty: "General",
    subject: "Medicine",
    rationale: "A long enough rationale",
  }));
  /** Put hostile text into the middle of a cell the parser has to take apart. */
  const edit = fc.record({
    column: fc.constantFrom("exhibit", "stem", "choices", "choices", "correct", "correct", "itemType", "rationale", "subject"),
    at: fc.nat(100),
    cut: fc.nat(4),
    text: fc.oneof(nasty, hostileText),
    whole: fc.option(cell, { freq: 8, nil: undefined }),
  });
  const row = fc.tuple(example, fc.array(edit, { maxLength: 3 })).map(([base, edits]) => {
    const out = { ...base };
    for (const e of edits) {
      const before = out[e.column];
      const now = typeof before === "string" ? before : "";
      const at = e.at % (now.length + 1);
      out[e.column] = e.whole ?? now.slice(0, at) + e.text + now.slice(at + e.cut);
    }
    return out;
  });
  const sheet = (name: string, rows: Example[]): NgnSheet => ({
    name,
    header: headers,
    rows: rows.map((r, i) => ({ rowNumber: i + 2, cells: NGN_COLUMNS.map((c) => r[c.key] ?? null) })),
  });

  function check(sheets: NgnSheet[]) {
    const result = parseNgnWorkbook(sheets, TAXONOMY, opts);
    const { counts } = result;
    if (result.fileErrors.length === 0) {
      expect(counts.valid + counts.errorRows).toBe(counts.dataRows);
    }
    const items = [...result.standalone, ...result.cases.flatMap((c) => c.items)];
    if (counts.errorRows > 0 || result.fileErrors.length > 0) expect(items).toEqual([]);
    for (const c of result.cases) expect(c.items).toHaveLength(6);
    for (const item of items) {
      expect(stringsIn(item).filter((s) => !isStorable(s))).toEqual([]);
      if (item.type !== "ngn") continue;
      const { content, key } = item.ngn;
      expect(checkAuthoredItem(item.ngn).ok).toBe(true);
      expect(gradeNgn(item.ngn, content.format === "numeric" ? { answer: key.value } : key).isCorrect).toBe(true);
      if (content.format === "highlight") {
        expect(parseHighlightMarkup(highlightMarkup(content, key))).toEqual({ ok: true, blocks: content.blocks, key });
      }
    }
    expect(parseNgnWorkbook(sheets, TAXONOMY, opts)).toEqual(result);
    return result;
  }

  it("accepts the guide's own examples", () => {
    fc.assert(
      fc.property(example, (r) => {
        expect(check([sheet(STANDALONE_SHEET, [r])]).standalone).toHaveLength(1);
      }),
      runs(0.2)
    );
  });

  it("imports a standalone file whole or not at all", () => {
    fc.assert(
      fc.property(fc.array(row, { minLength: 1, maxLength: 3 }), (rows) => {
        check([sheet(STANDALONE_SHEET, rows)]);
      }),
      runs(5)
    );
  });

  it("imports a case whole or not at all", () => {
    const six = fc.array(row, { minLength: 6, maxLength: 6 });
    const itemNumbers = fc.oneof(
      { weight: 4, arbitrary: fc.constant(["1", "2", "3", "4", "5", "6"]) },
      { weight: 1, arbitrary: fc.array(fc.oneof(anyText, fc.constantFrom("1", "2")), { minLength: 6, maxLength: 6 }) }
    );
    // One chart for all six, as a real case has, unless an item overrides it.
    fc.assert(
      fc.property(six, itemNumbers, hostileText, (rows, numbers, extra) => {
        const chart = "The client is restless. Skin is warm and dry.";
        check([
          sheet(CASE_SHEET, rows.map((r, i) => ({ ...r, item: numbers[i], exhibit: i < 3 ? chart : `${chart}\n${extra}` }))),
        ]);
      }),
      runs()
    );
  });
});
