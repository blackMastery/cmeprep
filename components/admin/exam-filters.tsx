"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { EXAM_GUIDE_FILTERS } from "@/lib/admin/exam-filters-core";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SELECT_CLASS } from "@/components/admin/question-filters";

/** Plain GET form, like the question list's: shareable by URL, works without JS. */
export function ExamFilters() {
  const sp = useSearchParams();
  const get = (k: string) => sp.get(k) ?? "";
  const perPage = get("perPage");

  return (
    <form
      // The fields are uncontrolled, so without a new key Reset would clear
      // the URL and leave the old values showing.
      key={sp.toString()}
      method="get"
      action="/admin/exams"
      className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3"
    >
      <div className="relative min-w-48 flex-1">
        <Search
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          name="q"
          type="search"
          defaultValue={get("q")}
          placeholder="Exam name or code…"
          aria-label="Search exams"
          className="h-9 pl-8"
        />
      </div>

      <select
        name="status"
        defaultValue={get("status")}
        aria-label="Sale status"
        className={SELECT_CLASS}
      >
        <option value="">Any status</option>
        <option value="on">On sale</option>
        <option value="off">Not for sale</option>
      </select>

      <select
        name="guide"
        defaultValue={get("guide")}
        aria-label="Guide status"
        className={SELECT_CLASS}
      >
        <option value="">Any guide status</option>
        {EXAM_GUIDE_FILTERS.map((g) => (
          <option key={g.value} value={g.value}>
            {g.label}
          </option>
        ))}
      </select>

      {perPage && <input type="hidden" name="perPage" value={perPage} />}

      <Button type="submit" size="sm">
        Filter
      </Button>
      <Button variant="ghost" size="sm" type="button" asChild>
        <Link href="/admin/exams">Reset</Link>
      </Button>
    </form>
  );
}
