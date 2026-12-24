import { describe, expect, it } from "vitest";
import {
  hasResponse,
  isAnswered,
  isComplete,
  keyIssue,
  ngnContentSchema,
  parseSlotMap,
  placeChoice,
  removeChoice,
  responseIssue,
  slotSpecs,
  templateParts,
  type NgnContent,
  type NgnContentOf,
  type ScoringRule,
  type SlotMap,
} from "@/lib/ngn-core";

const list = (...ids: string[]) => ids.map((id) => ({ id, label: `Label ${id}` }));

const highlight: NgnContentOf<"highlight"> = {
  format: "highlight",
  blocks: [
    { segments: [{ text: "Client is " }, { text: "confused", id: "h1" }, { text: " and " }] },
    { segments: [{ text: "febrile", id: "h2" }, { text: "calm", id: "h3" }] },
  ],
};
const matrix: NgnContentOf<"matrix"> = {
  format: "matrix",
  rows: list("r1", "r2"),
  columns: list("c1", "c2"),
};
const dropdown: NgnContentOf<"dropdown"> = {
  format: "dropdown",
  template: "Give [1] because of [2].",
  slots: [
    { id: "s1", choices: list("a1", "a2") },
    { id: "s2", choices: list("b1", "b2") },
  ],
};
const dragdrop: NgnContentOf<"dragdrop"> = {
  format: "dragdrop",
  template: "First [1], then [2].",
  banks: [{ id: "k1", label: "", choices: list("d1", "d2", "d3") }],
  slots: [
    { id: "s1", bankId: "k1" },
    { id: "s2", bankId: "k1" },
  ],
};
const grouped: NgnContentOf<"grouped"> = {
  format: "grouped",
  groups: [
    { id: "g1", label: "Lungs", choices: list("x1", "x2") },
    { id: "g2", label: "Heart", choices: list("y1", "y2") },
  ],
};
const bowtie: NgnContentOf<"bowtie"> = {
  format: "bowtie",
  conditions: list("n1", "n2"),
  actions: list("t1", "t2", "t3"),
  parameters: list("p1", "p2", "p3"),
};

type Case = { content: NgnContent; answer: SlotMap; rule: ScoringRule };
/** Per format: the item, a complete legal answer, and its rule. */
const cases: Case[] = [
  { content: highlight, answer: { text: ["h1"] }, rule: "plus_minus" },
  { content: matrix, answer: { r1: ["c1"], r2: ["c1"] }, rule: "zero_one" },
  { content: dropdown, answer: { s1: ["a1"], s2: ["b2"] }, rule: "zero_one" },
  { content: dragdrop, answer: { s1: ["d3"], s2: ["d1"] }, rule: "zero_one" },
  { content: grouped, answer: { g1: ["x1"], g2: ["y1", "y2"] }, rule: "plus_minus" },
  {
    content: bowtie,
    answer: { condition: ["n1"], actions: ["t1", "t3"], parameters: ["p1", "p2"] },
    rule: "zero_one",
  },
];
const all = cases.map((c) => ({ format: c.content.format, ...c }));

const issueOf = (content: unknown) =>
  ngnContentSchema.safeParse(content).error?.issues[0].message;

describe("every format", () => {
  it.each(all)(
    "$format: content parses, a full answer is legal and complete, and works as a key",
    ({ content, answer, rule }) => {
      expect(ngnContentSchema.safeParse(content).success).toBe(true);
      expect(responseIssue(content, answer)).toBeNull();
      expect(isComplete(content, answer)).toBe(true);
      expect(keyIssue(content, rule, null, answer)).toBeNull();
    }
  );

  it.each(all)(
    "$format: a blank or partial answer is legal but not complete",
    ({ content, answer }) => {
      expect(responseIssue(content, {})).toBeNull();
      expect(isComplete(content, {})).toBe(false);
      expect(isComplete(content, null)).toBe(false);
      const first = Object.keys(answer)[0];
      const partial = { ...answer, [first]: answer[first].slice(1) };
      expect(responseIssue(content, partial)).toBeNull();
      expect(isComplete(content, partial)).toBe(false);
    }
  );

  it.each(all)(
    "$format: unknown slots and choices, and repeats, are refused",
    ({ content }) => {
      const { id, choiceIds } = slotSpecs(content)[0];
      expect(responseIssue(content, { nope: [] })).toMatch(/Unknown answer slot/);
      expect(responseIssue(content, { [id]: ["nope"] })).toMatch(/Unknown choice/);
      expect(responseIssue(content, { [id]: [choiceIds[0], choiceIds[0]] })).toMatch(
        /Repeated/
      );
    }
  );
});

describe("responseIssue", () => {
  // Under zero_one scoring, picking everything would otherwise earn full marks.
  it("refuses an over-picked slot", () => {
    expect(responseIssue(matrix, { r1: ["c1", "c2"] })).toMatch(/Too many/);
    expect(responseIssue(dropdown, { s1: ["a1", "a2"] })).toMatch(/Too many/);
    expect(responseIssue(bowtie, { condition: ["n1", "n2"] })).toMatch(/Too many/);
    expect(responseIssue(bowtie, { actions: ["t1", "t2", "t3"] })).toMatch(/Too many/);
  });

  it("lets a drag-and-drop choice fill one blank only", () => {
    expect(responseIssue(dragdrop, { s1: ["d1"], s2: ["d1"] })).toMatch(/more than one/);
  });

  it("refuses a choice that belongs to another slot", () => {
    expect(responseIssue(dropdown, { s1: ["b1"] })).toMatch(/Unknown choice/);
    expect(responseIssue(bowtie, { actions: ["p1"] })).toMatch(/Unknown choice/);
  });

  it("is not fooled by names every object has", () => {
    expect(responseIssue(matrix, { constructor: ["c1"] } as never)).toMatch(/Unknown/);
    expect(isComplete({ ...matrix, rows: list("constructor") }, {})).toBe(false);
  });
});

describe("ngnContentSchema", () => {
  it("refuses ids used twice anywhere in the item", () => {
    expect(issueOf({ ...matrix, columns: list("r1", "c2") })).toMatch(/must be different/);
  });

  it("refuses a sentence whose blanks don't match its slots", () => {
    for (const template of ["Only [1].", "[1] [1] [2]", "[1] [2] [3]", "[0] [1]"]) {
      expect(issueOf({ ...dropdown, template })).toMatch(/each blank once/);
    }
  });

  it("refuses a blank whose choice list doesn't exist", () => {
    expect(
      issueOf({ ...dragdrop, slots: [{ id: "s1", bankId: "k1" }, { id: "s2", bankId: "k9" }] })
    ).toMatch(/doesn't exist/);
  });

  it("refuses a highlight item with nothing to choose between", () => {
    expect(
      issueOf({ format: "highlight", blocks: [{ segments: [{ text: "a", id: "h1" }] }] })
    ).toMatch(/at least two/);
  });

  it("refuses an unknown format", () => {
    expect(ngnContentSchema.safeParse({ format: "essay" }).success).toBe(false);
  });
});

describe("keyIssue", () => {
  it("needs every slot keyed, with exact counts", () => {
    expect(keyIssue(matrix, "zero_one", null, { r1: ["c1"] })).toMatch(/incomplete for "r2"/);
    expect(
      keyIssue(bowtie, "zero_one", null, {
        condition: ["n1"],
        actions: ["t1"],
        parameters: ["p1", "p2"],
      })
    ).toMatch(/incomplete for "actions"/);
  });

  it("refuses a rule that would hand out marks for picking everything", () => {
    expect(keyIssue(highlight, "zero_one", null, { text: ["h1"] })).toMatch(/scoring rule/);
    expect(keyIssue(matrix, "rationale", "r1", { r1: ["c1"], r2: ["c1"] })).toMatch(
      /scoring rule/
    );
  });

  it("needs a real cause for a rationale, and none otherwise", () => {
    const key = { s1: ["a1"], s2: ["b1"] };
    expect(keyIssue(dropdown, "rationale", "s1", key)).toBeNull();
    expect(keyIssue(dropdown, "rationale", "zz", key)).toMatch(/cause/);
    expect(keyIssue(dropdown, "rationale", null, key)).toMatch(/cause/);
    expect(keyIssue(dropdown, "zero_one", "s1", key)).toMatch(/cause/);
  });
});

describe("isAnswered", () => {
  it("reads the response for ngn and the selection for everything else", () => {
    expect(isAnswered({ type: "ngn" }, { selected: [], response: { r1: ["c1"] } })).toBe(true);
    expect(isAnswered({ type: "ngn" }, { selected: [], response: { r1: [] } })).toBe(false);
    expect(isAnswered({ type: "ngn" }, { selected: [] })).toBe(false);
    expect(isAnswered({ type: "mcq_single" }, { selected: ["a"] })).toBe(true);
    expect(isAnswered({ type: "mcq_single" }, { selected: [] })).toBe(false);
    expect(isAnswered({ type: "mcq_single" }, undefined)).toBe(false);
  });

  it("treats a cleared response as blank", () => {
    expect(hasResponse({})).toBe(false);
    expect(hasResponse(null)).toBe(false);
  });
});

describe("placing choices", () => {
  it("fills, replaces and removes", () => {
    let r = placeChoice({}, "s1", 0, "d1");
    expect(r).toEqual({ s1: ["d1"] });
    r = placeChoice(r, "s1", 0, "d2");
    expect(r).toEqual({ s1: ["d2"] });
    expect(removeChoice(r, "s1", "d2")).toEqual({ s1: [] });
  });

  it("moves a choice rather than copying it", () => {
    const moved = placeChoice({ s1: ["d1"], s2: ["d2"] }, "s2", 0, "d1");
    expect(moved).toEqual({ s1: [], s2: ["d1"] });
    expect(responseIssue(dragdrop, moved)).toBeNull();
  });

  it("never over-fills or repeats within a two-place slot", () => {
    expect(placeChoice({ actions: ["t1", "t2"] }, "actions", 0, "t2")).toEqual({
      actions: ["t2"],
    });
    expect(placeChoice({ actions: ["t1"] }, "actions", 1, "t1")).toEqual({
      actions: ["t1"],
    });
    expect(placeChoice({ actions: ["t1", "t2"] }, "actions", 1, "t3")).toEqual({
      actions: ["t1", "t3"],
    });
  });
});

describe("parsing", () => {
  it("splits a sentence into text and blanks", () => {
    expect(templateParts("Give [1] now")).toEqual([
      { kind: "text", text: "Give " },
      { kind: "blank", slot: 0 },
      { kind: "text", text: " now" },
    ]);
  });

  it("reads only slot maps, within limits", () => {
    expect(parseSlotMap({ r1: ["c1"] })).toEqual({ r1: ["c1"] });
    expect(parseSlotMap(null)).toBeNull();
    expect(parseSlotMap({ r1: "c1" })).toBeNull();
    expect(parseSlotMap({ r1: Array(31).fill("c") })).toBeNull();
    expect(
      parseSlotMap(Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`s${i}`, []])))
    ).toBeNull();
  });
});
