"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  removeFreeGuide,
  saveFreeGuide,
  unpublishFreeGuide,
  type FreeGuideResult,
} from "@/app/admin/settings/guides/actions";
import { ExamSelect } from "@/components/admin/exam-select";
import { GuideFilesField } from "@/components/admin/guide-files-field";
import { LazyRichTextEditor } from "@/components/admin/rich-text-editor-lazy";
import { FormMessage } from "@/components/auth/form-parts";
import { ConfirmAction } from "@/components/confirm-dialog";
import type { GuideNotice } from "@/components/exam-guides/guide-content";
import { FreeGuideContent } from "@/components/free-guides/free-guide-content";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  FREE_GUIDE_LIMITS,
  sameFreeGuide,
  type FreeGuideContent as Guide,
  type FreeGuideErrors,
} from "@/lib/free-guides-core";
import { GUIDE_FILE_RULES } from "@/lib/storage";
import { cn } from "@/lib/utils";

type Field = keyof Guide | "slug";

const HINTS: Record<Field, string> = {
  title: "Shown in the list and at the top of the guide.",
  slug: "The end of the guide's web address. It can't change once the guide has been published.",
  summary: "One or two sentences, shown in the list and in the email.",
  examId: "Readers without a subscription to this exam are offered one at the end.",
  body: "You can paste from Word. Add pictures with the image button.",
  files: `${GUIDE_FILE_RULES.label}. At most ${FREE_GUIDE_LIMITS.files} files, listed at the end of the guide.`,
  checkedOn:
    "Fill this in if the guide has fees or dates. Students see it, and you are reminded to check again after 90 days.",
};

export type Announcement =
  | { state: "none" }
  | { state: "waiting" | "sent"; at: string };

export function FreeGuideEditor({
  guideId,
  baseVersion,
  saved,
  initial,
  savedSlug,
  slugFixed,
  isLive,
  latestIsLive,
  announcement,
  exams,
  notice,
  today,
}: {
  guideId: string;
  baseVersion: number;
  /** The newest version. */
  saved: Guide;
  /** What the boxes start with: `saved`, or an earlier version. */
  initial: Guide;
  savedSlug: string;
  slugFixed: boolean;
  isLive: boolean;
  latestIsLive: boolean;
  announcement: Announcement;
  exams: { id: string; name: string; isActive: boolean }[];
  notice: GuideNotice;
  /** From the server, so the preview's date matches on both sides. */
  today: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [slug, setSlug] = useState(savedSlug);
  const [announce, setAnnounce] = useState(false);
  const [errors, setErrors] = useState<FreeGuideErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [pending, startTransition] = useTransition();
  const edited = !sameFreeGuide(initial, value) || slug !== savedSlug;
  const differs = !sameFreeGuide(saved, value) || slug !== savedSlug;

  useEffect(() => {
    if (!edited) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [edited]);

  function run(action: () => Promise<FreeGuideResult>, done: string) {
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        setErrors({});
        setMessage(null);
        setAnnounce(false);
        toast.success(done);
        if (result.warning) toast.warning(result.warning);
        // Drops ?version=, which would now reopen the old text.
        router.replace(`/admin/settings/guides/${guideId}`);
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

  function set<K extends keyof Guide>(name: K, next: Guide[K]) {
    setValue((v) => ({ ...v, [name]: next }));
  }
  const note = (name: Field) => (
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
  const described = (name: Field) => ({
    id: name,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": `${name}-note`,
  });
  const optional = (
    <span className="font-normal text-muted-foreground">(optional)</span>
  );

  return (
    <form
      data-guide-editor
      noValidate
      // Enter in a one-line box must not publish or save by surprise.
      onSubmit={(event) => event.preventDefault()}
    >
      {preview && (
        <div className="rounded-xl border border-border bg-background p-5 sm:p-8">
          <FreeGuideContent
            guideId={guideId}
            guide={value}
            examName={exams.find((exam) => exam.id === value.examId)?.name ?? null}
            updatedAt={today}
            notice={notice}
            preview
          />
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
          <Label htmlFor="title">Title</Label>
          <Input
            {...described("title")}
            value={value.title}
            maxLength={FREE_GUIDE_LIMITS.title}
            onChange={(event) => set("title", event.target.value)}
            className="h-10"
          />
          {note("title")}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="slug">Address</Label>
          <div className="flex items-center gap-1.5">
            <span className="text-sm text-muted-foreground">/guides/</span>
            <Input
              {...described("slug")}
              value={slug}
              maxLength={FREE_GUIDE_LIMITS.slug}
              readOnly={slugFixed}
              autoCapitalize="none"
              spellCheck={false}
              onChange={(event) => setSlug(event.target.value)}
              className={cn("h-10", slugFixed && "bg-muted text-muted-foreground")}
            />
          </div>
          {note("slug")}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="summary">Summary</Label>
          <Textarea
            {...described("summary")}
            value={value.summary}
            maxLength={FREE_GUIDE_LIMITS.summary}
            rows={2}
            onChange={(event) => set("summary", event.target.value)}
          />
          {note("summary")}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="examId">Exam {optional}</Label>
          <ExamSelect
            {...described("examId")}
            exams={exams}
            value={value.examId}
            onChange={(event) => set("examId", event.target.value)}
          />
          {note("examId")}
        </div>

        <div className="space-y-1.5">
          <Label id="body-label" asChild>
            <span>Guide</span>
          </Label>
          <LazyRichTextEditor
            id="body"
            value={initial.body}
            disabled={pending}
            invalid={errors.body !== undefined}
            placeholders={null}
            imagesFor={guideId}
            onChange={(markdown) => set("body", markdown)}
          />
          {note("body")}
        </div>

        <div className="space-y-1.5">
          <Label asChild>
            <span>Downloads {optional}</span>
          </Label>
          <GuideFilesField
            guideId={guideId}
            files={value.files}
            disabled={pending}
            onAdd={(file) => setValue((v) => ({ ...v, files: [...v.files, file] }))}
            onChange={(files) => set("files", files)}
          />
          {note("files")}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="checkedOn">Facts checked on {optional}</Label>
          <Input
            {...described("checkedOn")}
            type="date"
            value={value.checkedOn}
            onChange={(event) => set("checkedOn", event.target.value)}
            className="h-10 w-44"
          />
          {note("checkedOn")}
        </div>
      </fieldset>

      <div className="sticky bottom-0 z-10 mt-6 space-y-3 border-t border-border bg-background py-4">
        <FormMessage error={message ?? undefined} />
        <AnnounceChoice
          announcement={announcement}
          checked={announce}
          disabled={pending}
          onChange={setAnnounce}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            disabled={pending || (latestIsLive && !differs && !announce)}
            aria-busy={pending}
            onClick={() =>
              run(
                () =>
                  saveFreeGuide(guideId, baseVersion, "publish", value, slug, announce),
                announce
                  ? "Published. Emails go out in about 30 minutes."
                  : "Published. Anyone who signs in can read it."
              )
            }
          >
            Publish
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={pending || !differs}
            onClick={() =>
              run(
                () => saveFreeGuide(guideId, baseVersion, "draft", value, slug, false),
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
          {isLive ? (
            <ConfirmAction
              title="Unpublish this guide?"
              description="Students will stop seeing it, and any emails about it that haven't gone yet are cancelled. The text stays here, so you can publish it again."
              confirmLabel="Unpublish"
              size="default"
              // It keeps the newest SAVED text, so unsaved changes would go.
              disabled={pending || edited}
              onConfirm={() =>
                run(
                  () => unpublishFreeGuide(guideId, baseVersion),
                  "Unpublished. Students no longer see this guide."
                )
              }
            >
              Unpublish
            </ConfirmAction>
          ) : (
            <ConfirmAction
              title={`Delete “${saved.title}”?`}
              description="This deletes the guide, its earlier versions, and all its images and files."
              confirmLabel="Delete guide"
              irreversible
              size="default"
              disabled={pending}
              onConfirm={() =>
                run(
                  () => removeFreeGuide(guideId, baseVersion),
                  // The action goes back to the list itself.
                  "Guide deleted."
                )
              }
            >
              Delete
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

function AnnounceChoice({
  announcement,
  checked,
  disabled,
  onChange,
}: {
  announcement: Announcement;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  if (announcement.state !== "none") {
    return (
      <p className="text-sm text-muted-foreground">
        {announcement.state === "sent"
          ? "Students have been emailed about this guide."
          : "Emails about this guide are due to go out. Unpublish it to stop them."}
      </p>
    );
  }
  return (
    <label className="flex items-start gap-3 text-sm">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 size-4 shrink-0 accent-primary"
      />
      <span>
        Email students when I publish
        <span className="block text-xs text-muted-foreground">
          Goes 30 minutes later, once per guide, to people who asked for these
          emails and use this exam. A general guide goes to everyone who asked.
        </span>
      </span>
    </label>
  );
}
