"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ArrowRight, BookMarked, Plus } from "lucide-react";
import type { ExamCard as TaxonomyCard } from "@/lib/admin/taxonomy";
import type { GuideLabel } from "@/lib/exam-guides-core";
import { createExam } from "@/app/admin/exams/actions";
import type { AdminState } from "@/app/admin/subjects/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { FormMessage } from "@/components/auth/form-parts";
import { AdminSubmit } from "@/components/admin/form-parts";
import { ExamFilters } from "@/components/admin/exam-filters";
import { GuideBadge } from "@/components/admin/guide-badge";
import { ExamReorderButtons } from "@/components/admin/exam-detail";

type ExamCard = TaxonomyCard & {
  guide: GuideLabel;
  /** Place in the whole list, not on this page. */
  isFirst: boolean;
  isLast: boolean;
};

/**
 * The index is a summary table: each row says what an exam holds and links to
 * its detail page. Renaming, deleting and specialty editing all live in
 * /admin/exams/[id] — inline forms stopped being readable once the list had
 * to carry counts as well.
 */
export function ExamManager({
  exams,
  filtered,
  hasExams,
}: {
  /** The current page of matches. */
  exams: ExamCard[];
  filtered: boolean;
  hasExams: boolean;
}) {
  const [createState, createAction] = useActionState<AdminState, FormData>(
    createExam,
    null
  );

  return (
    <div className="space-y-6">
      <Card className="[--card-spacing:--spacing(5)]">
        <CardContent className="space-y-4">
          <h2 className="font-display text-lg">Add an exam</h2>
          <FormMessage error={createState?.error} success={createState?.success} />
          <form action={createAction} className="flex flex-wrap gap-2">
            <Input
              name="name"
              placeholder="e.g. USMLE Step 1"
              required
              className="h-10 max-w-xs flex-1"
            />
            <Input
              name="code"
              placeholder="Code (optional)"
              className="h-10 w-36"
            />
            <AdminSubmit>
              <Plus data-icon="inline-start" />
              Add exam
            </AdminSubmit>
            <AdminSubmit variant="outline-muted" name="next" value="guide">
              <BookMarked data-icon="inline-start" />
              Create and write guide
            </AdminSubmit>
          </form>
        </CardContent>
      </Card>

      {hasExams && <ExamFilters />}

      {exams.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {hasExams
              ? "No exams match these filters."
              : "No exams yet. Add one above — specialties and subjects all live under an exam."}
          </CardContent>
        </Card>
      ) : (
        <Card className="py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Exam</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Guide</TableHead>
                <TableHead className="text-right">Specialties</TableHead>
                <TableHead className="text-right">Subjects</TableHead>
                <TableHead className="text-right">Questions</TableHead>
                {/* A move swaps with the next exam in the full list, which a
                    filter may be hiding, so it would look like nothing
                    happened. */}
                {!filtered && <TableHead>Order</TableHead>}
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {exams.map((exam) => (
                <ExamRow key={exam.id} exam={exam} canReorder={!filtered} />
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}

function ExamRow({
  exam,
  canReorder,
}: {
  exam: ExamCard;
  canReorder: boolean;
}) {
  const href = `/admin/exams/${exam.id}`;

  return (
    <TableRow>
      <TableCell className="min-w-40 max-w-64 whitespace-normal">
        <Link href={href} className="font-medium hover:underline">
          {exam.name}
        </Link>
        {exam.code && (
          <p className="font-mono text-xs text-muted-foreground">{exam.code}</p>
        )}
      </TableCell>
      <TableCell>
        <Badge variant={exam.is_active ? "default" : "secondary"}>
          {exam.is_active ? "On sale" : "Not for sale"}
        </Badge>
      </TableCell>
      <TableCell>
        <GuideBadge label={exam.guide} />
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {exam.specialtyCount.toLocaleString("en-US")}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {exam.subjectCount.toLocaleString("en-US")}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {exam.questionCount.toLocaleString("en-US")}
      </TableCell>
      {canReorder && (
        <TableCell>
          <ExamReorderButtons
            table="exams"
            id={exam.id}
            isFirst={exam.isFirst}
            isLast={exam.isLast}
          />
        </TableCell>
      )}
      <TableCell className="text-right">
        <Button variant="outline-muted" size="sm" asChild>
          <Link href={href} aria-label={`Manage ${exam.name}`}>
            Manage
            <ArrowRight data-icon="inline-end" />
          </Link>
        </Button>
      </TableCell>
    </TableRow>
  );
}
