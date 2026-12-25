import { describe, expect, it } from "vitest";
import { caseBlocker } from "@/lib/admin/publish-gate";
import { fetchAllRows } from "@/lib/fetch-all";
import {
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

// Acceptance tests for nclex-spec.md §7 (M4), with the pool paging of §4 and
// the publishing rule of §8.

type Item = { id: string; caseId: string | null; position: number };

const caseOf = (caseId: string): Item[] =>
  [1, 2, 3, 4, 5, 6].map((position) => ({ id: `${caseId}-${position}`, caseId, position }));

const standalone = (n: number): Item[] =>
  Array.from({ length: n }, (_, i) => ({ id: `s${i + 1}`, caseId: null, position: 0 }));

const deal = (target: number, cases: Item[][], pool: Item[]) =>
  dealPaper<Item>({ target, cases, pickStandalone: (n) => shuffle(pool).slice(0, Math.max(0, n)), shuffle });

const casesIn = (paper: Item[]) => new Set(paper.flatMap((q) => q.caseId ?? [])).size;

/** §7 L494: a case is all six items, one after another, in order. */
function expectWholeCases(paper: Item[]) {
  for (let i = 0; i < paper.length; i++) {
    if (paper[i].caseId === null) continue;
    const run = paper.slice(i, i + 6);
    expect(run.map((q) => `${q.caseId}:${q.position}`)).toEqual(
      [1, 2, 3, 4, 5, 6].map((p) => `${paper[i].caseId}:${p}`)
    );
    i += 5;
  }
}

describe("how many cases a test gets", () => {
  it.each([
    // The spec's table (L487-489)…
    [5, 0], [10, 1], [20, 1], [40, 1], [60, 2],
    // …and the edges its formula sets.
    [9, 0], [49, 1], [50, 2], [74, 2], [75, 3], [100, 4],
  ])("AC-M4-01 (§7 L482-489) a test of %i questions reserves %i", (size, cases) => {
    expect(caseQuota(size)).toBe(cases);
  });
});

describe("which cases can be dealt", () => {
  const items = (over: (position: number) => Partial<CaseItem> = () => ({})): CaseItem[] =>
    [1, 2, 3, 4, 5, 6].map((position) => ({
      id: `q${position}`,
      case_id: "case-1",
      case_position: position,
      subject_id: "sub-1",
      type: "ngn",
      difficulty: "medium",
      is_published: true,
      ...over(position),
    }));
  const dealable = (
    rows: CaseItem[],
    filters: { subjectIds: string[]; difficulty: "easy" | "medium" | "hard" | "mixed" } = { subjectIds: ["sub-1"], difficulty: "mixed" }
  ) => dealableCases(rows, { ...filters, hasVersion: () => true });

  it("AC-M4-02 (§7 L473) a complete, published case is dealt in item order", () => {
    const [dealt] = dealable(items().reverse());
    expect(dealt.map((q) => q.case_position)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("AC-M4-02 (§7 L473) one draft item holds back the whole case", () => {
    expect(dealable(items((p) => (p === 4 ? { is_published: false } : {})))).toEqual([]);
  });

  it("AC-M4-02 (§7 L473) a case missing an item isn't dealt", () => {
    expect(dealable(items().slice(0, 5))).toEqual([]);
  });

  it("AC-M4-03 (§7 L474-476) one item in the chosen subject is enough; none isn't", () => {
    const spread = items((p) => ({ subject_id: p === 6 ? "sub-2" : "sub-1" }));
    expect(dealable(spread, { subjectIds: ["sub-2"], difficulty: "mixed" })).toHaveLength(1);
    expect(dealable(spread, { subjectIds: ["sub-3"], difficulty: "mixed" })).toHaveLength(0);
  });

  it("AC-M4-03 (§7 L474) the same goes for difficulty", () => {
    const spread = items((p) => ({ difficulty: p === 2 ? "hard" : "medium" }));
    expect(dealable(spread, { subjectIds: ["sub-1"], difficulty: "hard" })).toHaveLength(1);
    expect(dealable(spread, { subjectIds: ["sub-1"], difficulty: "easy" })).toHaveLength(0);
  });
});

describe("dealing the paper", () => {
  const three = [caseOf("A"), caseOf("B"), caseOf("C")];

  // The deal is random, so each rule is checked over many papers.
  const papers = (make: () => Item[]) => Array.from({ length: 200 }, make);

  it("AC-M4-04 (§7 L480-494, L520) 20 questions: one case, 14 others, never split", () => {
    for (const paper of papers(() => deal(20, three, standalone(100)))) {
      expect(paper).toHaveLength(20);
      expect(casesIn(paper)).toBe(1);
      expectWholeCases(paper);
      expect(new Set(paper.map((q) => q.id)).size).toBe(20);
    }
  });

  it("AC-M4-04 (§7 L494) cases are shuffled into the paper, not always first", () => {
    const starts = new Set(papers(() => deal(20, three, standalone(100))).map((p) => p.findIndex((q) => q.caseId)));
    expect(starts.size).toBeGreaterThan(1);
  });

  it("AC-M4-01 (§7 L484) 60 questions carry two different cases", () => {
    for (const paper of papers(() => deal(60, three, standalone(100)))) {
      expect(paper).toHaveLength(60);
      expect(casesIn(paper)).toBe(2);
      expectWholeCases(paper);
    }
  });

  it("AC-M4-01 (§7 L483) under 10 questions a case isn't dealt while others match", () => {
    for (const paper of papers(() => deal(9, three, standalone(100)))) {
      expect(paper).toHaveLength(9);
      expect(casesIn(paper)).toBe(0);
    }
  });

  it("AC-M4-05 (§7 L491-492) when standalone questions run out, cases fill in while six places remain", () => {
    // 6 (reserved) + 5 leaves 9 places: one more case fits, a third doesn't.
    const paper = deal(20, three, standalone(5));
    expect(paper).toHaveLength(17);
    expect(casesIn(paper)).toBe(2);
    expectWholeCases(paper);
    // Exactly six places left still takes one.
    expect(deal(20, three, standalone(8))).toHaveLength(20);
  });

  it("AC-M4-06 (§7 L493) when only cases match, a request for five still gets one whole case", () => {
    const paper = deal(5, three, []);
    expect(paper).toHaveLength(6);
    expectWholeCases(paper);
  });

  it("AC-M4-07 (§7 L497, L525) an exam with no cases gets just the standalone questions", () => {
    expect(deal(20, [], standalone(100))).toHaveLength(20);
    expect(deal(20, [], standalone(12))).toHaveLength(12);
    expect(deal(20, [], [])).toEqual([]);
  });
});

describe("the chart and the palette", () => {
  const panel = (id: string, visibleFrom: number) => ({ id, visibleFrom, title: id, bodyMd: "Text" });
  const panels = [panel("admission", 1), panel("update", 5)];

  it("AC-M4-08 (§7 L507, L521) item 5 shows its new panel and item 4 doesn't", () => {
    expect(visiblePanels(panels, 4).map((p) => p.id)).toEqual(["admission"]);
    expect(visiblePanels(panels, 5).map((p) => p.id)).toEqual(["admission", "update"]);
    expect(visiblePanels(panels, 6).map((p) => p.id)).toEqual(["admission", "update"]);
  });

  it("AC-M4-08 (§7 L507) at item 5 the newest panel is the one marked New", () => {
    expect(panels.map((p) => isNewPanel(p, 5))).toEqual([false, true]);
  });

  it("AC-M4-09 (§7 L506, L510) items are numbered 1 to 6 and bracketed as one run", () => {
    const paper = [{ id: "s1", caseId: null }, ...caseOf("A"), { id: "s2", caseId: null }];
    const refs = caseRefs(paper.map((q) => ({ questionId: q.id, caseId: q.caseId })));
    expect(refs.get("A-3")).toEqual({ id: "A", position: 3 });
    expect(refs.has("s1")).toBe(false);
    const run = groupByCase(paper).filter((g) => g.caseId !== null);
    expect(run).toHaveLength(1);
    expect(run[0].entries.map((q) => q.id)).toEqual(caseOf("A").map((q) => q.id));
  });
});

describe("the question pool", () => {
  // 1,077 is the full NCLEX bank; PostgREST returns 1,000 rows at most.
  const rows = Array.from({ length: 1077 }, (_, i) => i);

  it("AC-M1-03 (§4 L154-158, L171) reads past 1,000 rows, so the last question by id is in it", async () => {
    const result = await fetchAllRows(async (from, to) => ({ data: rows.slice(from, Math.min(to, from + 999) + 1), error: null }));
    expect(result.data).toHaveLength(1077);
    expect(result.data?.at(-1)).toBe(1076);
  });

  it("AC-M1-03 (§4 L158) a page error fails the read instead of returning a partial pool", async () => {
    const result = await fetchAllRows(async (from, to) =>
      from === 0 ? { data: rows.slice(0, to + 1), error: null } : { data: null, error: "timeout" }
    );
    expect(result).toEqual({ data: null, error: "timeout" });
  });
});

describe("publishing a case", () => {
  const six = (over: Record<number, string> = {}) =>
    [1, 2, 3, 4, 5, 6].map((position) => ({ position, blocker: over[position] ?? null }));

  it("AC-M5-11 (§8 L565) exactly six items at positions 1 to 6, each publishable", () => {
    expect(caseBlocker({ items: six(), panels: [1] })).toBeNull();
    expect(caseBlocker({ items: six().slice(0, 5), panels: [1] })).toEqual(expect.any(String));
    expect(caseBlocker({ items: [...six(), { position: 6, blocker: null }], panels: [1] })).toEqual(expect.any(String));
    expect(caseBlocker({ items: six().map((i) => (i.position === 6 ? { ...i, position: 5 } : i)), panels: [1] })).toEqual(expect.any(String));
    expect(caseBlocker({ items: six({ 3: "No key" }), panels: [1] })).toEqual(expect.any(String));
  });
});
