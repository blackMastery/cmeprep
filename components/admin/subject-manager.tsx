"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import type { SubjectWithCount } from "@/lib/admin/taxonomy";
import { createSubject, type AdminState } from "@/app/admin/subjects/actions";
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
import { FormMessage } from "@/components/auth/form-parts";
import { AdminSubmit } from "@/components/admin/form-parts";
import { SubjectReorderButtons } from "@/components/admin/subject-detail";

/**
 * Mirror of ExamManager: the index summarises, /admin/subjects/[id] edits.
 */
export function SubjectManager({
  subjects,
  specialtyId,
}: {
  subjects: SubjectWithCount[];
  specialtyId: string;
}) {
  const [createState, createAction] = useActionState<AdminState, FormData>(
    createSubject,
    null
  );

  return (
    <div className="space-y-6">
      <Card className="[--card-spacing:--spacing(5)]">
        <CardContent className="space-y-4">
          <h2 className="font-display text-lg">Add a subject</h2>
          <FormMessage error={createState?.error} success={createState?.success} />
          <form action={createAction} className="flex flex-wrap gap-2">
            <input type="hidden" name="specialtyId" value={specialtyId} />
            <Input
              name="name"
              placeholder="e.g. Ophthalmology"
              required
              className="h-10 max-w-xs flex-1"
            />
            <AdminSubmit>
              <Plus data-icon="inline-start" />
              Add subject
            </AdminSubmit>
          </form>
        </CardContent>
      </Card>

      {subjects.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No subjects yet. Add one above to get started.
          </CardContent>
        </Card>
      ) : (
        <Card className="py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Subject</TableHead>
                <TableHead className="text-right">Questions</TableHead>
                <TableHead className="text-right">Deleted</TableHead>
                <TableHead>Order</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {subjects.map((subject, index) => (
                <SubjectRow
                  key={subject.id}
                  subject={subject}
                  isFirst={index === 0}
                  isLast={index === subjects.length - 1}
                />
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}

function SubjectRow({
  subject,
  isFirst,
  isLast,
}: {
  subject: SubjectWithCount;
  isFirst: boolean;
  isLast: boolean;
}) {
  const href = `/admin/subjects/${subject.id}`;

  return (
    <TableRow>
      <TableCell className="min-w-40 max-w-64 whitespace-normal">
        <Link href={href} className="font-medium hover:underline">
          {subject.name}
        </Link>
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {subject.questionCount.toLocaleString("en-US")}
      </TableCell>
      {/* Shown because deleted questions still block deleting the subject. */}
      <TableCell
        className={
          subject.deletedCount === 0
            ? "text-right text-muted-foreground tabular-nums"
            : "text-right tabular-nums"
        }
      >
        {subject.deletedCount.toLocaleString("en-US")}
      </TableCell>
      <TableCell>
        <SubjectReorderButtons
          id={subject.id}
          isFirst={isFirst}
          isLast={isLast}
        />
      </TableCell>
      <TableCell className="text-right">
        <Button variant="outline-muted" size="sm" asChild>
          <Link href={href} aria-label={`Manage ${subject.name}`}>
            Manage
            <ArrowRight data-icon="inline-end" />
          </Link>
        </Button>
      </TableCell>
    </TableRow>
  );
}
