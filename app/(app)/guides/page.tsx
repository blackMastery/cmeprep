import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Newspaper } from "lucide-react";
import { NewGuideEmails } from "@/components/free-guides/new-guide-emails";
import { Pager } from "@/components/pager";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { one, parsePage } from "@/lib/admin/question-filters-core";
import { requireUser } from "@/lib/auth";
import { ensurePreferences } from "@/lib/email";
import { listFreeGuides } from "@/lib/free-guides";
import { freeGuidePath, guideDateLine } from "@/lib/free-guides-core";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Free guides" };

const PAGE_SIZE = 20;

/** Free guides, newest first. Open to every signed-in account. */
export default async function GuidesPage(props: PageProps<"/guides">) {
  const user = await requireUser();
  const [searchParams, all, preferences] = await Promise.all([
    props.searchParams,
    listFreeGuides(user),
    ensurePreferences(createAdminClient(), user.id),
  ]);

  const exams = [
    ...new Map(all.flatMap((g) => (g.exam ? [[g.exam.id, g.exam.name]] : []))),
  ].sort((a, b) => a[1].localeCompare(b[1]));
  const asked = one(searchParams.exam);
  const examId = exams.some(([id]) => id === asked) ? asked : undefined;

  const guides = examId ? all.filter((g) => g.exam?.id === examId) : all;
  const pageCount = Math.max(1, Math.ceil(guides.length / PAGE_SIZE));
  const page = Math.min(parsePage(one(searchParams.page)), pageCount);
  const shown = guides.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:py-12">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">
            Free guides
          </h1>
          <p className="mt-1 text-muted-foreground">
            Help with choosing, applying for and preparing for your exam.
          </p>
        </div>
        {/* undefined until the database can store the choice. */}
        {preferences?.new_guides === false && <NewGuideEmails />}
      </header>

      {exams.length > 0 && (
        <nav aria-label="Filter by exam" className="mb-6 flex flex-wrap gap-2">
          {[["", "All guides"], ...exams].map(([id, name]) => {
            const current = (examId ?? "") === id;
            return (
              <Button
                key={id}
                variant={current ? "default" : "outline-muted"}
                size="sm"
                asChild
              >
                <Link
                  href={id ? `/guides?exam=${id}` : "/guides"}
                  aria-current={current ? "page" : undefined}
                >
                  {name}
                </Link>
              </Button>
            );
          })}
        </nav>
      )}

      {shown.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center">
            <Newspaper className="mx-auto size-6 text-muted-foreground" aria-hidden />
            <p className="mt-3 text-sm text-muted-foreground">
              No guides have been published yet.
            </p>
          </CardContent>
        </Card>
      ) : (
        <ul className="space-y-3">
          {shown.map((guide) => (
            <li key={guide.id}>
              <Link
                href={freeGuidePath(guide.slug)}
                className="flex items-center gap-4 rounded-xl border border-border bg-card p-5 transition-colors hover:bg-secondary/40"
              >
                <span className="min-w-0 flex-1 wrap-break-word">
                  {guide.exam && (
                    <Badge variant="outline" className="mb-2">
                      {guide.exam.name}
                    </Badge>
                  )}
                  <span className="block font-display text-lg font-semibold">
                    {guide.title}
                  </span>
                  <span className="mt-1 block text-muted-foreground">
                    {guide.summary}
                  </span>
                  <span className="mt-2 block text-xs text-muted-foreground">
                    {guideDateLine(guide.checkedOn, guide.updatedAt)}
                  </span>
                </span>
                <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {pageCount > 1 && (
        <Pager
          page={page}
          pageCount={pageCount}
          total={guides.length}
          shown={shown.length}
          pageSize={PAGE_SIZE}
          basePath="/guides"
          params={{ exam: examId }}
        />
      )}
    </div>
  );
}
