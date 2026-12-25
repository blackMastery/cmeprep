import { describe, expect, it } from "vitest";
import {
  calculateStreak,
  correctOptionsInTest,
  creditPercentage,
  gradeNgn,
  gradeSelection,
  isSelectionCorrect,
  scoreItem,
  scoreOsceOutcomes,
  scoreTest,
  scoreTutorTest,
  shuffle,
  type NgnItem,
} from "@/lib/scoring";

describe("correctOptionsInTest", () => {
  it("keeps correct options that the test froze", () => {
    expect(correctOptionsInTest(["a"], ["a", "b", "c"])).toEqual(["a"]);
  });

  it("drops a correct option added after the test was built", () => {
    // Admin added 'd' and marked it correct while the test was in flight.
    // The student never saw it, so it must not affect their score.
    expect(correctOptionsInTest(["a", "d"], ["a", "b", "c"])).toEqual(["a"]);
  });

  it("drops a retired correct option, which keeps is_correct = true", () => {
    expect(correctOptionsInTest(["a", "x"], ["a", "b"])).toEqual(["a"]);
  });

  it("returns empty when no correct option was on the paper", () => {
    expect(correctOptionsInTest(["z"], ["a", "b"])).toEqual([]);
  });

  it("handles an empty frozen set", () => {
    expect(correctOptionsInTest(["a"], [])).toEqual([]);
  });

  it("preserves multi-answer sets intact when all were frozen", () => {
    expect(correctOptionsInTest(["a", "c"], ["a", "b", "c"])).toEqual(["a", "c"]);
  });
});

describe("isSelectionCorrect", () => {
  it("accepts a matching single answer", () => {
    expect(isSelectionCorrect(["a"], ["a"])).toBe(true);
  });

  it("rejects a wrong single answer", () => {
    expect(isSelectionCorrect(["b"], ["a"])).toBe(false);
  });

  it("treats an empty selection as incorrect", () => {
    expect(isSelectionCorrect([], ["a"])).toBe(false);
  });

  it("accepts a multi-answer set regardless of order", () => {
    expect(isSelectionCorrect(["c", "a", "b"], ["a", "b", "c"])).toBe(true);
  });

  it("rejects a partially correct multi-answer set (all-or-nothing)", () => {
    expect(isSelectionCorrect(["a", "b"], ["a", "b", "c"])).toBe(false);
  });

  it("rejects a superset selection", () => {
    expect(isSelectionCorrect(["a", "b", "c"], ["a", "b"])).toBe(false);
  });

  it("ignores duplicate selections", () => {
    expect(isSelectionCorrect(["a", "a"], ["a"])).toBe(true);
  });
});

describe("scoreTest", () => {
  const questions = [
    { questionId: "q1", correctOptionIds: ["a"] },
    { questionId: "q2", correctOptionIds: ["a", "b"] },
    { questionId: "q3", correctOptionIds: ["c"] },
    { questionId: "q4", correctOptionIds: ["d"] },
  ];

  it("scores a mixed test correctly", () => {
    const answers = new Map<string, string[]>([
      ["q1", ["a"]], // correct
      ["q2", ["a"]], // partial -> incorrect
      ["q3", ["b"]], // wrong
      // q4 unanswered
    ]);

    const result = scoreTest(questions, answers);

    expect(result.total).toBe(4);
    expect(result.correct).toBe(1);
    expect(result.answered).toBe(3);
    expect(result.unanswered).toBe(1);
    expect(result.percentage).toBe(25);
  });

  it("marks unanswered questions as incorrect but not answered", () => {
    const result = scoreTest(questions, new Map());
    expect(result.correct).toBe(0);
    expect(result.answered).toBe(0);
    expect(result.unanswered).toBe(4);
    expect(result.percentage).toBe(0);
    expect(result.questions.every((q) => !q.isCorrect && !q.answered)).toBe(true);
  });

  it("awards 100% for a perfect test", () => {
    const answers = new Map<string, string[]>([
      ["q1", ["a"]],
      ["q2", ["b", "a"]],
      ["q3", ["c"]],
      ["q4", ["d"]],
    ]);
    expect(scoreTest(questions, answers).percentage).toBe(100);
  });

  it("rounds percentage to one decimal", () => {
    // 2 of 3 correct = 66.666… -> 66.7
    const three = [
      { questionId: "q1", correctOptionIds: ["a"] },
      { questionId: "q2", correctOptionIds: ["a"] },
      { questionId: "q3", correctOptionIds: ["a"] },
    ];
    const answers = new Map<string, string[]>([
      ["q1", ["a"]],
      ["q2", ["a"]],
      ["q3", ["z"]],
    ]);
    expect(scoreTest(three, answers).percentage).toBe(66.7);
  });

  it("handles an empty test without dividing by zero", () => {
    expect(scoreTest([], new Map()).percentage).toBe(0);
  });
});

describe("scoreTutorTest", () => {
  const questions = [
    { questionId: "q1", correctOptionIds: ["a"] },
    { questionId: "q2", correctOptionIds: ["a", "b"] },
    { questionId: "q3", correctOptionIds: ["c"] },
    { questionId: "q4", correctOptionIds: ["d"] },
  ];

  it("computes percentage over answered questions only", () => {
    const answers = new Map<string, string[]>([
      ["q1", ["a"]], // correct
      ["q2", ["a"]], // partial -> incorrect
      // q3, q4 unanswered — excluded from the denominator
    ]);
    const result = scoreTutorTest(questions, answers);
    expect(result.correct).toBe(1);
    expect(result.answered).toBe(2);
    expect(result.unanswered).toBe(2);
    expect(result.percentage).toBe(50);
  });

  it("scores 0 when nothing was answered", () => {
    expect(scoreTutorTest(questions, new Map()).percentage).toBe(0);
  });

  it("matches exam scoring when everything was answered", () => {
    const answers = new Map<string, string[]>([
      ["q1", ["a"]],
      ["q2", ["b", "a"]],
      ["q3", ["z"]],
      ["q4", ["d"]],
    ]);
    expect(scoreTutorTest(questions, answers).percentage).toBe(
      scoreTest(questions, answers).percentage
    );
  });

  it("keeps multi-correct all-or-nothing and rounds to one decimal", () => {
    // 2 of 3 answered correct = 66.666… -> 66.7; the unanswered q4 is ignored.
    const answers = new Map<string, string[]>([
      ["q1", ["a"]],
      ["q2", ["a", "b"]],
      ["q3", ["b"]],
    ]);
    expect(scoreTutorTest(questions, answers).percentage).toBe(66.7);
  });
});

describe("scoreOsceOutcomes", () => {
  it("uses the tutor denominator: correct over GRADED, not total", () => {
    const result = scoreOsceOutcomes(5, [
      { isCorrect: true },
      { isCorrect: true },
      { isCorrect: false },
    ]);
    expect(result.total).toBe(5);
    expect(result.correct).toBe(2);
    expect(result.answered).toBe(3);
    expect(result.unanswered).toBe(2);
    expect(result.percentage).toBe(66.7);
  });

  it("scores 0 with nothing graded, never NaN", () => {
    const result = scoreOsceOutcomes(4, []);
    expect(result.percentage).toBe(0);
    expect(result.answered).toBe(0);
    expect(result.unanswered).toBe(4);
  });

  it("returns no per-question rows — finalize must never write OSCE attempts", () => {
    expect(scoreOsceOutcomes(2, [{ isCorrect: true }]).questions).toEqual([]);
  });
});

describe("calculateStreak", () => {
  it("returns 0 with no activity", () => {
    expect(calculateStreak([], "2026-07-18")).toBe(0);
  });

  it("counts consecutive days ending today", () => {
    const days = ["2026-07-18", "2026-07-17", "2026-07-16"];
    expect(calculateStreak(days, "2026-07-18")).toBe(3);
  });

  it("keeps the streak alive when today has no activity yet", () => {
    const days = ["2026-07-17", "2026-07-16"];
    expect(calculateStreak(days, "2026-07-18")).toBe(2);
  });

  it("breaks the streak after a missed day", () => {
    const days = ["2026-07-18", "2026-07-16", "2026-07-15"];
    expect(calculateStreak(days, "2026-07-18")).toBe(1);
  });

  it("returns 0 when the last activity is older than yesterday", () => {
    expect(calculateStreak(["2026-07-10"], "2026-07-18")).toBe(0);
  });

  it("handles month boundaries", () => {
    const days = ["2026-08-01", "2026-07-31", "2026-07-30"];
    expect(calculateStreak(days, "2026-08-01")).toBe(3);
  });
});

describe("shuffle", () => {
  it("preserves every element", () => {
    const input = ["a", "b", "c", "d", "e"];
    const out = shuffle(input);
    expect(out).toHaveLength(input.length);
    expect([...out].sort()).toEqual([...input].sort());
  });

  it("does not mutate the input", () => {
    const input = ["a", "b", "c"];
    shuffle(input);
    expect(input).toEqual(["a", "b", "c"]);
  });
});

describe("scoreItem", () => {
  const points = (earned: number, possible: number) => ({ earned, possible });

  it("plus_minus: takes a point off for each wrong pick", () => {
    const key = { options: ["A", "B", "C", "D", "G"] };
    expect(
      scoreItem({ rule: "plus_minus", key }, { options: ["A", "B", "C", "E"] })
    ).toEqual(points(2, 5));

    const text = Array.from({ length: 10 }, (_, i) => `s${i}`);
    expect(
      scoreItem(
        { rule: "plus_minus", key: { text } },
        { text: [...text.slice(0, 8), "wrong"] }
      )
    ).toEqual(points(7, 10));
  });

  it("plus_minus: floors at zero per slot, so one group can't sink another", () => {
    const key = { g1: ["a", "b"], g2: ["c", "d"], g3: ["e", "f"] };
    expect(
      scoreItem(
        { rule: "plus_minus", key },
        { g1: ["a", "x"], g2: ["c", "d"], g3: ["e"] }
      )
    ).toEqual(points(3, 6));
    expect(
      scoreItem({ rule: "plus_minus", key }, { g1: ["x", "y"], g2: ["c"] })
    ).toEqual(points(1, 6));
  });

  it("plus_minus: counts a repeated pick once", () => {
    expect(
      scoreItem(
        { rule: "plus_minus", key: { options: ["A", "B"] } },
        { options: ["A", "A"] }
      )
    ).toEqual(points(1, 2));
  });

  it("zero_one: wrong picks cost nothing", () => {
    expect(
      scoreItem(
        {
          rule: "zero_one",
          key: { r1: ["x"], r2: ["y"], r3: ["x"], r4: ["y"] },
        },
        { r1: ["x"], r2: ["y"], r3: ["x"], r4: ["x"] }
      )
    ).toEqual(points(3, 4));
    expect(
      scoreItem(
        {
          rule: "zero_one",
          key: { condition: ["c"], actions: ["a1", "a2"], parameters: ["p1", "p2"] },
        },
        { condition: ["c"], actions: ["a1", "a9"], parameters: ["p1", "p2"] }
      )
    ).toEqual(points(4, 5));
  });

  it("rationale: effects count only when the cause is right", () => {
    const three = {
      rule: "rationale" as const,
      key: { cause: ["c"], e1: ["x"], e2: ["y"] },
      causeSlot: "cause",
    };
    expect(scoreItem(three, { cause: ["c"], e1: ["x"], e2: ["y"] })).toEqual(points(2, 2));
    expect(scoreItem(three, { cause: ["c"], e1: ["x"], e2: ["z"] })).toEqual(points(1, 2));
    expect(scoreItem(three, { cause: ["z"], e1: ["x"], e2: ["y"] })).toEqual(points(0, 2));

    const two = { ...three, key: { cause: ["c"], e1: ["x"] } };
    expect(scoreItem(two, { cause: ["c"], e1: ["z"] })).toEqual(points(0, 1));
    expect(scoreItem(two, { cause: ["z"], e1: ["x"] })).toEqual(points(0, 1));
  });

  it("rationale: refuses an item with no cause slot", () => {
    expect(() => scoreItem({ rule: "rationale", key: { a: ["x"] } }, {})).toThrow();
  });

  it("scores a blank as zero of what was possible", () => {
    expect(scoreItem({ rule: "plus_minus", key: { options: ["A", "B"] } }, {})).toEqual(
      points(0, 2)
    );
  });
});

describe("creditPercentage", () => {
  it("weighs every question the same, whatever its points", () => {
    expect(
      creditPercentage([
        { earned: 1, possible: 1 },
        { earned: 2, possible: 5 },
      ])
    ).toBe(70);
  });

  it("is 0, not NaN, for an empty paper", () => {
    expect(creditPercentage([])).toBe(0);
  });
});

describe("gradeSelection", () => {
  it("standard profile: partly right is incorrect, with no points", () => {
    expect(gradeSelection("standard", "mcq_multi", ["a"], ["a", "b"])).toEqual({
      isCorrect: false,
      points: null,
    });
  });

  it("nclex profile: select-all earns partial credit", () => {
    expect(gradeSelection("nclex", "mcq_multi", ["a"], ["a", "b"])).toEqual({
      isCorrect: false,
      points: { earned: 1, possible: 2 },
    });
    expect(gradeSelection("nclex", "mcq_multi", ["b", "a"], ["a", "b"])).toEqual({
      isCorrect: true,
      points: { earned: 2, possible: 2 },
    });
  });

  it("nclex profile: picking everything is not full credit", () => {
    expect(
      gradeSelection("nclex", "mcq_multi", ["a", "b", "c"], ["a", "b"])
    ).toEqual({ isCorrect: false, points: { earned: 1, possible: 2 } });
  });

  it("nclex profile: over-picking a single answer earns nothing", () => {
    expect(gradeSelection("nclex", "mcq_single", ["a", "b"], ["a"])).toEqual({
      isCorrect: false,
      points: { earned: 0, possible: 1 },
    });
  });

  it("never yields 0 possible points when no key is on the paper", () => {
    expect(gradeSelection("nclex", "mcq_multi", ["a"], [])).toEqual({
      isCorrect: false,
      points: null,
    });
  });
});

describe("scoring a paper under the nclex profile", () => {
  const questions = [
    { questionId: "q1", type: "mcq_single" as const, correctOptionIds: ["a"] },
    { questionId: "q2", type: "mcq_multi" as const, correctOptionIds: ["a", "b"] },
    { questionId: "q3", type: "mcq_multi" as const, correctOptionIds: ["c", "d"] },
  ];
  const answers = new Map([
    ["q1", ["a"]],
    ["q2", ["a"]],
  ]);

  it("exam mode counts a blank as zero credit", () => {
    const result = scoreTest(questions, answers, "nclex");
    expect(result.percentage).toBe(50); // (1 + 0.5 + 0) / 3
    expect(result.correct).toBe(1);
    expect(result.questions[2].points).toEqual({ earned: 0, possible: 2 });
  });

  it("tutor mode leaves the blank out", () => {
    expect(scoreTutorTest(questions, answers, "nclex").percentage).toBe(75);
  });

  it("the same answers under the standard profile score as they always have", () => {
    const result = scoreTest(questions, answers);
    expect(result.percentage).toBe(33.3);
    expect(result.questions.every((q) => q.points === null)).toBe(true);
  });
});

describe("standard-profile percentages", () => {
  it("match the original correct/total formula for every paper size", () => {
    for (let total = 1; total <= 60; total++) {
      for (let correct = 0; correct <= total; correct++) {
        const questions = Array.from({ length: total }, (_, i) => ({
          questionId: `q${i}`,
          correctOptionIds: ["a"],
        }));
        const answers = new Map(
          questions.map((q, i) => [q.questionId, [i < correct ? "a" : "b"]])
        );
        expect(scoreTest(questions, answers).percentage).toBe(
          Math.round((correct / total) * 1000) / 10
        );
      }
    }
  });
});

describe("NGN items", () => {
  const list = (...ids: string[]) => ids.map((id) => ({ id, label: id }));
  const matrix: NgnItem = {
    content: { format: "matrix", rows: list("r1", "r2"), columns: list("c1", "c2") },
    rule: "zero_one",
    causeSlot: null,
    key: { r1: ["c1"], r2: ["c2"] },
  };

  it("grades full, partial and blank", () => {
    expect(gradeNgn(matrix, { r1: ["c1"], r2: ["c2"] })).toMatchObject({
      isCorrect: true,
      points: { earned: 2, possible: 2 },
    });
    expect(gradeNgn(matrix, { r1: ["c1"], r2: ["c1"] })).toMatchObject({
      isCorrect: false,
      points: { earned: 1, possible: 2 },
    });
    expect(gradeNgn(matrix, null)).toEqual({
      isCorrect: false,
      points: { earned: 0, possible: 2 },
      response: null,
      issue: null,
    });
  });

  it.each([scoreTest, scoreTutorTest])("leaves an unreadable item out of the score", (score) => {
    const result = score(
      [
        { questionId: "n1", type: "ngn", correctOptionIds: [] },
        { questionId: "q1", type: "mcq_single", correctOptionIds: ["a"] },
      ],
      new Map([["n1", []], ["q1", ["a"]]])
    );
    expect(result).toMatchObject({ total: 1, correct: 1, percentage: 100 });
    // No row for it either: an attempt would record a verdict for good.
    expect(result.questions.map((q) => q.questionId)).toEqual(["q1"]);
  });

  it("scores an over-picked response as blank and says why", () => {
    const graded = gradeNgn(matrix, { r1: ["c1", "c2"], r2: ["c1", "c2"] });
    expect(graded).toMatchObject({
      isCorrect: false,
      points: { earned: 0, possible: 2 },
      response: null,
    });
    expect(graded.issue).toMatch(/Too many/);
  });

  // Decided 2026-12-24: NGN formats earn partial credit in any exam.
  it("earns partial credit even on a standard-profile paper", () => {
    const score = scoreTest(
      [
        { questionId: "n1", type: "ngn", correctOptionIds: [], ngn: { ...matrix, response: { r1: ["c1"] } } },
        { questionId: "q1", type: "mcq_multi", correctOptionIds: ["a", "b"] },
      ],
      new Map([["q1", ["a"]]]),
      "standard"
    );
    expect(score.percentage).toBe(25); // (1/2 + 0) / 2
    expect(score.answered).toBe(2);
    expect(score.questions[0]).toMatchObject({
      points: { earned: 1, possible: 2 },
      response: { r1: ["c1"] },
      selectedOptionIds: [],
    });
    expect(score.questions[1].points).toBeNull();
  });

  it("leaves a blank out of a tutor score but counts it in an exam", () => {
    const questions = [
      { questionId: "n1", type: "ngn" as const, correctOptionIds: [], ngn: { ...matrix, response: matrix.key } },
      { questionId: "n2", type: "ngn" as const, correctOptionIds: [], ngn: { ...matrix, response: null } },
    ];
    expect(scoreTutorTest(questions, new Map()).percentage).toBe(100);
    expect(scoreTest(questions, new Map()).percentage).toBe(50);
  });

  it("gives an item whose key is unreadable no credit instead of crashing", () => {
    const score = scoreTest(
      [{ questionId: "n1", type: "ngn", correctOptionIds: [] }],
      new Map(),
      "nclex"
    );
    expect(score).toMatchObject({ percentage: 0, correct: 0, answered: 0 });
  });
});
