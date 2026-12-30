import { Download, FileText } from "lucide-react";
import type { GuideNotice } from "@/components/exam-guides/guide-content";
import { RichText } from "@/components/marketing/rich-text";
import { documentKindLabel, formatFileSize } from "@/lib/exam-documents-core";
import {
  guideDateLine,
  guideFileHref,
  type FreeGuideContent as Guide,
} from "@/lib/free-guides-core";

/** A free guide as students read it. The editor's preview uses it too. */
export function FreeGuideContent({
  guideId,
  guide,
  examName,
  updatedAt,
  notice,
  preview = false,
}: {
  guideId: string;
  guide: Guide;
  examName: string | null;
  updatedAt: string;
  notice: GuideNotice;
  /** A new file can't be downloaded until it is saved, so don't link it. */
  preview?: boolean;
}) {
  return (
    <article className="wrap-break-word">
      <header>
        {examName && (
          <p className="mb-1 text-sm font-medium text-primary">{examName}</p>
        )}
        <h1 className="font-display text-3xl font-semibold tracking-tight">
          {guide.title || "Untitled guide"}
        </h1>
        {guide.summary && (
          <p className="mt-2 text-lg text-muted-foreground">{guide.summary}</p>
        )}
        <p className="mt-3 text-sm text-muted-foreground">
          {guideDateLine(guide.checkedOn, updatedAt)}
        </p>
      </header>

      <div className="mt-8">
        <RichText variant="policy" imagesFor={guideId}>
          {guide.body}
        </RichText>
      </div>

      {guide.files.length > 0 && (
        <section className="mt-10" aria-labelledby="downloads">
          <h2 id="downloads" className="mb-3 font-display text-xl font-semibold">
            Downloads
          </h2>
          <ul className="space-y-2">
            {guide.files.map((file) => {
              const row = (
                <>
                  <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{file.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {documentKindLabel(file.type)} · {formatFileSize(file.size)}
                    </span>
                  </span>
                  <Download className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </>
              );
              const box = "flex items-center gap-3 rounded-xl border border-border px-4 py-3";
              return (
                <li key={file.path}>
                  {preview ? (
                    <div className={box}>{row}</div>
                  ) : (
                    // A plain link: next/link would fetch the file to prefetch it.
                    <a
                      href={guideFileHref(guideId, file.path)}
                      className={`${box} transition-colors hover:bg-muted/50`}
                    >
                      {row}
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <aside className="mt-10 rounded-xl border border-border bg-secondary/40 p-5 text-sm">
        <h2 className="mb-2 font-semibold">{notice.title}</h2>
        <RichText variant="guide">{notice.body}</RichText>
      </aside>
    </article>
  );
}
