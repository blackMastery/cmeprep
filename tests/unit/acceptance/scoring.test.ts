import { describe, expect, it } from "vitest";
import { answerOutcome, outcomeCounts } from "@/lib/credit-core";
import type { NgnContent, SlotMap } from "@/lib/ngn-core";
import {
  creditPercentage,
  gradeNgn,
  gradeSelection,
  scoreItem,
  scoreTest,
  scoreTutorTest,
  type GradableQuestion,
  type NgnItem,
} from "@/lib/scoring";

// Acceptance tests for nclex-spec.md §5 (M2). Expected values were worked out
// by hand from the spec's rules and case table, before the code was read. If
// one fails, the spec and the code disagree: don't adjust the number to pass.

const ids = (prefix: string, n: number) =>
  Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`);

const choices = (prefix: string, n: number) =>
  ids(prefix, n).map((id) => ({ id, label: `Choice ${id}` }));

const matrix: NgnItem = {
  content: { format: "matrix", rows: choices("r", 4), columns: choices("c", 3) },
  rule: "zero_one",
  causeSlot: null,
  key: { r1: ["c1"], r2: ["c2"], r3: ["c3"], r4: ["c1"] },
};

/** One group with five right answers: picks can produce the spec's 2/5. */
const grouped: NgnItem = {
  content: {
    format: "grouped",
    groups: [{ id: "g1", label: "Findings", choices: choices("f", 8) }],
  },
  rule: "plus_minus",
  causeSlot: null,
  key: { g1: ["f1", "f2", "f3", "f4", "f5"] },
};
const TWO_OF_FIVE: SlotMap = { g1: ["f1", "f2", "f3", "f6"] };

describe("scoring rules", () => {
  it("AC-M2-01 (§5 L183) zero_one: +1 per correct pick, nothing off for a wrong one", () => {
    const key = { a: ["1"], b: ["2"] };
    expect(scoreItem({ rule: "zero_one", key }, { a: ["1"], b: ["9"] })).toEqual({ earned: 1, possible: 2 });
  });

  it("AC-M2-02 (§5 L184) plus_minus: the floor of 0 applies per slot, not to the total", () => {
    const key = { a: ["1", "2"], b: ["3", "4"] };
    // a: 0 − 2 → 0; b: 2. A floor on the total would give 0/4.
    expect(scoreItem({ rule: "plus_minus", key }, { a: ["8", "9"], b: ["3", "4"] })).toEqual({ earned: 2, possible: 4 });
  });

  it("AC-M2-03 (§5 L209) rationale without a usable cause slot is refused", () => {
    const key = { a: ["1"], b: ["2"] };
    expect(() => scoreItem({ rule: "rationale", key }, { a: ["1"] })).toThrow();
    expect(() => scoreItem({ rule: "rationale", key, causeSlot: "z" }, { a: ["1"] })).toThrow();
  });
});

describe("the spec's case table", () => {
  it("AC-M2-04 (§5 L265) key A,B,C,D,G; picks A,B,C,E (+/−) → 2/5", () => {
    expect(gradeSelection("nclex", "mcq_multi", ["A", "B", "C", "E"], ["A", "B", "C", "D", "G"])).toEqual({
      isCorrect: false,
      points: { earned: 2, possible: 5 },
    });
  });

  it("AC-M2-05 (§5 L266) highlight, 10 keyed; 8 right, 1 wrong → 7/10", () => {
    const key = { text: ids("h", 10) };
    expect(scoreItem({ rule: "plus_minus", key }, { text: [...ids("h", 8), "x1"] })).toEqual({ earned: 7, possible: 10 });
  });

  it("AC-M2-06 (§5 L267) matrix, 3 of 4 rows right → 3/4", () => {
    const graded = gradeNgn(matrix, { r1: ["c1"], r2: ["c2"], r3: ["c3"], r4: ["c2"] });
    expect(graded.points).toEqual({ earned: 3, possible: 4 });
    expect(graded.isCorrect).toBe(false);
  });

  it("AC-M2-07 (§5 L268) grouped: 1 right 1 wrong; 2 right; 1 right → 3/6", () => {
    const key = { a: ["1", "2"], b: ["3", "4"], c: ["5", "6"] };
    expect(scoreItem({ rule: "plus_minus", key }, { a: ["1", "9"], b: ["3", "4"], c: ["5"] })).toEqual({ earned: 3, possible: 6 });
  });

  it.each([
    ["all right", { c: ["1"], e1: ["2"], e2: ["3"] }, 2],
    ["one effect right", { c: ["1"], e1: ["2"], e2: ["9"] }, 1],
    ["cause wrong", { c: ["9"], e1: ["2"], e2: ["3"] }, 0],
  ])("AC-M2-08 (§5 L269) three-part rationale, %s", (_, response: SlotMap, earned) => {
    const item = { rule: "rationale" as const, causeSlot: "c", key: { c: ["1"], e1: ["2"], e2: ["3"] } };
    expect(scoreItem(item, response)).toEqual({ earned, possible: 2 });
  });

  it.each([
    ["only the cause", { c: ["1"], e: ["9"] }, 0],
    ["only the effect", { c: ["9"], e: ["2"] }, 0],
    ["both", { c: ["1"], e: ["2"] }, 1],
  ])("AC-M2-09 (§5 L187, L270) two-part rationale, %s right", (_, response: SlotMap, earned) => {
    const item = { rule: "rationale" as const, causeSlot: "c", key: { c: ["1"], e: ["2"] } };
    expect(scoreItem(item, response)).toEqual({ earned, possible: 1 });
  });

  it("AC-M2-10 (§5 L271) bow-tie with one wrong action → 4/5", () => {
    const bowtie: NgnItem = {
      content: {
        format: "bowtie",
        conditions: choices("c", 4),
        actions: choices("a", 5),
        parameters: choices("p", 5),
      } satisfies NgnContent,
      rule: "zero_one",
      causeSlot: null,
      key: { condition: ["c1"], actions: ["a1", "a2"], parameters: ["p1", "p2"] },
    };
    expect(
      gradeNgn(bowtie, { condition: ["c1"], actions: ["a1", "a3"], parameters: ["p1", "p2"] }).points
    ).toEqual({ earned: 4, possible: 5 });
  });

  it("AC-M2-11 (§5 L272) blank → 0 out of possible under every rule", () => {
    const key = { a: ["1", "2"], b: ["3"] };
    expect(scoreItem({ rule: "zero_one", key }, {})).toEqual({ earned: 0, possible: 3 });
    expect(scoreItem({ rule: "plus_minus", key }, {})).toEqual({ earned: 0, possible: 3 });
    expect(scoreItem({ rule: "rationale", key, causeSlot: "b" }, {})).toEqual({ earned: 0, possible: 1 });
    expect(gradeNgn(matrix, null).points).toEqual({ earned: 0, possible: 4 });
  });

  it("AC-M2-12 (§5 L273) standard-profile multi, partly right → incorrect, points null", () => {
    expect(gradeSelection("standard", "mcq_multi", ["A", "B"], ["A", "B", "C"])).toEqual({ isCorrect: false, points: null });
  });

  it("AC-M2-13 (§5 L274) standard exam, one correct MCQ + one 2/5 NGN item → 70%", () => {
    const score = scoreTest(
      [
        { questionId: "q1", type: "mcq_single", correctOptionIds: ["A"] },
        { questionId: "q2", type: "ngn", correctOptionIds: [], ngn: { ...grouped, response: TWO_OF_FIVE } },
      ],
      new Map([["q1", ["A"]]]),
      "standard"
    );
    expect(score.percentage).toBe(70);
    // §1 L40: the partly correct item is not a correct answer.
    expect(score.correct).toBe(1);
    // §5 L239: points stay null on the standard MCQ row.
    expect(score.questions.find((q) => q.questionId === "q1")?.points).toBeNull();
    expect(score.questions.find((q) => q.questionId === "q2")?.points).toEqual({ earned: 2, possible: 5 });
  });
});

describe("the paper score", () => {
  it("AC-M2-14 (§5 L230-236) is the mean credit per question, to one decimal", () => {
    expect(creditPercentage([])).toBe(0);
    expect(creditPercentage([{ earned: 1, possible: 1 }, { earned: 1, possible: 1 }, { earned: 0, possible: 1 }])).toBe(66.7);
    // Equal weight (§1 L39): (0.1 + 1) / 2, not 2 / 11.
    expect(creditPercentage([{ earned: 1, possible: 10 }, { earned: 1, possible: 1 }])).toBe(55);
  });

  const paper: GradableQuestion[] = ["q1", "q2", "q3", "q4"].map((questionId) => ({
    questionId,
    type: "mcq_single",
    correctOptionIds: ["A"],
  }));

  it("AC-M2-15 (§5 L230; SPEC §16) blanks count as 0 in exam mode and are left out in tutor mode", () => {
    const answers = new Map([["q1", ["A"]], ["q2", ["B"]]]);
    expect(scoreTest(paper, answers).percentage).toBe(25);
    expect(scoreTutorTest(paper, answers).percentage).toBe(50);
  });

  it("AC-M2-15 (§5 L230) a blank NGN item follows the same rule", () => {
    const mixed: GradableQuestion[] = [
      paper[0],
      { questionId: "n1", type: "ngn", correctOptionIds: [], ngn: { ...matrix, response: null } },
    ];
    const answers = new Map([["q1", ["A"]]]);
    expect(scoreTest(mixed, answers).percentage).toBe(50);
    expect(scoreTutorTest(mixed, answers).percentage).toBe(100);
  });

  it("AC-M1-05 (§4 L173, §5 L239) a paper with no NGN items gives right ÷ total, as before", () => {
    const answers = new Map([["q1", ["A"]], ["q2", ["A"]], ["q3", ["B"]]]);
    const score = scoreTest(paper, answers);
    expect(score).toMatchObject({ total: 4, correct: 2, answered: 3, unanswered: 1, percentage: 50 });
    expect(score.questions.every((q) => q.points === null)).toBe(true);
  });

  it("AC-M2-16 (§5 L243) under nclex a single-answer question is still 1/1 or 0/1", () => {
    expect(gradeSelection("nclex", "mcq_single", ["A"], ["A"]).isCorrect).toBe(true);
    const score = scoreTest(paper.slice(0, 2), new Map([["q1", ["A"]], ["q2", ["B"]]]), "nclex");
    expect(score.percentage).toBe(50);
  });

  it("AC-M2-17 (§1 L34, L38) the profile only changes select-all-that-apply", () => {
    const multi: GradableQuestion[] = [{ questionId: "m", type: "mcq_multi", correctOptionIds: ["A", "B", "C", "D"] }];
    const answers = new Map([["m", ["A", "B", "C"]]]);
    expect(scoreTest(multi, answers, "nclex").percentage).toBe(75);
    expect(scoreTest(multi, answers, "standard").percentage).toBe(0);

    const ngn: GradableQuestion[] = [
      { questionId: "n", type: "ngn", correctOptionIds: [], ngn: { ...grouped, response: TWO_OF_FIVE } },
    ];
    expect(scoreTest(ngn, new Map(), "standard").percentage).toBe(40);
    expect(scoreTest(ngn, new Map(), "nclex").percentage).toBe(40);
  });

  it("AC-M2-18 (§1 L40, §5 L251) correct means full credit only", () => {
    const right = { r1: ["c1"], r2: ["c2"], r3: ["c3"], r4: ["c1"] };
    expect(gradeNgn(matrix, right).isCorrect).toBe(true);
    // Every right option plus one wrong one is 4/5 under +/−, not correct.
    const over = gradeSelection("nclex", "mcq_multi", ["A", "B", "C", "D", "E", "F"], ["A", "B", "C", "D", "E"]);
    expect(over).toEqual({ isCorrect: false, points: { earned: 4, possible: 5 } });
  });
});

describe("results wording", () => {
  it("AC-M2-19 (§5 L255-256) fully, partly, incorrect and unanswered are counted apart", () => {
    const answers = [
      { isCorrect: true, points: { earned: 5, possible: 5 }, answered: true },
      { isCorrect: false, points: { earned: 2, possible: 5 }, answered: true },
      { isCorrect: false, points: { earned: 0, possible: 5 }, answered: true },
      { isCorrect: false, points: null, answered: true },
      { isCorrect: false, points: { earned: 0, possible: 5 }, answered: false },
    ];
    expect(answers.map(answerOutcome)).toEqual(["correct", "partial", "incorrect", "incorrect", "unanswered"]);
    expect(outcomeCounts(answers)).toMatchObject({ correct: 1, partial: 1, incorrect: 2, unanswered: 1 });
  });
});
