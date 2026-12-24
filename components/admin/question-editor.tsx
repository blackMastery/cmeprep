"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { GripVertical, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Difficulty, Question, QuestionType } from "@/lib/supabase/types";
import {
  authoredKeyChanged,
  blankItem,
  checkAuthoredItem,
  type AuthoredItem,
} from "@/lib/ngn-authoring-core";
import {
  ngnContentSchema,
  parseSlotMap,
  type NgnVersionRow,
} from "@/lib/ngn-core";
import type { ExistingOption } from "@/lib/admin/option-diff";
import type { SubjectOption } from "@/lib/admin/taxonomy";
import { saveQuestion, type QuestionState } from "@/app/admin/questions/actions";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormMessage } from "@/components/auth/form-parts";
import { AdminSelect, AdminSubmit } from "@/components/admin/form-parts";
import { QuestionPreview } from "@/components/admin/question-preview";
import { NgnFields, newChoiceId } from "@/components/admin/ngn-fields";
import { ImageUpload } from "@/components/admin/image-upload";
import { ConfirmAction } from "@/components/confirm-dialog";

/** Client-only row key, distinct from the DB id (absent on new rows). */
type Row = { key: string; id?: string; label: string; isCorrect: boolean };

/** Ticks that approve ONE save; they must not carry over to the next. */
const ONE_SAVE_TICKS = ["confirmKeyChange", "resolveReports"];

/**
 * React resets a form after its action runs, failed ones included. After an
 * in-app navigation the selects then jump to their FIRST option while state
 * still holds the real one, so a second save silently refiled the question
 * under another subject. The editor stays open after saving, so it keeps what
 * is on screen.
 */
function keepValues(event: React.FormEvent<HTMLFormElement>) {
  event.preventDefault();
  for (const name of ONE_SAVE_TICKS) {
    const tick = event.currentTarget.elements.namedItem(name);
    if (tick instanceof HTMLInputElement) tick.checked = false;
  }
}

export function QuestionEditor({
  subjects,
  question,
  options,
  modelAnswer: initialModelAnswer = null,
  ngn = null,
  usageCount = 0,
  basePath = "/admin/questions",
  openReportCount = 0,
  allowInteractive = false,
  caseStudy = null,
}: {
  subjects: SubjectOption[];
  question?: Question;
  options?: ExistingOption[];
  /** OSCE answer key; null for MCQ questions and new drafts. */
  modelAnswer?: string | null;
  /** Latest version of an NGN item, as stored; null for other types. */
  ngn?: NgnVersionRow | null;
  usageCount?: number;
  /** The list URL Cancel returns to — /admin and /org/content share it. */
  basePath?: string;
  /** Open student reports on this question — offers "Resolve as fixed?". */
  openReportCount?: number;
  /** Platform admins only: the action refuses everyone else. */
  allowInteractive?: boolean;
  /** The case this question is in, or is being added to. */
  caseStudy?: { id: string; ref: string; position: number } | null;
}) {
  const [state, formAction] = useActionState<QuestionState, FormData>(
    saveQuestion,
    null
  );

  // Exam is chosen, but never submitted: the question stores only
  // `subject_id`, and the exam is whatever that subject hangs off. The
  // select is here so the choice is explicit rather than buried in a flat
  // list of every subject in every exam.
  const exams = useMemo(() => {
    const seen = new Map<string, string>();
    for (const s of subjects) if (!seen.has(s.examId)) seen.set(s.examId, s.examName);
    return [...seen].map(([id, name]) => ({ id, name }));
  }, [subjects]);

  const [examId, setExamId] = useState(
    () =>
      subjects.find((s) => s.id === question?.subject_id)?.examId ??
      exams[0]?.id ??
      ""
  );
  const [subjectId, setSubjectId] = useState(question?.subject_id ?? "");

  const examSubjects = useMemo(
    () => subjects.filter((s) => s.examId === examId),
    [subjects, examId]
  );

  function changeExam(next: string) {
    setExamId(next);
    // The subject list is about to be replaced wholesale; a subject from the
    // old exam would submit fine and silently file the question under it.
    if (!subjects.some((s) => s.id === subjectId && s.examId === next))
      setSubjectId("");
  }

  const [type, setType] = useState<QuestionType>(question?.type ?? "mcq_single");
  const [imagePath, setImagePath] = useState<string | null>(
    question?.image_path ?? null
  );
  const [stem, setStem] = useState(question?.stem ?? "");
  const [rows, setRows] = useState<Row[]>(() =>
    options && options.length > 0
      ? options.map((o) => ({
          key: crypto.randomUUID(),
          id: o.id,
          label: o.label,
          isCorrect: o.is_correct,
        }))
      : [
          { key: crypto.randomUUID(), label: "", isCorrect: true },
          { key: crypto.randomUUID(), label: "", isCorrect: false },
        ]
  );

  const [modelAnswer, setModelAnswer] = useState(initialModelAnswer ?? "");

  const isMulti = type === "mcq_multi";
  const isOsce = type === "osce";
  const isNgn = type === "ngn";
  // What is stored, for telling whether the key changed.
  const storedNgn = useMemo((): AuthoredItem | null => {
    const content = ngnContentSchema.safeParse(ngn?.content).data;
    const key = parseSlotMap(ngn?.answer_key);
    return ngn && content && key
      ? { content, key, rule: ngn.scoring_rule, causeSlot: ngn.cause_slot }
      : null;
  }, [ngn]);
  const [item, setItem] = useState<AuthoredItem>(
    () => storedNgn ?? blankItem("matrix", newChoiceId)
  );
  const checkedItem = useMemo(() => checkAuthoredItem(item), [item]);
  // An org admin can open one but not change it, so nothing is sent.
  const canEditItem = isNgn && allowInteractive;
  const correctCount = rows.filter((r) => r.isCorrect).length;

  // What actually gets submitted: OSCE questions carry no options at all —
  // saving a converted question retires every existing option.
  const submittedRows = useMemo(
    () => (isOsce || isNgn ? [] : rows),
    [isNgn, isOsce, rows]
  );

  const keyWillChange = useMemo(() => {
    if (canEditItem) {
      return (
        checkedItem.ok &&
        question !== undefined &&
        (!storedNgn || authoredKeyChanged(storedNgn, checkedItem.item))
      );
    }
    if (!options) return false;
    const before = new Set(
      options.filter((o) => !o.deleted_at && o.is_correct).map((o) => o.id)
    );
    const after = new Set(
      submittedRows.filter((r) => r.isCorrect && r.id).map((r) => r.id)
    );
    const newCorrect = submittedRows.some((r) => r.isCorrect && !r.id);
    if (newCorrect) return true;
    if (before.size !== after.size) return true;
    for (const id of before) if (!after.has(id)) return true;
    return false;
  }, [canEditItem, checkedItem, options, question, storedNgn, submittedRows]);

  const needsConfirm = keyWillChange && usageCount > 0;

  function selectCorrect(key: string) {
    setRows((prev) =>
      prev.map((r) =>
        isMulti
          ? r.key === key
            ? { ...r, isCorrect: !r.isCorrect }
            : r
          : { ...r, isCorrect: r.key === key }
      )
    );
  }

  function changeType(next: QuestionType) {
    setType(next);
    // Going multi → single with several correct rows would silently fail
    // validation; collapse to the first and say so.
    if (next !== "mcq_multi" && correctCount > 1) {
      let kept = false;
      setRows((prev) =>
        prev.map((r) => {
          if (r.isCorrect && !kept) {
            kept = true;
            return r;
          }
          return { ...r, isCorrect: false };
        })
      );
      toast("Kept the first correct option", {
        description: "Single-answer questions can only have one.",
      });
    }
  }

  const optionsPayload = JSON.stringify(
    submittedRows.map((r) => ({
      ...(r.id ? { id: r.id } : {}),
      label: r.label,
      isCorrect: r.isCorrect,
    }))
  );

  const fieldError = (key: string) => state?.fieldErrors?.[key];

  return (
    <form
      action={formAction}
      onReset={keepValues}
      className="grid gap-8 lg:grid-cols-[1fr_22rem]"
    >
      {question && <input type="hidden" name="questionId" value={question.id} />}
      {!question && caseStudy && (
        <input type="hidden" name="caseId" value={caseStudy.id} />
      )}
      {canEditItem && <input type="hidden" name="ngn" value={JSON.stringify(item)} />}
      <input type="hidden" name="options" value={optionsPayload} />
      <input type="hidden" name="imagePath" value={imagePath ?? ""} />

      <div className="space-y-6">
        <FormMessage error={state?.error} success={state?.success} />

        {caseStudy && (
          <p className="rounded-lg border border-border bg-secondary/40 px-4 py-3 text-sm">
            {question ? "Question" : "Adding question"} {caseStudy.position} of 6
            in case study{" "}
            <Link
              href={`/admin/questions/cases/${caseStudy.id}`}
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              {caseStudy.ref}
            </Link>
            . The patient chart is edited there.
          </p>
        )}

        <Card className="[--card-spacing:--spacing(5)]">
          <CardContent className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              {exams.length > 1 && (
                <AdminSelect
                  label="Exam"
                  name="examId"
                  value={examId}
                  onChange={(e) => changeExam(e.target.value)}
                >
                  {exams.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </AdminSelect>
              )}

              <AdminSelect
                label="Subject"
                name="subjectId"
                required
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                error={fieldError("subjectId")}
              >
                <option value="" disabled>
                  Choose a subject…
                </option>
                {examSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.specialtyName} › {s.name}
                  </option>
                ))}
              </AdminSelect>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <AdminSelect
                label="Type"
                name="type"
                value={type}
                onChange={(e) => changeType(e.target.value as QuestionType)}
              >
                {/* Past papers read the type to know how to show the
                    question, so a saved one can't become interactive or stop
                    being so. */}
                {question?.type === "ngn" ? (
                  <option value="ngn">Interactive format</option>
                ) : (
                  <>
                    <option value="mcq_single">Single answer</option>
                    <option value="mcq_multi">Multi answer</option>
                    <option value="image_based">Image based</option>
                    {!caseStudy && (
                      <option value="osce">OSCE (open answer)</option>
                    )}
                    {!question && allowInteractive && (
                      <option value="ngn">Interactive format</option>
                    )}
                  </>
                )}
              </AdminSelect>

              <AdminSelect
                label="Difficulty"
                name="difficulty"
                defaultValue={(question?.difficulty ?? "medium") as Difficulty}
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </AdminSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="stem">Question stem</Label>
              <Textarea
                id="stem"
                name="stem"
                required
                rows={6}
                value={stem}
                onChange={(e) => setStem(e.target.value)}
                placeholder="A 58-year-old man presents with…"
                aria-invalid={fieldError("stem") ? true : undefined}
              />
              <p
                className={cn(
                  "text-xs",
                  fieldError("stem") ? "text-destructive" : "text-muted-foreground"
                )}
              >
                {fieldError("stem") ?? "Plain text. This is what the student reads first."}
              </p>
            </div>

            <ImageUpload
              value={imagePath}
              onChange={setImagePath}
              required={type === "image_based"}
              error={fieldError("imagePath")}
            />
          </CardContent>
        </Card>

        {canEditItem ? (
          <NgnFields
            item={item}
            onChange={setItem}
            inCase={caseStudy !== null}
            issue={checkedItem.ok ? null : checkedItem.error}
            error={fieldError("ngn")}
          />
        ) : isNgn ? (
          <Card className="[--card-spacing:--spacing(5)]">
            <CardContent>
              <h2 className="font-display text-lg">Interactive question</h2>
              <p className="text-xs text-muted-foreground">
                Only platform admins can edit this question.
              </p>
            </CardContent>
          </Card>
        ) : isOsce ? (
          <Card className="[--card-spacing:--spacing(5)]">
            <CardContent className="space-y-1.5">
              <Label htmlFor="modelAnswer">Model answer</Label>
              <Textarea
                id="modelAnswer"
                name="modelAnswer"
                rows={6}
                value={modelAnswer}
                onChange={(e) => setModelAnswer(e.target.value)}
                placeholder="The essential findings, diagnosis and management the student should give…"
                aria-invalid={fieldError("modelAnswer") ? true : undefined}
              />
              <p
                className={cn(
                  "text-xs",
                  fieldError("modelAnswer")
                    ? "text-destructive"
                    : "text-muted-foreground"
                )}
              >
                {fieldError("modelAnswer") ??
                  "The AI grades each typed answer against this, and it is shown to the student once graded. Never visible before grading."}
              </p>
            </CardContent>
          </Card>
        ) : (
        <Card className="[--card-spacing:--spacing(5)]">
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg">Answer options</h2>
                <p className="text-xs text-muted-foreground">
                  {isMulti
                    ? "Mark at least two options correct."
                    : "Mark exactly one option correct."}
                </p>
              </div>
              <Badgeish
                tone={
                  isMulti
                    ? correctCount >= 2
                      ? "ok"
                      : "warn"
                    : correctCount === 1
                      ? "ok"
                      : "warn"
                }
              >
                {correctCount} correct
              </Badgeish>
            </div>

            {fieldError("options") && (
              <FormMessage error={fieldError("options")} />
            )}

            <ul className="space-y-2">
              {rows.map((row, index) => (
                <li
                  key={row.key}
                  className="flex items-start gap-2 rounded-lg border border-border p-2"
                >
                  <span className="mt-2 text-muted-foreground" aria-hidden="true">
                    <GripVertical className="size-4" />
                  </span>

                  <label className="mt-2 flex shrink-0 items-center gap-1.5 text-xs">
                    <input
                      type={isMulti ? "checkbox" : "radio"}
                      name="correctOption"
                      checked={row.isCorrect}
                      onChange={() => selectCorrect(row.key)}
                      className="size-4 accent-[var(--success)]"
                      aria-label={`Mark option ${index + 1} correct`}
                    />
                    Correct
                  </label>

                  <Input
                    value={row.label}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((r) =>
                          r.key === row.key ? { ...r, label: e.target.value } : r
                        )
                      )
                    }
                    placeholder={`Option ${String.fromCharCode(65 + index)}`}
                    aria-label={`Option ${index + 1} text`}
                    className="h-9 flex-1"
                  />

                  <div className="flex shrink-0 items-center">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={index === 0}
                      onClick={() =>
                        setRows((prev) => {
                          const next = [...prev];
                          [next[index - 1], next[index]] = [
                            next[index],
                            next[index - 1],
                          ];
                          return next;
                        })
                      }
                      aria-label={`Move option ${index + 1} up`}
                    >
                      ↑
                    </Button>
                    <RemoveOptionButton
                      index={index}
                      row={row}
                      disabled={rows.length <= 2}
                      onRemove={() =>
                        setRows((prev) => prev.filter((r) => r.key !== row.key))
                      }
                    />
                  </div>
                </li>
              ))}
            </ul>

            <Button
              type="button"
              variant="outline-muted"
              size="sm"
              disabled={rows.length >= 8}
              onClick={() =>
                setRows((prev) => [
                  ...prev,
                  { key: crypto.randomUUID(), label: "", isCorrect: false },
                ])
              }
            >
              <Plus data-icon="inline-start" />
              Add option
            </Button>
          </CardContent>
        </Card>
        )}

        <Card className="[--card-spacing:--spacing(5)]">
          <CardContent className="space-y-1.5">
            <Label htmlFor="explanation">Explanation</Label>
            <Textarea
              id="explanation"
              name="explanation"
              required
              rows={5}
              defaultValue={question?.explanation ?? ""}
              placeholder="Why the correct answer is correct…"
              aria-invalid={fieldError("explanation") ? true : undefined}
            />
            <p
              className={cn(
                "text-xs",
                fieldError("explanation")
                  ? "text-destructive"
                  : "text-muted-foreground"
              )}
            >
              {fieldError("explanation") ??
                "Shown in review mode after the test is submitted."}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Sidebar: publish + live preview */}
      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <Card className="[--card-spacing:--spacing(5)]">
          <CardContent className="space-y-4">
            {caseStudy ? (
              <p className="text-sm">
                A case study&apos;s questions are published together, from{" "}
                <Link
                  href={`/admin/questions/cases/${caseStudy.id}`}
                  className="font-medium text-primary underline-offset-4 hover:underline"
                >
                  its page
                </Link>
                .
              </p>
            ) : (
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                name="isPublished"
                defaultChecked={question?.is_published ?? false}
                className="size-4 accent-[var(--primary)]"
              />
              Published
            </label>
            )}
            {!caseStudy && (
              <p className="text-xs text-muted-foreground">
                Drafts are invisible to students and never enter a test.
              </p>
            )}

            {needsConfirm && (
              <div className="space-y-2 rounded-lg bg-destructive/10 p-3">
                <p className="text-xs text-destructive">
                  This question has been used in {usageCount} test
                  {usageCount === 1 ? "" : "s"}.{" "}
                  {isNgn
                    ? "Those keep the old answers; new tests get the new ones."
                    : "Changing the answer key will make past reviews disagree with the scores already given."}
                </p>
                <label className="flex items-start gap-2 text-xs text-destructive">
                  <input
                    type="checkbox"
                    name="confirmKeyChange"
                    value="true"
                    className="mt-0.5 size-4 accent-[var(--destructive)]"
                  />
                  I understand — change the answer key anyway
                </label>
              </div>
            )}

            {question && openReportCount > 0 && (
              <div className="space-y-2 rounded-lg bg-sun/15 p-3">
                <p className="text-xs">
                  {openReportCount} open report{openReportCount === 1 ? "" : "s"}{" "}
                  from students on this question.
                </p>
                {/* Offered, never assumed: auto-resolving on save would
                    close 41 "wrong key" reports over a comma fix. */}
                <label className="flex items-start gap-2 text-xs">
                  <input
                    type="checkbox"
                    name="resolveReports"
                    value="true"
                    className="mt-0.5 size-4 accent-[var(--primary)]"
                  />
                  Resolve {openReportCount === 1 ? "it" : "them"} as fixed when I
                  save
                </label>
              </div>
            )}

            <div className="flex gap-2 border-t border-border pt-4">
              <AdminSubmit className="flex-1">
                {question ? "Save changes" : "Create question"}
              </AdminSubmit>
              <Button variant="outline-muted" asChild>
                <Link href={basePath}>Cancel</Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        <QuestionPreview
          stem={stem}
          imagePath={imagePath}
          options={submittedRows.map((r) => ({
            label: r.label,
            isCorrect: r.isCorrect,
          }))}
          multi={isMulti}
          modelAnswer={isOsce ? modelAnswer : null}
          ngn={
            isNgn
              ? canEditItem
                ? checkedItem.ok
                  ? checkedItem.item
                  : "unfinished"
                : (storedNgn ?? { content: null, key: null })
              : null
          }
        />
      </aside>
    </form>
  );
}

/**
 * Removing an option means different things depending on the row:
 * a saved option gets retired on save (papers already sat keep it), an
 * unsaved one just disappears, and an untouched blank row isn't worth a
 * dialog at all.
 */
function RemoveOptionButton({
  index,
  row,
  disabled,
  onRemove,
}: {
  index: number;
  row: Row;
  disabled: boolean;
  onRemove: () => void;
}) {
  const label = `Remove option ${index + 1}`;
  const isBlankAndUnsaved = !row.id && row.label.trim().length === 0;

  if (isBlankAndUnsaved) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        disabled={disabled}
        onClick={onRemove}
        aria-label={label}
      >
        <Trash2 />
      </Button>
    );
  }

  return (
    <ConfirmAction
      size="icon-sm"
      disabled={disabled}
      triggerLabel={label}
      title="Remove this option?"
      confirmLabel="Remove option"
      onConfirm={onRemove}
      description={
        row.id ? (
          <>
            &ldquo;{row.label.trim() || "This option"}&rdquo; will be retired
            when you save. Papers students have already sat keep showing it;
            new tests won&apos;t include it.
          </>
        ) : (
          <>
            &ldquo;{row.label.trim()}&rdquo; hasn&apos;t been saved yet, so it
            will simply be discarded.
          </>
        )
      }
    >
      <Trash2 />
    </ConfirmAction>
  );
}

function Badgeish({
  tone,
  children,
}: {
  tone: "ok" | "warn";
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "rounded-full px-2.5 py-1 text-xs font-medium",
        tone === "ok"
          ? "bg-success/10 text-success"
          : "bg-destructive/10 text-destructive"
      )}
    >
      {children}
    </span>
  );
}
