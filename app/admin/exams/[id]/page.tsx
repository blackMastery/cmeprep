import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getExam } from "@/lib/admin/taxonomy";
import { listExamDocumentsForAdmin } from "@/lib/exam-documents";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ExamDetail } from "@/components/admin/exam-detail";
import { GuideBadge } from "@/components/admin/guide-badge";
import { listGuideStatuses } from "@/lib/exam-guides";
import {
  guideDate,
  guideLabel,
  hasUnpublishedChanges,
} from "@/lib/exam-guides-core";

export async function generateMetadata(
  props: PageProps<"/admin/exams/[id]">
): Promise<Metadata> {
  const { id } = await props.params;
  const exam = await getExam(id);
  return { title: exam?.name ?? "Exam" };
}

export default async function AdminExamPage(
  props: PageProps<"/admin/exams/[id]">
) {
  const { id } = await props.params;
  const exam = await getExam(id);

  if (!exam) notFound();

  // ExamDetail is a Client Component, so the documents are read here — the
  // table is service-role only and requireAdmin() already ran in the layout
  // and is re-run by every action the card posts to.
  const [documents, guides] = await Promise.all([
    listExamDocumentsForAdmin(exam.id),
    listGuideStatuses(),
  ]);
  const guide = guides.get(exam.id);

  const questionCount = exam.specialties.reduce(
    (sum, sp) => sum + sp.questionCount,
    0
  );

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:py-12">
      <div className="mb-6">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/admin/exams">
            <ArrowLeft data-icon="inline-start" />
            Exams
          </Link>
        </Button>
      </div>

      <header className="mb-8">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-3xl font-semibold tracking-tight">
            {exam.name}
          </h1>
          {exam.code && (
            <Badge variant="outline" className="font-mono">
              {exam.code}
            </Badge>
          )}
        </div>
        <p className="mt-1 text-muted-foreground">
          {exam.specialties.length} specialt
          {exam.specialties.length === 1 ? "y" : "ies"} · {questionCount}{" "}
          question{questionCount === 1 ? "" : "s"} filed under this exam.
        </p>
      </header>

      <Card className="mb-6 [--card-spacing:--spacing(5)]">
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="flex flex-wrap items-center gap-2 font-display text-lg">
              Exam guide
              <GuideBadge label={guideLabel(guide, new Date())} />
            </h2>
            <p className="text-xs text-muted-foreground">
              {guide?.live
                ? `Facts checked on ${guideDate(guide.live.checkedOn)}.${
                    hasUnpublishedChanges(guide)
                      ? " There are newer changes students can't see yet."
                      : ""
                  }`
                : "How to apply, what is tested and how your questions help. Only students with paid access can read it."}
            </p>
          </div>
          <Button variant={guide ? "outline" : "default"} asChild>
            <Link href={`/admin/exams/${exam.id}/guide`}>
              {guide ? "Edit guide" : "Write guide"}
            </Link>
          </Button>
        </CardContent>
      </Card>

      <ExamDetail
        exam={exam}
        documents={documents}
        hasGuide={guide !== undefined}
      />
    </div>
  );
}
