import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { HOW_TO_TOPICS } from "@/lib/how-to-topics";

export const metadata: Metadata = { title: "How-to guides" };

/** How to use the platform, for signed-in users only (see also the image
 * route, app/api/guide/images/[name]). */
export default async function HowToPage() {
  await requireUser();

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-4 py-10 sm:py-14">
      <header className="space-y-3">
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          How-to guides
        </h1>
        <p className="text-lg text-muted-foreground">
          Learn how to use cmeqbank.com. Choose what you need help with.
        </p>
      </header>
      <ul className="grid gap-4 sm:grid-cols-2">
        {HOW_TO_TOPICS.map(({ slug, title, summary, sections }) => (
          <li
            key={slug}
            className="rounded-xl border border-border bg-card p-4 sm:p-5"
          >
            <h2 className="font-display text-lg font-semibold">
              <Link
                href={`/how-to/${slug}`}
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
                    href={`/how-to/${slug}#${id}`}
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
