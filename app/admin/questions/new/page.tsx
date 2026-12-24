import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCaseForEdit } from "@/lib/admin/cases";
import { one } from "@/lib/admin/question-filters-core";
import { listSubjectOptions } from "@/lib/admin/taxonomy";
import { uuid } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { QuestionEditor } from "@/components/admin/question-editor";

export const metadata: Metadata = { title: "New question" };

export default async function NewQuestionPage(
  props: PageProps<"/admin/questions/new">
) {
  // ?case=… adds the question to that case study, in its exam.
  const caseId = uuid().safeParse(one((await props.searchParams).case));
  const [allSubjects, parent] = await Promise.all([
    listSubjectOptions(),
    caseId.success ? getCaseForEdit(caseId.data) : null,
  ]);
  const position = [1, 2, 3, 4, 5, 6].find(
    (n) => !parent?.items.some((i) => i.position === n)
  );
  // Falling back to an ordinary question would file it in the wrong place.
  if (caseId.success && (!parent || !position)) notFound();
  const subjects = parent
    ? allSubjects.filter((s) => s.examId === parent.study.exam_id)
    : allSubjects;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:py-12">
      <div className="mb-6 flex items-center gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/admin/questions">
            <ArrowLeft data-icon="inline-start" />
            Questions
          </Link>
        </Button>
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          New question
        </h1>
      </div>

      {subjects.length === 0 ? (
        <Card className="[--card-spacing:--spacing(6)]">
          <CardContent className="space-y-3 text-center">
            <h2 className="font-display text-lg">Create a subject first</h2>
            <p className="text-sm text-muted-foreground">
              Every question belongs to a subject.
            </p>
            <Button asChild>
              <Link href="/admin/subjects">Manage subjects</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <QuestionEditor
          subjects={subjects}
          allowInteractive
          basePath={
            parent
              ? `/admin/questions/cases/${parent.study.id}`
              : "/admin/questions"
          }
          caseStudy={
            parent && position
              ? { id: parent.study.id, ref: parent.study.ref, position }
              : null
          }
        />
      )}
    </div>
  );
}
