import { describe, expect, it } from "vitest";
import { answerOutcome, outcomeCounts } from "@/lib/credit-core";

const partial = { isCorrect: false, points: { earned: 2, possible: 5 }, answered: true };
const zero = { isCorrect: false, points: { earned: 0, possible: 5 }, answered: true };
const blank = { isCorrect: false, points: { earned: 0, possible: 5 }, answered: false };
const full = { isCorrect: true, points: { earned: 5, possible: 5 }, answered: true };

describe("answerOutcome", () => {
  it("tells the four outcomes apart", () => {
    expect([full, partial, zero, blank].map(answerOutcome)).toEqual([
      "correct",
      "partial",
      "incorrect",
      "unanswered",
    ]);
  });

  it("doesn't call an unscored question wrong", () => {
    expect(answerOutcome({ isCorrect: false, answered: false, scored: false })).toBe("unscored");
  });

  it("never calls an all-or-nothing answer partly correct", () => {
    expect(answerOutcome({ isCorrect: false, points: null })).toBe("incorrect");
    expect(answerOutcome({ isCorrect: false })).toBe("incorrect");
  });
});

describe("outcomeCounts", () => {
  it("puts every answer in exactly one count", () => {
    expect(outcomeCounts([full, partial, partial, zero, blank])).toEqual({
      correct: 1,
      partial: 2,
      incorrect: 1,
      unanswered: 1,
      unscored: 0,
    });
  });
});
