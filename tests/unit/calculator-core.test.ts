import { describe, expect, it } from "vitest";
import {
  CALCULATOR_START,
  calculatorDisplay,
  keyFromKeyboard,
  pressKey,
  type CalculatorKey,
} from "@/lib/calculator-core";

const after = (keys: string) =>
  keys
    .split(" ")
    .reduce((s, k) => pressKey(s, k as CalculatorKey), CALCULATOR_START);
const run = (keys: string) => calculatorDisplay(after(keys));

describe("calculator", () => {
  it.each([
    ["1 0 0 0 / 8 =", "125"],
    ["0 . 1 + 0 . 2 =", "0.3"],
    ["1 / 3 * 3 =", "1"],
    ["2 + 3 * 4 =", "20"],
    ["5 - 8 =", "-3"],
    ["1 / 3 =", "0.3333333333"],
    [". 5 * 2 =", "1"],
  ])("%s shows %s", (keys, shown) => expect(run(keys)).toBe(shown));

  it("shows the running total when an operator is pressed", () => {
    expect(run("2 + 3 *")).toBe("5");
  });

  it("swaps an operator pressed by mistake", () => {
    expect(run("6 * - 2 =")).toBe("4");
  });

  it("ignores equals with no second number", () => {
    expect(run("5 * =")).toBe("5");
  });

  it("starts a new number after a result, or carries on from it", () => {
    expect(run("2 + 3 = 7")).toBe("7");
    expect(run("2 + 3 = 7 + 1 =")).toBe("8");
    expect(run("2 + 3 = * 4 =")).toBe("20");
  });

  it("takes one decimal point and no leading zeros", () => {
    expect(run("1 . 2 . 5")).toBe("1.25");
    expect(run("0 0 7")).toBe("7");
    expect(run(".")).toBe("0.");
  });

  it("deletes typed digits but not a result", () => {
    expect(run("1 2 back")).toBe("1");
    expect(run("1 back back")).toBe("0");
    expect(run("2 + 3 = back")).toBe("5");
  });

  it("stops at ten digits", () => {
    expect(run("1 2 3 4 5 6 7 8 9 0 1")).toBe("1234567890");
  });

  it("reports division by zero and recovers", () => {
    expect(run("5 / 0 =")).toBe("Can't divide by 0");
    expect(run("5 / 0 = + =")).toBe("Can't divide by 0");
    expect(run("5 / 0 = 7")).toBe("7");
    expect(run("5 / 0 = clear")).toBe("0");
    expect(run("0 / 5 =")).toBe("0");
  });

  it("clears everything", () => {
    expect(after("9 + 1 clear")).toEqual(CALCULATOR_START);
  });
});

describe("keyFromKeyboard", () => {
  it("maps digits, operators and editing keys", () => {
    expect(["7", "Enter", "x", "Backspace", "Delete"].map(keyFromKeyboard)).toEqual([
      "7", "=", "*", "back", "clear",
    ]);
  });

  it("leaves the test's own shortcuts alone", () => {
    for (const key of [..."abcdefghtABCDEFGHT", "ArrowRight", "ArrowLeft", "Tab", "constructor"]) {
      expect(keyFromKeyboard(key)).toBeNull();
    }
  });
});
