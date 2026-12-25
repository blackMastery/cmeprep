import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { GUIDE_IMAGES, type GuideImageName } from "@/lib/guide-images";
import type { ChoiceSample, NgnSample } from "@/lib/guide-samples";
import { SampleQuestion } from "@/components/guide/sample-question";

export const LIST = "list-disc space-y-2 pl-5 marker:text-primary";
export const STEPS =
  "list-decimal space-y-2 pl-5 marker:font-semibold marker:text-primary";

export function GuideSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      // Clear of the sticky header when reached from a contents link.
      className="scroll-mt-[calc(var(--app-header-h)+1.5rem)] space-y-5 border-t border-border pt-10"
    >
      <h2
        id={`${id}-title`}
        className="font-display text-2xl font-semibold tracking-tight"
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

export function PageLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="font-medium text-primary underline underline-offset-2"
    >
      {children}
    </Link>
  );
}

export function Screenshot({
  name,
  caption,
  narrow = false,
}: {
  name: GuideImageName;
  caption: string;
  /** For small dialogs and cards, which look oversized at full width. */
  narrow?: boolean;
}) {
  const { width, height, alt } = GUIDE_IMAGES[name];
  return (
    <figure className={narrow ? "max-w-md" : undefined}>
      <Image
        src={`/api/guide/images/${name}`}
        alt={alt}
        width={width}
        height={height}
        // The optimizer fetches without the login cookie (so gets a 401), and
        // its own URL would be open to everyone.
        unoptimized
        className="h-auto w-full rounded-xl border border-border"
      />
      <figcaption className="mt-2 text-sm text-muted-foreground">{caption}</figcaption>
    </figure>
  );
}

/** One question type: how to answer it, how it scores, and a sample. */
export function QuestionType({
  id,
  name,
  how,
  scoring,
  sample,
}: {
  id: string;
  name: string;
  how: string;
  scoring: string;
  sample: ChoiceSample | NgnSample;
}) {
  return (
    <article className="space-y-3 rounded-xl border border-border bg-card p-4 sm:p-5">
      <h3 className="font-display text-lg font-semibold">{name}</h3>
      <p>{how}</p>
      <p className="text-sm text-muted-foreground">
        <span className="font-medium text-foreground">Scoring:</span> {scoring}
      </p>
      <details className="rounded-lg bg-background p-3 sm:p-4">
        <summary className="cursor-pointer rounded font-medium text-primary focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none">
          Try a sample
          <span className="sr-only"> {name} question</span>
        </summary>
        <div className="mt-4">
          <SampleQuestion id={id} sample={sample} />
        </div>
      </details>
    </article>
  );
}
