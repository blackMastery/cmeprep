import { describe, expect, it, vi } from "vitest";
import {
  CASE_SIZE,
  caseQuota,
  caseRefs,
  dealableCases,
  dealPaper,
  groupByCase,
  isNewPanel,
  visiblePanels,
  type CaseItem,
} from "@/lib/nclex-core";
import { shuffle } from "@/lib/scoring";

const SUBJECT = "s1";
const makeCase = (id: string, patch: (i: number) => Partial<CaseItem> = () => ({})) =>
  Array.from({ length: CASE_SIZE }, (_, i): CaseItem => ({
    id: `${id}-${i + 1}`,
    case_id: id,
    case_position: i + 1,
    subject_id: SUBJECT,
    type: "mcq_single",
    difficulty: "medium",
    is_published: true,
    ...patch(i + 1),
  }));
const filters = {
  subjectIds: [SUBJECT],
  difficulty: "mixed" as const,
  hasVersion: () => true,
};

describe("caseQuota", () => {
  it.each([[5, 0], [9, 0], [10, 1], [20, 1], [40, 1], [49, 1], [50, 2], [60, 2], [100, 4]])(
    "%i questions reserve %i",
    (n, quota) => expect(caseQuota(n)).toBe(quota)
  );
  it("always leaves the reserved places inside the paper", () => {
    for (let n = 1; n <= 300; n++) {
      expect(caseQuota(n) * CASE_SIZE).toBeLessThanOrEqual(n);
    }
  });
});

describe("dealableCases", () => {
  it("returns items in order however they were read", () => {
    const [dealt] = dealableCases(makeCase("a").reverse(), filters);
    expect(dealt.map((i) => i.case_position)).toEqual([1, 2, 3, 4, 5, 6]);
  });
  it("needs all six items, all published", () => {
    expect(dealableCases(makeCase("a").slice(1), filters)).toEqual([]);
    expect(
      dealableCases(makeCase("a", (i) => ({ is_published: i !== 4 })), filters)
    ).toEqual([]);
  });
  it("leaves out a case with an NGN item that has no version", () => {
    const items = makeCase("a", (i) => (i === 2 ? { type: "ngn" } : {}));
    expect(dealableCases(items, filters)).toHaveLength(1);
    expect(dealableCases(items, { ...filters, hasVersion: () => false })).toEqual([]);
  });
  it("matches on one item, which must meet both filters", () => {
    const other = (i: number) => (i === 3 ? {} : { subject_id: "s2" });
    expect(dealableCases(makeCase("a", other), filters)).toHaveLength(1);
    const split = makeCase("a", (i) =>
      i === 3 ? { difficulty: "easy" } : { subject_id: "s2", difficulty: "hard" }
    );
    expect(dealableCases(split, { ...filters, difficulty: "hard" })).toEqual([]);
    expect(dealableCases(split, { ...filters, difficulty: "easy" })).toHaveLength(1);
  });
});

describe("dealPaper", () => {
  const pool = Array.from({ length: 200 }, (_, i) => `q${i}`);
  const cases = (n: number) =>
    Array.from({ length: n }, (_, c) => makeCase(`c${c}`).map((i) => i.id));
  const deal = (target: number, nCases: number, nStandalone = 200) =>
    dealPaper({
      target,
      cases: cases(nCases),
      pickStandalone: (count) => shuffle(pool.slice(0, nStandalone)).slice(0, count),
      shuffle,
    });
  const caseItems = (paper: string[]) => paper.filter((id) => id.startsWith("c"));

  it("mixes the quota with standalone questions, at the size asked for", () => {
    for (const [n, expected] of [[5, 0], [10, 6], [20, 6], [60, 12]]) {
      const paper = deal(n, 5);
      expect(paper).toHaveLength(n);
      expect(new Set(paper).size).toBe(n);
      expect(caseItems(paper)).toHaveLength(expected);
    }
  });
  it("never splits or reorders a case", () => {
    for (let run = 0; run < 50; run++) {
      const paper = deal(60, 5);
      paper.forEach((id, i) => {
        if (!id.startsWith("c") || !id.endsWith("-1")) return;
        const caseId = id.slice(0, -2);
        expect(paper.slice(i, i + 6)).toEqual(
          [1, 2, 3, 4, 5, 6].map((p) => `${caseId}-${p}`)
        );
      });
    }
  });
  it("without cases, is the standalone draw alone", () => {
    const pick = vi.fn((count: number) => pool.slice(0, count));
    const paper = dealPaper({ target: 20, cases: [], pickStandalone: pick, shuffle });
    expect(pick).toHaveBeenCalledExactlyOnceWith(20);
    expect([...paper].sort()).toEqual(pool.slice(0, 20).sort());
  });
  it("fills a shortage with more cases while a whole one fits", () => {
    expect(caseItems(deal(20, 5, 3))).toHaveLength(12);
    expect(deal(20, 5, 3)).toHaveLength(15);
    expect(deal(20, 1, 3)).toHaveLength(9);
  });
  it("deals one case for a short request that nothing else matches", () => {
    expect(deal(5, 3, 0)).toHaveLength(6);
    expect(deal(5, 3, 2)).toHaveLength(2);
    expect(deal(5, 0, 0)).toEqual([]);
  });
});

describe("caseRefs", () => {
  it("numbers each case by its order in the paper, skipping other questions", () => {
    const refs = caseRefs([
      { questionId: "x", caseId: null },
      { questionId: "b", caseId: "c1" },
      { questionId: "a", caseId: "c1" },
      { questionId: "z", caseId: "c2" },
    ]);
    expect([...refs]).toEqual([
      ["b", { id: "c1", position: 1 }],
      ["a", { id: "c1", position: 2 }],
      ["z", { id: "c2", position: 1 }],
    ]);
  });
});

describe("the chart", () => {
  const panel = (visibleFrom: number) => ({
    id: `p${visibleFrom}`, visibleFrom, title: "", bodyMd: "",
  });
  const panels = [panel(1), panel(5)];
  it("adds a panel at its item and marks it new only there", () => {
    expect(visiblePanels(panels, 4).map((p) => p.id)).toEqual(["p1"]);
    expect(visiblePanels(panels, 5).map((p) => p.id)).toEqual(["p1", "p5"]);
    expect(isNewPanel(panel(5), 5)).toBe(true);
    expect(isNewPanel(panel(5), 6)).toBe(false);
    expect(isNewPanel(panel(1), 1)).toBe(false);
  });
  it("groups consecutive entries by case", () => {
    const groups = groupByCase(
      [null, "a", "a", "b", null, null].map((caseId) => ({ caseId }))
    );
    expect(groups.map((g) => [g.caseId, g.entries.length])).toEqual([
      [null, 1], ["a", 2], ["b", 1], [null, 2],
    ]);
  });
});
