import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  isComplete,
  keyIssue,
  ngnContentSchema,
  parseNumericAnswer,
  parseSlotMap,
  placeChoice,
  responseIssue,
  slotSpecs,
  versionIssue,
  type NgnContent,
  type SlotMap,
} from "@/lib/ngn-core";
import { gradeNgn, gradeSelection, scoreTest, scoreTutorTest } from "@/lib/scoring";
import { anyJson, anyText, damaged, FUZZ_TIMEOUT, ngnItem, runs } from "./support";

const byKey = (item: { content: NgnContent; key: SlotMap }): SlotMap =>
  item.content.format === "numeric" ? { answer: item.key.value } : item.key;

/** A response built from the item's own slots and choices, legal or not. */
const itemAndResponse = ngnItem.chain((item) => {
  const specs = slotSpecs(item.content);
  const choice = fc.oneof(
    fc.constantFrom(...specs.flatMap((s) => s.choiceIds), "12.5"),
    fc.constantFrom("0", "1,5", "nope", "constructor")
  );
  const slot = fc.constantFrom(...specs.map((s) => s.id), "constructor", "__proto__");
  return fc
    .array(fc.tuple(slot, fc.array(choice, { maxLength: 6 })), { maxLength: 6 })
    .map((entries) => ({ item, response: Object.fromEntries(entries) as SlotMap }));
});

describe("fuzz: NGN responses and scoring", { timeout: FUZZ_TIMEOUT }, () => {
  it("generates usable items", () => {
    fc.assert(
      fc.property(ngnItem, (item) => {
        expect(ngnContentSchema.safeParse(item.content).error).toBeUndefined();
        expect(keyIssue(item.content, item.rule, item.causeSlot, item.key)).toBeNull();
      }),
      runs()
    );
  });

  it("reads any stored value without throwing", () => {
    const row = ngnItem.map((i) => ({
      format: i.content.format,
      scoring_rule: i.rule,
      cause_slot: i.causeSlot,
      content: i.content,
      answer_key: i.key,
    }));
    fc.assert(
      fc.property(fc.oneof(anyJson, damaged(row)), (raw) => {
        parseSlotMap(raw);
        const safe = ngnContentSchema.safeParse((raw as { content?: unknown })?.content ?? raw);
        if (safe.success) slotSpecs(safe.data);
        if (raw && typeof raw === "object") versionIssue(raw as never);
      }),
      runs(3)
    );
  });

  it("gives the key full marks and a blank none", () => {
    fc.assert(
      fc.property(ngnItem, (item) => {
        const full = gradeNgn(item, byKey(item));
        expect(full.issue).toBeNull();
        expect(full.isCorrect).toBe(true);
        expect(full.points.possible).toBeGreaterThan(0);
        expect(isComplete(item.content, byKey(item))).toBe(true);
        for (const blank of [null, {}]) {
          expect(gradeNgn(item, blank)).toMatchObject({ isCorrect: false, response: null, points: { earned: 0 } });
        }
      }),
      runs()
    );
  });

  it("keeps every score in range, and an illegal response earns nothing", () => {
    fc.assert(
      fc.property(itemAndResponse, ({ item, response }) => {
        const { points, issue, isCorrect } = gradeNgn(item, response);
        expect(points.earned).toBeGreaterThanOrEqual(0);
        expect(points.earned).toBeLessThanOrEqual(points.possible);
        for (const spec of slotSpecs(item.content)) {
          const picks = Object.hasOwn(response, spec.id) ? response[spec.id] : [];
          if (picks.length > spec.max) expect(issue).not.toBeNull();
        }
        if (issue) expect({ isCorrect, earned: points.earned }).toEqual({ isCorrect: false, earned: 0 });
      }),
      runs(3)
    );
  });

  it("picking everything never earns full marks unless everything is right", () => {
    fc.assert(
      fc.property(ngnItem, (item) => {
        fc.pre(item.content.format !== "numeric");
        const all = Object.fromEntries(slotSpecs(item.content).map((s) => [s.id, s.choiceIds]));
        const everyChoiceIsRight = slotSpecs(item.content).every(
          (s) => item.key[s.id].length === s.choiceIds.length
        );
        expect(gradeNgn(item, all).isCorrect).toBe(everyChoiceIsRight);
      }),
      runs()
    );
  });

  it("placing choices one at a time never makes an illegal drag-and-drop answer", () => {
    const moves = fc.array(fc.tuple(fc.nat(3), fc.nat(7)), { maxLength: 12 });
    fc.assert(
      fc.property(ngnItem.filter((i) => i.content.format === "dragdrop"), moves, (item, list) => {
        const specs = slotSpecs(item.content);
        let response: SlotMap = {};
        for (const [s, c] of list) {
          const spec = specs[s % specs.length];
          response = placeChoice(response, spec.id, 0, spec.choiceIds[c % spec.choiceIds.length]);
        }
        expect(responseIssue(item.content, response)).toBeNull();
      }),
      runs(0.5)
    );
  });

  it("reads a typed number exactly or not at all", () => {
    const typed = fc.oneof(
      anyText,
      fc.stringMatching(/^[ ]?[0-9]{0,8}[.,]?[0-9]{0,5}[ ]?$/),
      fc.double().map(String)
    );
    fc.assert(
      fc.property(typed, (raw) => {
        const n = parseNumericAnswer(raw);
        if (n === null) return;
        expect(Number.isFinite(n) && n >= 0).toBe(true);
        expect(raw.trim()).toMatch(/^[\d.]+$/);
        expect(n).toBe(Number(raw.trim()));
      }),
      runs(5)
    );
  });

  it("keeps the paper percentage between 0 and 100", () => {
    const ids = fc.subarray(["a", "b", "c", "d", "e"]);
    const option = fc.record({
      type: fc.constantFrom("mcq_single" as const, "mcq_multi" as const),
      correct: ids,
      selected: fc.option(fc.array(fc.constantFrom("a", "b", "c", "x"), { maxLength: 6 }), { nil: undefined }),
    });
    const question = fc.oneof(option, itemAndResponse, fc.constant("unreadable" as const));
    const profile = fc.constantFrom("standard" as const, "nclex" as const);
    fc.assert(
      fc.property(fc.array(question, { maxLength: 8 }), profile, (list, p) => {
        const answers = new Map<string, string[]>();
        const paper = list.map((q, i) => {
          const questionId = `q${i}`;
          if (q === "unreadable") return { questionId, correctOptionIds: [], type: "ngn" as const };
          if ("item" in q) {
            return { questionId, correctOptionIds: [], type: "ngn" as const, ngn: { ...q.item, response: q.response } };
          }
          if (q.selected) answers.set(questionId, q.selected);
          return { questionId, correctOptionIds: q.correct, type: q.type };
        });
        for (const score of [scoreTest(paper, answers, p), scoreTutorTest(paper, answers, p)]) {
          expect(score.percentage).toBeGreaterThanOrEqual(0);
          expect(score.percentage).toBeLessThanOrEqual(100);
          expect(score.correct).toBeLessThanOrEqual(score.answered);
          expect(score.answered + score.unanswered).toBe(score.total);
        }
      }),
      runs(2)
    );
  });

  it("ignores the order and repetition of selected options", () => {
    const ids = fc.array(fc.constantFrom("a", "b", "c", "d"), { maxLength: 8 });
    fc.assert(
      fc.property(ids, fc.subarray(["a", "b", "c", "d"], { minLength: 1 }), (selected, correct) => {
        const shuffled = [...selected].reverse().concat(selected);
        expect(gradeSelection("nclex", "mcq_multi", shuffled, correct)).toEqual(
          gradeSelection("nclex", "mcq_multi", selected, correct)
        );
      }),
      runs()
    );
  });
});
