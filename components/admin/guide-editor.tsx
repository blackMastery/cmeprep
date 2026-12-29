"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  saveGuide,
  unpublishGuide,
  type GuideResult,
} from "@/app/admin/exams/[id]/guide/actions";
import { LazyRichTextEditor } from "@/components/admin/rich-text-editor-lazy";
import { FormMessage } from "@/components/auth/form-parts";
import {
  GuideContent,
  type GuideNotice,
} from "@/components/exam-guides/guide-content";
import { ConfirmAction } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  GUIDE_LIMITS,
  GUIDE_SECTIONS,
  sameGuide,
  type GuideContent as Guide,
  type GuideErrors,
} from "@/lib/exam-guides-core";
import { cn } from "@/lib/utils";

const HINTS: Record<keyof Guide, string> = {
  subtitle: "One line under the exam's name, such as “UK Medical Boards Exam, written paper”.",
  about: "How to apply, what is tested, where to sit it and what it costs. You can paste from Word.",
  questionsHelp: "What your question set covers and how to study with it.",
  checkedOn: "The day you last checked the fees, dates and links. Students see it.",
};

export function GuideEditor({
  examId,
  examName,
  baseVersion,
  saved,
  initial,
  latestIsLive,
  isPublished,
  ready,
  notice,
}: {
  examId: string;
  examName: string;
  baseVersion: number;
  /** The newest version. */
  saved: Guide;
  /** What the boxes start with: `saved`, or an earlier version. */
  initial: Guide;
  latestIsLive: boolean;
  isPublished: boolean;
  /** False when the database can't store guides yet. */
  ready: boolean;
  notice: GuideNotice;
}) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [errors, setErrors] = useState<GuideErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [pending, startTransition] = useTransition();
  const edited = !sameGuide(initial, value);
  const differs = !sameGuide(saved, value);

  useEffect(() => {
    if (!edited) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [edited]);

  function run(action: () => Promise<GuideResult>, done: string) {
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        toast.success(done);
        // Drops ?version=, which would now reopen the old text.
        router.replace(`/admin/exams/${examId}/guide`);
        return;
      }
      setErrors(result.fieldErrors ?? {});
      setMessage(result.error);
      // A rejected box has to be on screen to be fixed.
      if (result.fieldErrors) setPreview(false);
      // After React has marked the boxes.
      requestAnimationFrame(() => {
        document
          .querySelector<HTMLElement>("[data-guide-editor] [aria-invalid=true]")
          ?.focus();
      });
    });
  }

  const set = (name: keyof Guide) => (next: string) =>
    setValue((v) => ({ ...v, [name]: next }));
  const note = (name: keyof Guide) => (
    <p
      id={`${name}-note`}
      className={cn(
        "text-xs",
        errors[name] ? "text-destructive" : "text-muted-foreground"
      )}
    >
      {errors[name] ?? HINTS[name]}
    </p>
  );

  return (
    <form
      data-guide-editor
      noValidate
      onSubmit={(event) => {
        // Enter in a one-line box must not publish or save by surprise.
        event.preventDefault();
      }}
    >
      {preview && (
        <div className="rounded-xl border border-border bg-background p-5 sm:p-8">
          <GuideContent examName={examName} guide={value} notice={notice} />
        </div>
      )}

      {/* Hidden, not removed, so a look at the preview keeps the undo steps. */}
      <fieldset
        hidden={preview}
        disabled={pending}
        className="space-y-6 rounded-xl border border-border bg-card p-5"
      >
        <legend className="sr-only">Guide</legend>
        <div className="space-y-1.5">
          <Label htmlFor="subtitle">
            Subtitle
            <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Input
            id="subtitle"
            value={value.subtitle}
            maxLength={GUIDE_LIMITS.subtitle}
            aria-invalid={errors.subtitle ? true : undefined}
            aria-describedby="subtitle-note"
            onChange={(event) => set("subtitle")(event.target.value)}
            className="h-10"
          />
          {note("subtitle")}
        </div>

        {(["about", "questionsHelp"] as const).map((name) => (
          <div key={name} className="space-y-1.5">
            <Label id={`${name}-label`} asChild>
              <span>{GUIDE_SECTIONS[name]}</span>
            </Label>
            <LazyRichTextEditor
              id={name}
              value={initial[name]}
              disabled={pending}
              invalid={errors[name] !== undefined}
              placeholders={null}
              onChange={set(name)}
            />
            {note(name)}
          </div>
        ))}

        <div className="space-y-1.5">
          <Label htmlFor="checkedOn">Facts checked on</Label>
          <Input
            id="checkedOn"
            type="date"
            value={value.checkedOn}
            aria-invalid={errors.checkedOn ? true : undefined}
            aria-describedby="checkedOn-note"
            onChange={(event) => set("checkedOn")(event.target.value)}
            className="h-10 w-44"
          />
          {note("checkedOn")}
        </div>
      </fieldset>

      <div className="sticky bottom-0 z-10 mt-6 space-y-3 border-t border-border bg-background py-4">
        <FormMessage error={message ?? undefined} />
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            disabled={pending || !ready || (latestIsLive && !differs)}
            aria-busy={pending}
            onClick={() =>
              run(
                () => saveGuide(examId, baseVersion, "publish", value),
                "Published. Students with access can read it."
              )
            }
          >
            Publish
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={pending || !ready || !differs}
            onClick={() =>
              run(
                () => saveGuide(examId, baseVersion, "draft", value),
                "Draft saved. Students can't see it yet."
              )
            }
          >
            Save draft
          </Button>
          <Button
            type="button"
            variant="outline"
            aria-pressed={preview}
            onClick={() => setPreview(!preview)}
          >
            {preview ? "Edit" : "Preview"}
          </Button>
          {isPublished && (
            <ConfirmAction
              title="Unpublish this guide?"
              description="Students will stop seeing it. The text stays here, so you can publish it again."
              confirmLabel="Unpublish"
              size="default"
              // It keeps the newest SAVED text, so unsaved changes would go.
              disabled={pending || edited}
              onConfirm={() =>
                run(
                  () => unpublishGuide(examId, baseVersion),
                  "Unpublished. Students no longer see this guide."
                )
              }
            >
              Unpublish
            </ConfirmAction>
          )}
          <p role="status" className="text-sm text-muted-foreground">
            {pending ? "Saving…" : edited ? "You have unsaved changes." : ""}
          </p>
        </div>
      </div>
    </form>
  );
}
