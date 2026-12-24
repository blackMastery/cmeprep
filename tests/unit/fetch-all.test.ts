import { describe, expect, it } from "vitest";
import { FETCH_PAGE_SIZE, fetchAllRows } from "@/lib/fetch-all";

function source(total: number, failFrom = Infinity) {
  const calls: [number, number][] = [];
  const fetchPage = async (from: number, to: number) => {
    calls.push([from, to]);
    if (from >= failFrom) return { data: null, error: "boom" };
    const length = Math.max(0, Math.min(to + 1, total) - from);
    return { data: Array.from({ length }, (_, i) => from + i), error: null };
  };
  return { calls, fetchPage };
}

describe("fetchAllRows", () => {
  it("reaches the last row of a bank larger than one page", async () => {
    const { calls, fetchPage } = source(1077);
    const { data } = await fetchAllRows(fetchPage);
    expect(data).toHaveLength(1077);
    expect(data?.at(-1)).toBe(1076);
    expect(calls).toEqual([
      [0, 999],
      [1000, 1999],
    ]);
  });

  it("stops after one request when the first page is short", async () => {
    const { calls, fetchPage } = source(12);
    expect((await fetchAllRows(fetchPage)).data).toHaveLength(12);
    expect(calls).toHaveLength(1);
  });

  it("does not lose or repeat rows when the total is an exact page", async () => {
    const { calls, fetchPage } = source(FETCH_PAGE_SIZE);
    const { data } = await fetchAllRows(fetchPage);
    expect(new Set(data).size).toBe(FETCH_PAGE_SIZE);
    expect(calls).toHaveLength(2);
  });

  it("fails rather than returning a partial set when a later page errors", async () => {
    const { fetchPage } = source(5000, 2000);
    expect(await fetchAllRows(fetchPage)).toEqual({ data: null, error: "boom" });
  });
});
