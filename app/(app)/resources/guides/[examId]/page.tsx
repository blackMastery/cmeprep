import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Lock } from "lucide-react";
import { GuideContent } from "@/components/exam-guides/guide-content";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { getExamGuideFor } from "@/lib/exam-guides";
import { listActivePlans, upsellPlan } from "@/lib/plans";
import { getSiteContent } from "@/lib/site-content";
import { uuid } from "@/lib/validation";

const load = cache(async (examId: string) => {
  const user = await requireUser();
  return uuid().safeParse(examId).success
    ? getExamGuideFor(user, examId)
    : null;
});

export async function generateMetadata(
  props: PageProps<"/resources/guides/[examId]">
): Promise<Metadata> {
  const page = await load((await props.params).examId);
  return { title: page ? `${page.exam.name} guide` : "Exam guide" };
}

/** An exam's guide. getExamGuideFor decides who gets the text. */
export default async function ExamGuidePage(
  props: PageProps<"/resources/guides/[examId]">
) {
  const page = await load((await props.params).examId);
  if (!page) notFound();
  const { exam } = page;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:py-12">
      <Link
        href="/resources"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Resources
      </Link>

      {page.access === "open" ? (
        <>
          <GuideContent
            examName={exam.name}
            guide={page.guide}
            notice={await getSiteContent("guideNotice")}
          />
          <Button size="lg" className="mt-8" asChild>
            <Link href={`/tests/new?exam=${exam.id}`}>
              Start a practice test
              <ArrowRight data-icon="inline-end" />
            </Link>
          </Button>
        </>
      ) : (
        <LockedGuide examId={exam.id} examName={exam.name} />
      )}
    </div>
  );
}

async function LockedGuide({
  examId,
  examName,
}: {
  examId: string;
  examName: string;
}) {
  const plan = upsellPlan(await listActivePlans());
  return (
    <Card>
      <CardContent className="space-y-4 py-8 text-center">
        <Lock className="mx-auto size-6 text-muted-foreground" aria-hidden />
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            {examName} guide
          </h1>
          <p className="text-muted-foreground">
            This guide is included with a subscription to the examination.
          </p>
        </div>
        {plan && (
          <Button asChild>
            <Link href={`/checkout/${plan.id}?exam=${examId}`}>Get access</Link>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
