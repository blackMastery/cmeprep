import type { Difficulty, QuestionType } from "@/lib/supabase/types";
import { storableText } from "@/lib/storable-text";
import { DIFFICULTIES, QUESTION_TYPES, uuid } from "@/lib/validation";

/**
 * The filter set the question list AND the export share. Parsed from the
 * same query string in one place so what the admin sees on screen is exactly
 * what lands in the file — a second parser would drift the first time a
 * filter was added to one side only.
 */
export type QuestionListFilters = {
  search?: string;
  examId?: string;
  specialtyId?: string;
  subjectId?: string;
  difficulty?: Difficulty;
  type?: QuestionType;
  published?: boolean;
  includeDeleted?: boolean;
  page?: number;
  /** Rows per page — always one of PAGE_SIZE_OPTIONS; omitted = default. */
  pageSize?: number;
  /** Narrow to one org's private bank; omitted = everything (platform). */
  orgId?: string;
};

/**
 * The only page sizes the list will serve. A free-form `perPage` would let a
 * stale or hand-edited link ask for thousands of rows (and their option and
 * usage lookups) in one request, so anything off this list falls back to the
 * default rather than being clamped.
 */
export const PAGE_SIZE_OPTIONS = [20, 50, 100] as const;
export const DEFAULT_PAGE_SIZE: (typeof PAGE_SIZE_OPTIONS)[number] = 20;

export function parsePageSize(value: string | undefined): number {
  const n = Number(value);
  return (PAGE_SIZE_OPTIONS as readonly number[]).includes(n)
    ? n
    : DEFAULT_PAGE_SIZE;
}

export type SearchParamsLike = Record<string, string | string[] | undefined>;

/** First value of a possibly-repeated query key; empty = absent. */
export function one(value: string | string[] | undefined): string | undefined {
  const v = Array.isArray(value) ? value[0] : value;
  return v && v.length > 0 ? v : undefined;
}

/**
 * A 1-based integer page, whatever the link says. Non-integers matter: a
 * fractional page becomes a fractional PostgREST offset, which PostgREST
 * rejects and the list renders as a false "nothing matches". So does a page
 * so large that its offset is no longer an exact integer.
 */
export function parsePage(value: string | undefined): number {
  const n = Math.floor(Number(value ?? 1));
  const largestOffset = n * Math.max(...PAGE_SIZE_OPTIONS);
  return Number.isSafeInteger(largestOffset) && n >= 1 ? n : 1;
}

/** Escape ilike wildcards so a search for "100%" matches literally. Shared
 * by every admin free-text search so the rule can't fragment. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/** An id from a link, or nothing: Postgres fails the query on a malformed one,
 * and like any other unknown filter value it is ignored. */
const idParam = (value: string | string[] | undefined): string | undefined =>
  uuid().safeParse(one(value)).data;

export function questionFiltersFromSearchParams(
  sp: SearchParamsLike
): QuestionListFilters {
  const difficulty = one(sp.difficulty);
  const type = one(sp.type);
  const published = one(sp.published);
  return {
    search: one(storableText(one(sp.q) ?? "")),
    examId: idParam(sp.exam),
    specialtyId: idParam(sp.specialty),
    subjectId: idParam(sp.subject),
    difficulty: DIFFICULTIES.includes(difficulty as Difficulty)
      ? (difficulty as Difficulty)
      : undefined,
    type: QUESTION_TYPES.includes(type as QuestionType)
      ? (type as QuestionType)
      : undefined,
    published:
      published === "true" ? true : published === "false" ? false : undefined,
    includeDeleted: one(sp.includeDeleted) === "1",
    page: parsePage(one(sp.page)),
    pageSize: parsePageSize(one(sp.perPage)),
  };
}

/**
 * The filters for one exam's own question list. The exam is fixed by the page,
 * and a specialty or subject from another exam is ignored: the narrowest level
 * wins in the query, so it would list the other exam's questions here.
 */
export function questionFiltersForExam(
  sp: SearchParamsLike,
  exam: {
    id: string;
    specialties: readonly {
      id: string;
      subjects: readonly { id: string }[];
    }[];
  }
): QuestionListFilters {
  const filters = questionFiltersFromSearchParams(sp);
  const { specialtyId, subjectId } = filters;
  return {
    ...filters,
    examId: exam.id,
    specialtyId: exam.specialties.some((s) => s.id === specialtyId)
      ? specialtyId
      : undefined,
    subjectId: exam.specialties.some((s) =>
      s.subjects.some((subject) => subject.id === subjectId)
    )
      ? subjectId
      : undefined,
  };
}

/**
 * Query string carrying every list filter except the paging keys — the export
 * link. Page size is a screen concern; the export always takes every match.
 */
export function questionFiltersQueryString(sp: SearchParamsLike): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    if (k === "page" || k === "perPage") continue;
    const value = one(v);
    if (value) qs.set(k, value);
  }
  return qs.toString();
}
