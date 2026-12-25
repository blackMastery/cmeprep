import { describe, expect, it } from "vitest";
import { parseNgnWorkbook, NGN_COLUMNS, STANDALONE_SHEET } from "@/lib/admin/ngn-import-core";
import { authoredKeyChanged, describeKey, type AuthoredItem } from "@/lib/ngn-authoring-core";
import {
  isComplete,
  keyIssue,
  ngnContentSchema,
  parseNumericAnswer,
  responseIssue,
  versionIssue,
  type NgnContentOf,
  type SlotMap,
} from "@/lib/ngn-core";
import { gradeNgn, scoreNumeric } from "@/lib/scoring";

const content: NgnContentOf<"numeric"> = { format: "numeric", unit: "mL/hr", roundTo: "tenth" };
const right = (key: SlotMap, raw: string | undefined) => scoreNumeric(key, raw).earned === 1;

describe("parseNumericAnswer", () => {
  it.each([["12.5", 12.5], [" 12.5 ", 12.5], [".5", 0.5], ["12.", 12], ["0", 0], ["1234567.1234", 1234567.1234]])(
    "reads %j",
    (raw, value) => expect(parseNumericAnswer(raw)).toBe(value)
  );
  it.each(["", ".", "12,5", "1,000", "12.5 mL", "-3", "+3", "1e3", "1 2", "1.2.3", "12345678", "0.12345", "0x10", "Infinity", "١٢"])(
    "refuses %j",
    (raw) => expect(parseNumericAnswer(raw)).toBeNull()
  );
});

describe("scoreNumeric", () => {
  it("accepts the answer however it is written", () => {
    for (const raw of ["12.5", "12.50", " 12.5 "]) expect(right({ value: ["12.5"] }, raw)).toBe(true);
    for (const raw of [".5", "0.5", "0.50"]) expect(right({ value: ["0.5"] }, raw)).toBe(true);
  });
  it("marks anything else wrong", () => {
    for (const raw of ["12.4", "125", "12,5", "", undefined, "13"]) {
      expect(right({ value: ["12.5"] }, raw)).toBe(false);
    }
  });
  it("includes both ends of a range", () => {
    const key = { value: ["12.5"], min: ["12"], max: ["13"] };
    for (const raw of ["12", "12.7", "13"]) expect(right(key, raw)).toBe(true);
    for (const raw of ["11.9", "13.1"]) expect(right(key, raw)).toBe(false);
  });
  it("never credits an unreadable key", () => expect(right({}, "1")).toBe(false));
});

describe("a calculation item", () => {
  const item = { content, rule: "zero_one" as const, causeSlot: null, key: { value: ["12.5"] } };

  it("is graded as one point", () => {
    expect(gradeNgn(item, { answer: ["12.5"] })).toMatchObject({
      isCorrect: true,
      points: { earned: 1, possible: 1 },
    });
    expect(gradeNgn(item, null)).toMatchObject({ isCorrect: false, response: null });
    expect(gradeNgn(item, { answer: ["12,5"] })).toMatchObject({
      isCorrect: false,
      response: null,
      issue: "The answer is not a number",
    });
  });
  it("takes one number in one slot", () => {
    expect(responseIssue(content, { answer: [] })).toBeNull();
    expect(responseIssue(content, { answer: ["1", "2"] })).toMatch(/Too many/);
    expect(responseIssue(content, { value: ["1"] })).toMatch(/Unknown/);
    expect(isComplete(content, { answer: [] })).toBe(false);
    expect(isComplete(content, { answer: ["1"] })).toBe(true);
  });
  it("needs a unit and a rounding", () => {
    expect(ngnContentSchema.safeParse({ ...content, unit: " " }).success).toBe(false);
    expect(ngnContentSchema.safeParse({ format: "numeric", unit: "mL" }).success).toBe(false);
  });

  const issue = (key: SlotMap, roundTo: "whole" | "tenth" = "tenth") =>
    keyIssue({ ...content, roundTo }, "zero_one", null, key);
  it("checks the key", () => {
    expect(issue({ value: ["12.5"] })).toBeNull();
    expect(issue({ value: ["12"] })).toBeNull();
    expect(issue({ value: ["12.50"] })).toBeNull();
    expect(issue({ value: ["12.5"], min: ["12"], max: ["13"] })).toBeNull();
    expect(issue({})).toMatch(/Fill in/);
    expect(issue({ value: ["12,5"] })).toMatch(/plain numbers/);
    expect(issue({ value: ["12.55"] })).toMatch(/rounded/);
    expect(issue({ value: ["12.5"] }, "whole")).toMatch(/whole number/);
    expect(issue({ value: ["12.5"], min: ["12"] })).toMatch(/both ends/);
    expect(issue({ value: ["12.5"], min: ["13"], max: ["14"] })).toMatch(/inside/);
    expect(issue({ value: ["12.5"], min: ["13"], max: ["12"] })).toMatch(/inside/);
    expect(issue({ answer: ["12.5"] })).toMatch(/unreadable/);
    expect(keyIssue(content, "plus_minus", null, { value: ["1"] })).toMatch(/scoring rule/);
  });
  it("passes the publish gate as stored", () => {
    const row = { format: "numeric", scoring_rule: "zero_one" as const, cause_slot: null, content };
    expect(versionIssue({ ...row, answer_key: { value: ["12.5"] } })).toBeNull();
    expect(versionIssue({ ...row, answer_key: { value: "12.5" } })).toMatch(/unreadable/);
  });
  it("counts a key change by value, not spelling", () => {
    const with_ = (key: SlotMap): AuthoredItem => ({ ...item, key });
    expect(authoredKeyChanged(item, with_({ value: ["12.50"] }))).toBe(false);
    expect(authoredKeyChanged(item, with_({ value: ["12.4"] }))).toBe(true);
    expect(authoredKeyChanged(item, with_({ value: ["12.5"], min: ["12"], max: ["13"] }))).toBe(true);
    expect(describeKey(item)).toEqual({ value: ["12.5"] });
  });
});

describe("importing a calculation", () => {
  const parse = (choices: string, correct: string) => {
    const cells: Record<string, string> = {
      caseId: "SA-1", specialty: "Adult", subject: "Care", itemType: "Calculation",
      stem: "How many mL per hour should the pump be set to?", rationale: "Volume divided by time.",
      choices, correct,
    };
    return parseNgnWorkbook(
      [{
        name: STANDALONE_SHEET,
        header: NGN_COLUMNS.map((c) => c.header),
        rows: [{ rowNumber: 2, cells: NGN_COLUMNS.map((c) => cells[c.key] ?? "") }],
      }],
      { exams: [{ id: "e1", name: "NCLEX", specialties: [] }], defaultExamName: null, defaultSpecialtyName: null },
      { autoCreateTaxonomy: true, exam: { id: "e1", name: "NCLEX" }, existingRefs: [] }
    );
  };
  const UNIT = "Unit: mL/hr\nRound to: tenth";
  const error = (choices: string, correct: string) =>
    parse(choices, correct).lines.find((l) => l.severity === "error")?.message ?? "";

  it("reads the unit, rounding, answer and range", () => {
    expect(parse(UNIT, "12.5 (12 to 13)").standalone[0]).toMatchObject({
      ngn: { content, key: { value: ["12.5"], min: ["12"], max: ["13"] }, rule: "zero_one" },
    });
    expect(parse("Unit: mL/hr\nRound to: nearest whole number", "125").standalone[0]).toMatchObject({
      ngn: { content: { roundTo: "whole" }, key: { value: ["125"] } },
    });
  });
  it("names what is wrong", () => {
    expect(error("Round to: tenth", "12.5")).toContain('"Unit:"');
    expect(error("Unit: mL/hr", "12.5")).toContain('"Round to:"');
    expect(error("Unit: mL/hr\nRound to: 1 dp", "12.5")).toContain("tenth or hundredth");
    expect(error(UNIT, "12,5")).toContain("plain number");
    expect(error(UNIT, "12.5 mL/hr")).toContain("plain number");
    expect(error(UNIT, "12.55")).toContain("rounded");
    expect(error(UNIT, "12.5 (13 to 14)")).toContain("inside");
  });
});
