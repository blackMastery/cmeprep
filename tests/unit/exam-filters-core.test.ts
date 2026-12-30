import { describe, expect, it } from "vitest";
import {
  examFiltersFromSearchParams,
  pageExams,
} from "@/lib/admin/exam-filters-core";
import type { GuideLabel } from "@/lib/exam-guides-core";

const exam = (
  name: string,
  code: string | null = null,
  is_active = true,
  guide: GuideLabel = "No guide"
) => ({ name, code, is_active, guide });

const run = (
  exams: ReturnType<typeof exam>[],
  sp: Record<string, string> = {}
) => pageExams(exams, examFiltersFromSearchParams(sp));

const EXAMS = [
  exam("USMLE Step 1", "STEP1", true, "Published"),
  exam("NCLEX-RN", "RN", false, "Draft"),
  exam("MCAT", null, true, "Check facts"),
];
const names = (sp: Record<string, string>) =>
  run(EXAMS, sp).rows.map((e) => e.name);

describe("exam list filters", () => {
  it("shows everything, unfiltered, by default", () => {
    const result = run(EXAMS);
    expect(result.rows).toHaveLength(3);
    expect(result.filtered).toBe(false);
  });

  it("searches name and code, ignoring case", () => {
    expect(names({ q: " usmle " })).toEqual(["USMLE Step 1"]);
    expect(names({ q: "step1" })).toEqual(["USMLE Step 1"]);
  });

  it("filters by sale status and guide, combined", () => {
    expect(names({ status: "off" })).toEqual(["NCLEX-RN"]);
    expect(names({ status: "on" })).toEqual(["USMLE Step 1", "MCAT"]);
    expect(names({ status: "on", guide: "check" })).toEqual(["MCAT"]);
  });

  it("ignores unknown values", () => {
    const result = run(EXAMS, { status: "maybe", guide: "x", perPage: "7" });
    expect(result.total).toBe(3);
    expect(result.filtered).toBe(false);
    expect(result.pageSize).toBe(20);
  });
});

describe("exam list paging", () => {
  const many = Array.from({ length: 45 }, (_, i) => exam(`Exam ${i + 1}`));

  it("slices the asked-for page", () => {
    const result = run(many, { page: "2" });
    expect(result.rows[0].name).toBe("Exam 21");
    expect(result.rows).toHaveLength(20);
    expect(result.pageCount).toBe(3);
  });

  it("lands on the last page when the link points past it", () => {
    const result = run(many, { page: "99" });
    expect(result.page).toBe(3);
    expect(result.rows).toHaveLength(5);
  });

  it("marks first and last by place in the whole list, not the page", () => {
    const page2 = run(many, { page: "2" }).rows;
    expect(page2.some((e) => e.isFirst || e.isLast)).toBe(false);
    expect(run(many).rows[0].isFirst).toBe(true);
    expect(run(many, { page: "3" }).rows.at(-1)?.isLast).toBe(true);
  });

  it("gives one empty page when nothing matches", () => {
    const result = run(many, { q: "zzz" });
    expect(result).toMatchObject({ total: 0, page: 1, pageCount: 1, rows: [] });
  });
});
