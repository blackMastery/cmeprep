import { RichText } from "@/components/marketing/rich-text";
import {
  GUIDE_SECTIONS,
  guideDate,
  type GuideContent as Guide,
} from "@/lib/exam-guides-core";

export type GuideNotice = { title: string; body: string };

/** A guide as students read it. The editor's preview uses the same component. */
export function GuideContent({
  examName,
  guide,
  notice,
}: {
  examName: string;
  guide: Guide;
  notice: GuideNotice;
}) {
  return (
    <article>
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight wrap-break-word">
          {examName}
        </h1>
        {guide.subtitle && (
          <p className="mt-1 text-muted-foreground">{guide.subtitle}</p>
        )}
        {guide.checkedOn && (
          <p className="mt-3 text-sm text-muted-foreground">
            Facts checked on {guideDate(guide.checkedOn)}
          </p>
        )}
      </header>

      {(["about", "questionsHelp"] as const).map((name) => (
        <section key={name} className="mt-8 wrap-break-word">
          <h2 className="mb-3 font-display text-xl font-semibold tracking-tight sm:text-2xl">
            {GUIDE_SECTIONS[name]}
          </h2>
          <RichText variant="guide">{guide[name]}</RichText>
        </section>
      ))}

      <aside className="mt-10 rounded-xl border border-border bg-secondary/40 p-5 text-sm">
        <h2 className="mb-2 font-semibold">{notice.title}</h2>
        <RichText variant="guide">{notice.body}</RichText>
      </aside>
    </article>
  );
}
