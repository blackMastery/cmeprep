import { describe, expect, it } from "vitest";
import { isExportable, skippedNote } from "@/lib/admin/export-core";
import { publishBlocker } from "@/lib/admin/publish-gate";
import {
  isAnswered,
  isComplete,
  keyIssue,
  responseIssue,
  type NgnContent,
  type SlotMap,
} from "@/lib/ngn-core";
import { gradeNgn, scoreTest } from "@/lib/scoring";
import { isTranslatable } from "@/lib/translation-core";
import { questionSchema, revealAnswerSchema, saveAnswersSchema } from "@/lib/validation";

// Acceptance tests for nclex-spec.md §6 (M3): what a response and a key may
// contain for each format, and who treats an NGN item as answered, publishable,
// exportable or translatable.

const list = (prefix: string, n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i + 1}`, label: `Choice ${prefix}${i + 1}` }));

const CONTENT = {
  highlight: {
    format: "highlight",
    blocks: [{ segments: [{ text: "Client is " }, { text: "restless", id: "h1" }, { text: " and " }, { text: "warm", id: "h2" }] }],
  },
  matrix: { format: "matrix", rows: list("r", 2), columns: list("c", 3) },
  dropdown: {
    format: "dropdown",
    template: "The client has [1] and is at risk for [2].",
    slots: [{ id: "s1", choices: list("a", 3) }, { id: "s2", choices: list("b", 3) }],
  },
  dragdrop: {
    format: "dragdrop",
    template: "Give [1] and [2].",
    banks: [{ id: "k1", label: "Words", choices: list("w", 4) }],
    slots: [{ id: "s1", bankId: "k1" }, { id: "s2", bankId: "k1" }],
  },
  grouped: {
    format: "grouped",
    groups: [
      { id: "g1", label: "Respiratory", choices: list("x", 3) },
      { id: "g2", label: "Cardiac", choices: list("y", 3) },
    ],
  },
  bowtie: { format: "bowtie", conditions: list("c", 4), actions: list("a", 5), parameters: list("p", 5) },
  numeric: { format: "numeric", unit: "mL/hr", roundTo: "tenth" },
} satisfies Record<string, NgnContent>;

type Format = keyof typeof CONTENT;

/** A complete, allowed response for each format (§6 L401-409). */
const FULL: Record<Format, SlotMap> = {
  highlight: { text: ["h1"] },
  matrix: { r1: ["c1"], r2: ["c1"] },
  dropdown: { s1: ["a1"], s2: ["b2"] },
  dragdrop: { s1: ["w1"], s2: ["w2"] },
  grouped: { g1: ["x1", "x2"], g2: ["y1"] },
  bowtie: { condition: ["c1"], actions: ["a1", "a2"], parameters: ["p1", "p2"] },
  numeric: { answer: ["12.5"] },
};

const formats = Object.keys(CONTENT) as Format[];

describe("responses", () => {
  it.each(formats)("AC-M3-01 (§6 L401-409) %s: a full response is allowed and complete", (f) => {
    expect(responseIssue(CONTENT[f], FULL[f])).toBeNull();
    expect(isComplete(CONTENT[f], FULL[f])).toBe(true);
  });

  it.each<[Format, string, SlotMap]>([
    ["matrix", "one row left", { r1: ["c1"] }],
    ["dropdown", "one blank left", { s1: ["a1"] }],
    ["dragdrop", "one blank left", { s2: ["w1"] }],
    ["grouped", "one group left", { g1: ["x1", "x2", "x3"] }],
    ["bowtie", "four of five placed", { condition: ["c1"], actions: ["a1"], parameters: ["p1", "p2"] }],
  ])("AC-M3-02 (§6 L401-409) %s with %s can be saved but isn't complete", (f, _, response) => {
    // Autosave sends half-finished answers, so these must not be refused.
    expect(responseIssue(CONTENT[f], response)).toBeNull();
    expect(isComplete(CONTENT[f], response)).toBe(false);
  });

  it.each(formats)("AC-M3-02 (§6 L401-409) %s: a blank isn't complete", (f) => {
    expect(isComplete(CONTENT[f], null)).toBe(false);
    expect(isComplete(CONTENT[f], {})).toBe(false);
  });

  it.each<[Format, string, SlotMap]>([
    ["matrix", "two columns in one row", { r1: ["c1", "c2"] }],
    ["dropdown", "two choices in one blank", { s1: ["a1", "a2"] }],
    ["dragdrop", "two choices in one blank", { s1: ["w1", "w2"] }],
    ["bowtie", "two conditions", { condition: ["c1", "c2"] }],
    ["bowtie", "three actions", { actions: ["a1", "a2", "a3"] }],
    ["bowtie", "three parameters", { parameters: ["p1", "p2", "p3"] }],
    ["numeric", "two numbers", { answer: ["1", "2"] }],
  ])("AC-M3-03 (§6 L411, L462) %s: %s is too many picks", (f, _, response) => {
    expect(responseIssue(CONTENT[f], response)).toEqual(expect.any(String));
  });

  it("AC-M3-04 (§6 L406) drag and drop: one choice can't fill two blanks", () => {
    expect(responseIssue(CONTENT.dragdrop, { s1: ["w1"], s2: ["w1"] })).toEqual(expect.any(String));
  });

  it.each(formats)("AC-M3-05 (§6 L411) %s: an unknown slot is rejected", (f) => {
    expect(responseIssue(CONTENT[f], { ...FULL[f], zz: ["h1"] })).toEqual(expect.any(String));
  });

  it.each<[Format, SlotMap]>([
    ["highlight", { text: ["h9"] }],
    ["matrix", { r1: ["c9"] }],
    ["dropdown", { s1: ["b1"] }], // real, but it belongs to the other blank
    ["dragdrop", { s1: ["w9"] }],
    ["grouped", { g1: ["y1"] }], // real, but in the other group
    ["bowtie", { actions: ["p1"] }], // real, but a parameter
  ])("AC-M3-05 (§6 L411) %s: a choice that slot doesn't offer is rejected", (f, response) => {
    expect(responseIssue(CONTENT[f], response)).toEqual(expect.any(String));
  });

  it.each<[Format, SlotMap]>([
    ["highlight", { text: ["h1", "h1"] }],
    ["grouped", { g1: ["x1", "x1"] }],
    ["bowtie", { actions: ["a1", "a1"] }],
  ])("AC-M3-05 (§6 L411) %s: a duplicate pick is rejected", (f, response) => {
    expect(responseIssue(CONTENT[f], response)).toEqual(expect.any(String));
  });
});

describe("invalid stored responses", () => {
  const item = {
    content: CONTENT.matrix,
    rule: "zero_one" as const,
    causeSlot: null,
    key: { r1: ["c1"], r2: ["c2"] },
  };

  it("AC-M3-06 (§5 L196, §6 L413) an over-picked answer scores as blank, not full marks", () => {
    const graded = gradeNgn(item, { r1: ["c1", "c2", "c3"], r2: ["c1", "c2", "c3"] });
    expect(graded.points).toEqual({ earned: 0, possible: 2 });
    expect(graded.isCorrect).toBe(false);
    // Reported so the caller can log it.
    expect(graded.issue).toEqual(expect.any(String));
  });

  it("AC-M3-06 (§6 L413-414) one bad response never fails the rest of the paper", () => {
    const score = scoreTest(
      [
        { questionId: "bad", type: "ngn", correctOptionIds: [], ngn: { ...item, response: { nope: ["c1"] } } },
        { questionId: "ok", type: "mcq_single", correctOptionIds: ["A"] },
      ],
      new Map([["ok", ["A"]]])
    );
    expect(score.total).toBe(2);
    expect(score.percentage).toBe(50);
  });
});

describe("answer keys", () => {
  const KEY = { ...FULL, numeric: { value: ["12.5"] } };
  const RULE = { highlight: "plus_minus", grouped: "plus_minus" } as const;
  const ruleFor = (f: Format) => (f in RULE ? RULE[f as keyof typeof RULE] : "zero_one");

  it.each(formats)("AC-M3-07 (§6 L416) %s: a complete key passes", (f) => {
    expect(keyIssue(CONTENT[f], ruleFor(f), null, KEY[f])).toBeNull();
  });

  it.each<[Format, string, SlotMap]>([
    ["highlight", "nothing keyed", { text: [] }],
    ["matrix", "a row with no key", { r1: ["c1"] }],
    ["matrix", "two answers for a row", { r1: ["c1", "c2"], r2: ["c1"] }],
    ["dropdown", "a blank with no key", { s1: ["a1"] }],
    ["dropdown", "a choice from the other blank", { s1: ["b1"], s2: ["b1"] }],
    ["dragdrop", "a blank with no key", { s1: ["w1"] }],
    ["grouped", "a group with no key", { g1: ["x1"] }],
    ["bowtie", "only one action", { condition: ["c1"], actions: ["a1"], parameters: ["p1", "p2"] }],
    ["bowtie", "three parameters", { condition: ["c1"], actions: ["a1", "a2"], parameters: ["p1", "p2", "p3"] }],
    ["bowtie", "no condition", { actions: ["a1", "a2"], parameters: ["p1", "p2"] }],
  ])("AC-M3-07 (§6 L416) %s: %s is refused", (f, _, key) => {
    expect(keyIssue(CONTENT[f], ruleFor(f), null, key)).toEqual(expect.any(String));
  });

  it("AC-M3-08 (§5 L185, §6 L342) a rationale item needs a real cause slot", () => {
    expect(keyIssue(CONTENT.dropdown, "rationale", "s1", FULL.dropdown)).toBeNull();
    expect(keyIssue(CONTENT.dropdown, "rationale", null, FULL.dropdown)).toEqual(expect.any(String));
    expect(keyIssue(CONTENT.dropdown, "rationale", "zz", FULL.dropdown)).toEqual(expect.any(String));
    // …and only a rationale item has one.
    expect(keyIssue(CONTENT.dropdown, "zero_one", "s1", FULL.dropdown)).toEqual(expect.any(String));
  });
});

describe("answers sent to the server", () => {
  const questionId = "11111111-1111-4111-8111-111111111111";
  const optionId = "22222222-2222-4222-8222-222222222222";
  const reveal = (body: object) => revealAnswerSchema.safeParse({ questionId, ...body }).success;
  const save = (response: SlotMap) =>
    saveAnswersSchema.safeParse({ answers: [{ questionId, selectedOptionIds: [], response }] }).success;
  const slots = (n: number): SlotMap => Object.fromEntries(list("r", n).map((s) => [s.id, ["c1"]]));
  const picks = (n: number): SlotMap => ({ text: list("h", n).map((p) => p.id) });

  it("AC-M3-09 (§6 L423) at most 20 slots, on save and on reveal", () => {
    expect([save(slots(20)), save(slots(21))]).toEqual([true, false]);
    expect([reveal({ response: slots(20) }), reveal({ response: slots(21) })]).toEqual([true, false]);
  });

  it("AC-M3-09 (§6 L423) at most 30 picks in a slot, on save and on reveal", () => {
    expect([save(picks(30)), save(picks(31))]).toEqual([true, false]);
    expect([reveal({ response: picks(30) }), reveal({ response: picks(31) })]).toEqual([true, false]);
  });

  it("AC-M3-10 (§6 L423) reveal takes exactly one of response and selectedOptionIds", () => {
    expect(reveal({ response: { r1: ["c1"] } })).toBe(true);
    expect(reveal({ selectedOptionIds: [optionId] })).toBe(true);
    expect(reveal({ selectedOptionIds: [optionId], response: { r1: ["c1"] } })).toBe(false);
    expect(reveal({})).toBe(false);
  });

  it("AC-M3-11 (§6 L425) one autosave batch can carry both kinds of answer", () => {
    const parsed = saveAnswersSchema.safeParse({
      answers: [
        { questionId, selectedOptionIds: [], response: { answer: ["12.5"] } },
        { questionId: optionId, selectedOptionIds: [optionId] },
      ],
    });
    expect(parsed.success).toBe(true);
    expect(parsed.data?.answers[0].response).toEqual({ answer: ["12.5"] });
    expect(parsed.data?.answers[1].selectedOptionIds).toEqual([optionId]);
  });
});

describe("who treats an NGN item differently", () => {
  it("AC-M3-12 (§6 L427, L433) answered means the response isn't empty", () => {
    const ngn = { type: "ngn" };
    expect(isAnswered(ngn, { selected: [], response: { r1: ["c1"] } })).toBe(true);
    expect(isAnswered(ngn, { selected: [], response: {} })).toBe(false);
    expect(isAnswered(ngn, { selected: [], response: { r1: [] } })).toBe(false);
    expect(isAnswered(ngn, { selected: [], response: null })).toBe(false);
    expect(isAnswered({ type: "mcq_single" }, { selected: ["a"] })).toBe(true);
    expect(isAnswered({ type: "mcq_single" }, { selected: [] })).toBe(false);
    expect(isAnswered(ngn, undefined)).toBe(false);
  });

  it("AC-M3-13 (§6 L428) publishing needs a version with a valid key, not options", () => {
    const base = { type: "ngn" as const, image_path: null, optionCount: 0, correctCount: 0, hasModelAnswer: false };
    const version = {
      format: "matrix",
      scoring_rule: "zero_one" as const,
      cause_slot: null,
      content: CONTENT.matrix,
      answer_key: { r1: ["c1"], r2: ["c2"] },
    };
    expect(publishBlocker({ ...base, ngn: version })).toBeNull();
    expect(publishBlocker({ ...base, ngn: null })).toEqual(expect.any(String));
    expect(publishBlocker({ ...base, ngn: { ...version, answer_key: { r1: ["c1"] } } })).toEqual(expect.any(String));
    expect(publishBlocker({ ...base, ngn: { ...version, answer_key: null } })).toEqual(expect.any(String));
    // Options don't make up for a missing version.
    expect(publishBlocker({ ...base, optionCount: 4, correctCount: 1, ngn: null })).toEqual(expect.any(String));
  });

  it("AC-M3-14 (§6 L423) the question form accepts an NGN item with no options", () => {
    const base = {
      subjectId: "11111111-1111-4111-8111-111111111111",
      type: "ngn",
      difficulty: "medium",
      stem: "For each finding, choose a column.",
      explanation: "Because the findings say so.",
    };
    expect(questionSchema.safeParse({ ...base, options: [] }).success).toBe(true);
    // An ordinary question still needs its options.
    expect(questionSchema.safeParse({ ...base, type: "mcq_single", options: [] }).success).toBe(false);
  });

  it("AC-M3-15 (§6 L429) the export leaves NGN rows out and says how many", () => {
    expect(isExportable({ type: "ngn", case_id: null })).toBe(false);
    expect(isExportable({ type: "mcq_multi", case_id: null })).toBe(true);
    expect(skippedNote(18)).toContain("18");
  });

  it("AC-M3-16 (§6 L430) NGN and case items can't be translated", () => {
    expect(isTranslatable({ type: "ngn", case_id: null })).toBe(false);
    expect(isTranslatable({ type: "mcq_multi", case_id: "case-1" })).toBe(false);
    expect(isTranslatable({ type: "mcq_multi", case_id: null })).toBe(true);
  });
});
