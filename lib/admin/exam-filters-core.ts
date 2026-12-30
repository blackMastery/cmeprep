import {
  one,
  parsePage,
  parsePageSize,
  type SearchParamsLike,
} from "@/lib/admin/question-filters-core";
import type { GuideLabel } from "@/lib/exam-guides-core";

/** Guide statuses the exam list can be narrowed to, keyed by URL value. */
export const EXAM_GUIDE_FILTERS = [
  { value: "none", label: "No guide" },
  { value: "draft", label: "Draft" },
  { value: "published", label: "Published" },
  { value: "check", label: "Check facts" },
  { value: "unpublished", label: "Unpublished" },
] as const satisfies readonly { value: string; label: GuideLabel }[];

export type ExamListFilters = {
  /** Matches the name or the code. */
  search?: string;
  status?: "on" | "off";
  guide?: GuideLabel;
  page: number;
  pageSize: number;
};

/** The filter set for /admin/exams; unknown values are ignored. */
export function examFiltersFromSearchParams(
  sp: SearchParamsLike
): ExamListFilters {
  const search = one(sp.q)?.trim().slice(0, 200);
  const status = one(sp.status);
  const guide = one(sp.guide);
  return {
    search: search || undefined,
    status: status === "on" || status === "off" ? status : undefined,
    guide: EXAM_GUIDE_FILTERS.find((g) => g.value === guide)?.label,
    page: parsePage(one(sp.page)),
    pageSize: parsePageSize(one(sp.perPage)),
  };
}

type FilterableExam = {
  name: string;
  code: string | null;
  is_active: boolean;
  guide: GuideLabel;
};

/**
 * Filters and pages in memory: the taxonomy is loaded whole to count what each
 * exam holds, and the guide status is worked out in code, not SQL.
 */
export function pageExams<T extends FilterableExam>(
  exams: readonly T[],
  filters: ExamListFilters
) {
  const { status, guide, pageSize } = filters;
  const needle = filters.search?.toLowerCase();

  // First and last are places in the whole list, not on the page: the top row
  // of page 2 can still move up.
  const matches = exams
    .map((exam, i) => ({
      ...exam,
      isFirst: i === 0,
      isLast: i === exams.length - 1,
    }))
    .filter(
      (exam) =>
        (!needle ||
          exam.name.toLowerCase().includes(needle) ||
          exam.code?.toLowerCase().includes(needle)) &&
        (!status || exam.is_active === (status === "on")) &&
        (!guide || exam.guide === guide)
    );

  const pageCount = Math.max(1, Math.ceil(matches.length / pageSize));
  const page = Math.min(filters.page, pageCount);
  return {
    rows: matches.slice((page - 1) * pageSize, page * pageSize),
    total: matches.length,
    page,
    pageCount,
    pageSize,
    filtered: Boolean(needle || status || guide),
  };
}
