import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, BookMarked } from "lucide-react";
import { FreeGuideContent } from "@/components/free-guides/free-guide-content";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { getExamDocumentAccess } from "@/lib/entitlements";
import { canAccessExam } from "@/lib/entitlements-core";
import { listGuideStatuses } from "@/lib/exam-guides";
import { guidePath } from "@/lib/exam-guides-core";
import { getFreeGuide, type GuideExam } from "@/lib/free-guides";
import { guideEnding } from "@/lib/free-guides-core";
import { listActivePlans, upsellPlan } from "@/lib/plans";
import { getSiteContent } from "@/lib/site-content";
import type { SessionUser } from "@/lib/auth";

const load = cache(async (slug: string) => {
  const user = await requireUser();
  return { user, guide: await getFreeGuide(user, slug) };
});

export async function generateMetadata(
  props: PageProps<"/guides/[slug]">
): Promise<Metadata> {
  const { guide } = await load((await props.params).slug);
  return { title: guide?.title ?? "Guide" };
}

export default async function FreeGuidePage(props: PageProps<"/guides/[slug]">) {
  const { user, guide } = await load((await props.params).slug);
  if (!guide) notFound();

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:py-12">
      <Link
        href="/guides"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Free guides
      </Link>
      <FreeGuideContent
        guideId={guide.id}
        guide={guide.content}
        examName={guide.exam?.name ?? null}
        updatedAt={guide.updatedAt}
        notice={await getSiteContent("freeGuideNotice")}
      />
      {guide.exam && <NextStep user={user} exam={guide.exam} />}
    </div>
  );
}

/** What to do next, for a guide about one exam. */
async function NextStep({ user, exam }: { user: SessionUser; exam: GuideExam }) {
  const [access, plans, paidGuides] = await Promise.all([
    getExamDocumentAccess(user),
    listActivePlans(),
    listGuideStatuses(),
  ]);
  const plan = upsellPlan(plans);
  // Only public exams can be linked, so there is no organisation to check.
  const paid = canAccessExam(access, { id: exam.id, orgId: null });
  const hasPaidGuide = Boolean(paidGuides.get(exam.id)?.live);
  const ending = guideEnding(exam, paid, plan !== null && plan !== undefined);

  if (ending === "practice") {
    return (
      <div className="mt-8 flex flex-wrap gap-3">
        <Button size="lg" asChild>
          <Link href={`/tests/new?exam=${exam.id}`}>
            Start a practice test
            <ArrowRight data-icon="inline-end" />
          </Link>
        </Button>
        {hasPaidGuide && (
          <Button size="lg" variant="outline" asChild>
            <Link href={guidePath(exam.id)}>
              <BookMarked data-icon="inline-start" />
              Read the full exam guide
            </Link>
          </Button>
        )}
      </div>
    );
  }
  if (ending === "buy" && plan) {
    return (
      <section className="mt-8 rounded-xl border border-border bg-card p-5">
        <h2 className="font-display text-lg font-semibold">Prepare for {exam.name}</h2>
        <p className="mt-1 text-muted-foreground">
          A subscription includes practice questions and timed mock exams
          {hasPaidGuide && ", plus the full exam guide"}.
        </p>
        <Button className="mt-4" asChild>
          <Link href={`/checkout/${plan.id}?exam=${exam.id}`}>Get access</Link>
        </Button>
      </section>
    );
  }
  return null;
}
