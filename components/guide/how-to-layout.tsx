import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { HowToTopicInfo } from "@/lib/how-to-topics";
import { cn } from "@/lib/utils";

/** The two page layouts shared by the student (/how-to) and admin
 * (/admin/how-to) guides. Neither checks access: the pages do. */

const NAV_LINK =
  "flex min-h-9 items-center rounded text-sm hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none";

export function HowToIndex({
  topics,
  basePath,
  intro,
}: {
  topics: readonly HowToTopicInfo[];
  basePath: string;
  intro: string;
}) {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-4 py-10 sm:py-14">
      <header className="space-y-3">
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          How-to guides
        </h1>
        <p className="text-lg text-muted-foreground">
          {intro}
        </p>
      </header>
      <ul className="grid gap-4 sm:grid-cols-2">
        {topics.map(({ slug, title, summary, sections }) => (
          <li
            key={slug}
            className="rounded-xl border border-border bg-card p-4 sm:p-5"
          >
            <h2 className="font-display text-lg font-semibold">
              <Link
                href={`${basePath}/${slug}`}
                className="rounded text-primary underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
              >
                {title}
              </Link>
            </h2>
            <p className="mt-1">{summary}</p>
            <ul className="mt-3 flex flex-wrap gap-x-4">
              {sections.map(({ id, label }) => (
                <li key={id}>
                  <Link
                    href={`${basePath}/${slug}#${id}`}
                    className="inline-flex min-h-8 items-center rounded text-sm text-muted-foreground underline underline-offset-4 hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function HowToArticle({
  topics,
  topic,
  basePath,
  children,
}: {
  topics: readonly HowToTopicInfo[];
  topic: HowToTopicInfo;
  basePath: string;
  children: ReactNode;
}) {
  const index = topics.indexOf(topic);
  // Undefined at either end of the list.
  const previous: HowToTopicInfo | undefined = topics[index - 1];
  const next: HowToTopicInfo | undefined = topics[index + 1];

  return (
    <div className="mx-auto flex w-full max-w-6xl gap-10 px-4 py-10 sm:py-14">
      <div className="min-w-0 max-w-3xl flex-1 space-y-10 leading-relaxed">
        <header className="space-y-4">
          <Link
            href={basePath}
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

        {children}

        <nav
          aria-label="More guides"
          className="flex flex-wrap justify-between gap-x-6 border-t border-border pt-6"
        >
          {previous && (
            <Link
              href={`${basePath}/${previous.slug}`}
              className={cn(NAV_LINK, "gap-1.5 font-medium text-primary")}
            >
              <ArrowLeft className="size-4 shrink-0" aria-hidden />
              <span className="sr-only">Previous: </span>
              {previous.title}
            </Link>
          )}
          {next && (
            <Link
              href={`${basePath}/${next.slug}`}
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
            {topics.map(({ slug, title }) => (
              <li key={slug}>
                <Link
                  href={`${basePath}/${slug}`}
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
