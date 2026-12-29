import Link from "next/link";
import { ArrowRight, BookMarked } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { guidePath } from "@/lib/exam-guides-core";

const SHOWN = 3;

/** Guides for the exams this student has paid for. The caller hides it when
 * there are none. */
export function ExamGuidesCard({
  exams,
}: {
  exams: { id: string; name: string }[];
}) {
  return (
    <Card className="[--card-spacing:--spacing(5)]">
      <CardContent className="space-y-3">
        <h2 className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          <BookMarked className="size-3.5" aria-hidden />
          Your exam guides
        </h2>
        <ul className="space-y-1">
          {exams.slice(0, SHOWN).map((exam) => (
            <li key={exam.id}>
              <Link
                href={guidePath(exam.id)}
                className="-mx-2 flex items-center gap-2 rounded-lg px-2 py-2 font-medium transition-colors hover:bg-muted/50"
              >
                <span className="min-w-0 flex-1 wrap-break-word">{exam.name}</span>
                <ArrowRight
                  className="size-4 shrink-0 text-muted-foreground"
                  aria-hidden
                />
              </Link>
            </li>
          ))}
        </ul>
        {exams.length > SHOWN && (
          <Button variant="outline-muted" size="sm" asChild>
            <Link href="/resources">See all {exams.length}</Link>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
