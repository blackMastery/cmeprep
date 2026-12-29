import type { Metadata } from "next";
import { listExamCards } from "@/lib/admin/taxonomy";
import { ExamManager } from "@/components/admin/exam-manager";
import { listGuideStatuses } from "@/lib/exam-guides";
import { guideLabel } from "@/lib/exam-guides-core";

export const metadata: Metadata = { title: "Exams" };

export default async function AdminExamsPage() {
  const [cards, guides] = await Promise.all([
    listExamCards(),
    listGuideStatuses(),
  ]);
  const now = new Date();
  const exams = cards.map((exam) => ({
    ...exam,
    guide: guideLabel(guides.get(exam.id), now),
  }));

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:py-12">
      <header className="mb-8">
        <h1 className="font-display text-3xl font-semibold tracking-tight">
          Exams &amp; specialties
        </h1>
        <p className="mt-1 text-muted-foreground">
          The top of the hierarchy: every specialty belongs to an exam, and
          subjects live inside a specialty.
        </p>
      </header>

      <ExamManager exams={exams} />
    </div>
  );
}
