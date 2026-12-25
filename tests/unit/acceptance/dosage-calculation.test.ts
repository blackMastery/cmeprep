import { describe, expect, it } from "vitest";
import { hasCalculator } from "@/components/test/calculator";
import {
  CALCULATOR_START,
  calculatorDisplay,
  keyFromKeyboard,
  pressKey,
  type CalculatorKey,
} from "@/lib/calculator-core";
import { isComplete, keyIssue, parseNumericAnswer, responseIssue, type NgnContent, type SlotMap } from "@/lib/ngn-core";
import { gradeNgn, scoreNumeric } from "@/lib/scoring";

// Acceptance tests for nclex-spec.md §9 (M5b). §9 L643 writes the key as
// { value: "12.5" } while §6 L398 says every key is a SlotMap; the code takes
// the SlotMap form, so that is what these pass in.

const numeric = (roundTo: "whole" | "tenth" | "hundredth"): NgnContent => ({ format: "numeric", unit: "mL/hr", roundTo });
const exact: SlotMap = { value: ["12.5"] };
const range: SlotMap = { value: ["12.5"], min: ["12"], max: ["13"] };
const earned = (key: SlotMap, raw: string | undefined) => scoreNumeric(key, raw).earned;

describe("scoring a typed number", () => {
  it.each(["12.5", "12.50", " 12.5 "])("AC-M5b-01 (§9 L715) key 12.5: %j is right", (raw) => {
    expect(scoreNumeric(exact, raw)).toEqual({ earned: 1, possible: 1 });
  });

  it.each(["12.4", "125", "12,5", "", undefined])("AC-M5b-01 (§9 L715) key 12.5: %j is wrong", (raw) => {
    expect(scoreNumeric(exact, raw)).toEqual({ earned: 0, possible: 1 });
  });

  it.each([".5", "0.5", "0.50"])("AC-M5b-02 (§9 L647, L716) key 0.5: %j is right", (raw) => {
    expect(earned({ value: ["0.5"] }, raw)).toBe(1);
  });

  it.each([["12", 1], ["13", 1], ["12.46", 1], ["11.9", 0], ["13.1", 0]])(
    "AC-M5b-03 (§9 L716) range 12 to 13: %s earns %i",
    (raw, points) => {
      expect(earned(range, raw)).toBe(points);
    }
  );

  it("AC-M5b-04 (§9 L647-648) an answer not rounded as asked is wrong without a range", () => {
    expect(earned(exact, "12.46")).toBe(0);
    expect(earned(exact, "12.54")).toBe(0);
  });

  it("AC-M5b-05 (§9 L641, L645) the item is graded as one point and keeps the text as typed", () => {
    const item = { content: numeric("tenth"), rule: "zero_one" as const, causeSlot: null, key: exact };
    const graded = gradeNgn(item, { answer: ["12.50"] });
    expect(graded).toMatchObject({ isCorrect: true, points: { earned: 1, possible: 1 }, response: { answer: ["12.50"] } });
    expect(gradeNgn(item, { answer: ["12.4"] })).toMatchObject({ isCorrect: false, points: { earned: 0, possible: 1 } });
    expect(gradeNgn(item, null).points).toEqual({ earned: 0, possible: 1 });
  });
});

describe("reading a typed number", () => {
  it.each([["1234567", 1234567], ["0.1234", 0.1234], [".1234", 0.1234], ["12.", 12], ["0", 0]])(
    "AC-M5b-06 (§9 L653-657) reads %j",
    (raw, value) => {
      expect(parseNumericAnswer(raw)).toBe(value);
    }
  );

  it.each(["12345678", "0.12345", ".", "1.2.3", "-5", "+5", "1e3", "1/2", "Infinity", "0x10", "1 000", ""])(
    "AC-M5b-06 (§9 L653-657) refuses %j",
    (raw) => {
      expect(parseNumericAnswer(raw)).toBeNull();
    }
  );

  const UNREADABLE = ["1,5", "1,500", "12.5 mL", "12.5mL/hr", "twelve"];
  it.each(UNREADABLE)(
    "AC-M5b-07 (§9 L409, L680) %j is refused, never guessed",
    (raw) => {
      expect(parseNumericAnswer(raw)).toBeNull();
      expect(responseIssue(numeric("tenth"), { answer: [raw] })).toEqual(expect.any(String));
    }
  );

  it("AC-M5b-13 (§6 L409) the item is complete only once a valid number is typed", () => {
    expect(isComplete(numeric("tenth"), { answer: ["12.5"] })).toBe(true);
    expect(UNREADABLE.filter((raw) => isComplete(numeric("tenth"), { answer: [raw] }))).toEqual([]);
  });
});

describe("the key", () => {
  const issue = (key: SlotMap, roundTo: "whole" | "tenth" | "hundredth" = "tenth") =>
    keyIssue(numeric(roundTo), "zero_one", null, key);

  it("AC-M5b-08 (§9 L671) accepts a rounded value, alone or inside its range", () => {
    expect(issue(exact)).toBeNull();
    expect(issue(range)).toBeNull();
    // The ends of the range count as inside it.
    expect(issue({ value: ["12.5"], min: ["12.5"], max: ["13"] })).toBeNull();
    expect(issue({ value: ["125"] }, "whole")).toBeNull();
    expect(issue({ value: ["0.25"] }, "hundredth")).toBeNull();
  });

  it.each<[string, SlotMap, "whole" | "tenth" | "hundredth"]>([
    ["no value", {}, "tenth"],
    ["a value that isn't a number", { value: ["12,5"] }, "tenth"],
    ["hundredths where tenths are asked for", { value: ["12.55"] }, "tenth"],
    ["tenths where whole numbers are asked for", { value: ["12.5"] }, "whole"],
    ["thousandths where hundredths are asked for", { value: ["0.125"] }, "hundredth"],
    ["a value below the range", { value: ["11.5"], min: ["12"], max: ["13"] }, "tenth"],
    ["a value above the range", { value: ["13.5"], min: ["12"], max: ["13"] }, "tenth"],
  ])("AC-M5b-08 (§9 L671) refuses %s", (_, key, roundTo) => {
    expect(issue(key, roundTo)).toEqual(expect.any(String));
  });
});

describe("the calculator", () => {
  const show = (...keys: CalculatorKey[]) => calculatorDisplay(keys.reduce(pressKey, CALCULATOR_START));

  it("AC-M5b-09 (§9 L686) adds, subtracts, multiplies and divides", () => {
    expect(Number(show("1", "2", "+", "3", "="))).toBe(15);
    expect(Number(show("1", "2", "-", "3", "="))).toBe(9);
    expect(Number(show("1", "2", "*", "3", "="))).toBe(36);
    expect(Number(show("1", "2", "/", "3", "="))).toBe(4);
    expect(Number(show("1", ".", "5", "*", "2", "="))).toBe(3);
  });

  it("AC-M5b-10 (§9 L692) 0.1 + 0.2 shows 0.3", () => {
    expect(show("0", ".", "1", "+", "0", ".", "2", "=")).toBe("0.3");
  });

  it("AC-M5b-10 (§9 L692) rounds the display to 10 significant digits", () => {
    expect(show("1", "/", "3", "=")).toBe("0.3333333333");
    expect(show("2", "/", "3", "=")).toBe("0.6666666667");
    expect(show("2", "0", "/", "3", "=")).toBe("6.666666667");
  });

  it("AC-M5b-09 (§9 L686) backspace takes off one digit and clear starts again", () => {
    expect(show("1", "2", "back")).toBe("1");
    expect(show("1", "2", "back", "+", "4", "=")).toBe("5");
    expect(show("1", "2", "+", "5", "clear")).toBe("0");
    expect(show("1", "2", "+", "5", "clear", "7", "=")).toBe("7");
  });

  it("AC-M5b-11 (§9 L693) leaves the test's own letter shortcuts alone", () => {
    for (const key of ["a", "b", "c", "d", "e", "f", "g", "h", "t", "A", "F", "T"]) {
      expect(keyFromKeyboard(key), key).toBeNull();
    }
    expect(keyFromKeyboard("7")).toBe("7");
  });

  it("AC-M5b-12 (§9 L689-690) shows on every nclex question and on numeric ones anywhere", () => {
    const matrix: NgnContent = {
      format: "matrix",
      rows: [{ id: "r1", label: "Row" }],
      columns: [{ id: "c1", label: "Yes" }, { id: "c2", label: "No" }],
    };
    expect(hasCalculator("nclex", { ngn: null })).toBe(true);
    expect(hasCalculator("nclex", { ngn: matrix })).toBe(true);
    expect(hasCalculator("standard", { ngn: numeric("tenth") })).toBe(true);
    expect(hasCalculator("standard", { ngn: matrix })).toBe(false);
    expect(hasCalculator("standard", { ngn: null })).toBe(false);
  });
});
