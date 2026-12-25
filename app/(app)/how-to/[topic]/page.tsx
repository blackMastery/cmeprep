import type { ComponentType } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { requireUser } from "@/lib/auth";
import {
  findHowToTopic,
  HOW_TO_TOPICS,
  type HowToSlug,
} from "@/lib/how-to-topics";
import { cn } from "@/lib/utils";
import { Account } from "@/components/guide/pages/account";
import { CaseStudies } from "@/components/guide/pages/case-studies";
import { Cme } from "@/components/guide/pages/cme";
import { CommonQuestions } from "@/components/guide/pages/common-questions";
import { GettingStarted } from "@/components/guide/pages/getting-started";
import { Organisations } from "@/components/guide/pages/organisations";
import { QuestionTypes } from "@/components/guide/pages/question-types";
import { Results } from "@/components/guide/pages/results";
import { StudyTools } from "@/components/guide/pages/study-tools";
import { TakeATest } from "@/components/guide/pages/take-a-test";

const CONTENT: Record<HowToSlug, ComponentType> = {
  "getting-started": GettingStarted,
  "take-a-test": TakeATest,
  "case-studies": CaseStudies,
  "question-types": QuestionTypes,
  results: Results,
  "study-tools": StudyTools,
  cme: Cme,
  organisations: Organisations,
  account: Account,
  "common-questions": CommonQuestions,
};

const NAV_LINK =
  "flex min-h-9 items-center rounded text-sm hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none";

export async function generateMetadata({
  params,
}: PageProps<"/how-to/[topic]">): Promise<Metadata> {
  const topic = findHowToTopic((await params).topic);
  return { title: topic?.title ?? "How-to guides" };
}

export default async function HowToTopicPage({
  params,
}: PageProps<"/how-to/[topic]">) {
  await requireUser();

  const topic = findHowToTopic((await params).topic);
  if (!topic) notFound();

  const Content = CONTENT[topic.slug];
  const index = HOW_TO_TOPICS.indexOf(topic);
  const previous = HOW_TO_TOPICS[index - 1];
  const next = HOW_TO_TOPICS[index + 1];

  return (
    <div className="mx-auto flex w-full max-w-6xl gap-10 px-4 py-10 sm:py-14">
      <div className="min-w-0 max-w-3xl flex-1 space-y-10 leading-relaxed">
        <header className="space-y-4">
          <Link
            href="/how-to"
            className={cn(NAV_LINK, "w-fit gap-1.5 font-medium text-primary")}
          >
            <ArrowLeft className="size-4" aria-hidden />
            All how-to guides
          </Link>
          <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            {topic.title}
          </h1>
          <p className="text-lg text-muted-foreground">{topic.summary}</p>
          <nav aria-label="On this page">
            <ul className="flex flex-wrap gap-x-5">
              {topic.sections.map(({ id, label }) => (
                <li key={id}>
                  <a
                    href={`#${id}`}
                    className={cn(NAV_LINK, "underline underline-offset-4")}
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </header>

        <Content />

        <nav
          aria-label="More guides"
          className="flex flex-wrap justify-between gap-x-6 border-t border-border pt-6"
        >
          {previous && (
            <Link
              href={`/how-to/${previous.slug}`}
              className={cn(NAV_LINK, "gap-1.5 font-medium text-primary")}
            >
              <ArrowLeft className="size-4 shrink-0" aria-hidden />
              <span className="sr-only">Previous: </span>
              {previous.title}
            </Link>
          )}
          {next && (
            <Link
              href={`/how-to/${next.slug}`}
              className={cn(NAV_LINK, "ml-auto gap-1.5 font-medium text-primary")}
            >
              <span className="sr-only">Next: </span>
              {next.title}
              <ArrowRight className="size-4 shrink-0" aria-hidden />
            </Link>
          )}
        </nav>
      </div>

      <aside className="hidden w-56 shrink-0 xl:block">
        <nav
          aria-label="How-to guides"
          // Scrolls by itself when the window is short.
          className="sticky top-[calc(var(--app-header-h)+1.5rem)] max-h-[calc(100svh-var(--app-header-h)-3rem)] overflow-y-auto"
        >
          <p className="mb-2 text-sm font-semibold">How-to guides</p>
          <ul>
            {HOW_TO_TOPICS.map(({ slug, title }) => (
              <li key={slug}>
                <Link
                  href={`/how-to/${slug}`}
                  aria-current={slug === topic.slug ? "page" : undefined}
                  className={cn(
                    NAV_LINK,
                    slug === topic.slug
                      ? "font-semibold text-primary"
                      : "text-muted-foreground"
                  )}
                >
                  {title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
    </div>
  );
}
