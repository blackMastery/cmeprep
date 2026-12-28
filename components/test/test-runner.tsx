"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Flag,
  LayoutGrid,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { isAnswered, type SlotMap } from "@/lib/ngn-core";
import type { TakeState } from "@/lib/tests";
import type { OpenReport } from "@/lib/question-reports";
import { cn } from "@/lib/utils";
import { questionImageUrl } from "@/lib/storage";
import { QuestionImage } from "@/components/test/question-image";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { CASE_SIZE } from "@/lib/nclex-core";
import { CaseChart } from "@/components/test/case-chart";
import { AnswerOption } from "@/components/test/answer-option";
import { NgnQuestion } from "@/components/test/ngn/ngn-question";
import { TranslateControl } from "@/components/test/translate-control";
import { TranslationNotice } from "@/components/test/translation-notice";
import { TranslationChrome } from "@/components/test/translation-chrome";
import { useQuestionTranslation } from "@/components/test/use-question-translation";
import {
  optionTranslation,
  seedTakeTranslations,
  translatedAttrs,
} from "@/lib/translation-ui-core";
import { QuestionPalette } from "@/components/test/question-palette";
import {
  Calculator,
  CalculatorButton,
  hasCalculator,
} from "@/components/test/calculator";
import { TestTimer } from "@/components/test/test-timer";
import { SubmitDialog } from "@/components/test/submit-dialog";
import { AutosaveIndicator } from "@/components/test/autosave-indicator";
import { useAnswerAutosave } from "@/components/test/use-answer-autosave";
import { ReportQuestionTap } from "@/components/report-question";

const LETTERS = "ABCDEFGH".split("");

/** How long to keep trying to save once time is up. With one save's timeout on
 * top it still ends inside the server's 30s grace (SUBMIT_GRACE_SEC). */
const EXPIRY_SAVE_MS = 15_000;

/** The timed exam runner. Tutor sessions render TutorRunner instead. */
export function TestRunner({
  state,
  initialReports = [],
  enabledLanguageCodes = [],
  initialLanguage = null,
}: {
  state: TakeState;
  /** The student's open reports on this paper's questions. */
  initialReports?: OpenReport[];
  /** Translation languages the admin has switched on; empty = feature off. */
  enabledLanguageCodes?: string[];
  /** tests.language, else the profile default. */
  initialLanguage?: string | null;
}) {
  const router = useRouter();
  const { test, questions } = state;

  // Owned here, not by the tap: it remounts per question and would forget
  // an in-session toggle the moment the student navigated away and back.
  const [reports, setReports] = useState<Map<string, OpenReport>>(
    () => new Map(initialReports.map((r) => [r.questionId, r]))
  );
  const setReport = useCallback((questionId: string, next: OpenReport | null) => {
    setReports((prev) => {
      const copy = new Map(prev);
      if (next) copy.set(questionId, next);
      else copy.delete(questionId);
      return copy;
    });
  }, []);

  const [index, setIndex] = useState(() => {
    const firstUnanswered = questions.findIndex(
      (q) => !isAnswered(q, { selected: q.selectedOptionIds, response: q.response })
    );
    return firstUnanswered === -1 ? 0 : firstUnanswered;
  });

  const {
    answers,
    setAnswers,
    saveState,
    scheduleSave,
    flush,
    cancelPendingFlush,
    accrueTime,
    beginStint,
  } = useAnswerAutosave(test.id, questions);

  const [submitting, setSubmitting] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [calculatorOpen, setCalculatorOpen] = useState(false);

  // Per-question Translate: seeded from the page's cached translations, grown
  // by clicks. The clock keeps running while a translation is fetched — the
  // student chose to spend that time.
  const translation = useQuestionTranslation({
    testId: test.id,
    enabledLanguageCodes,
    initialLanguage,
    initial: () => seedTakeTranslations(questions),
  });

  // Stable (reads the latest state through a ref), so the key handler below
  // doesn't re-subscribe on every translation state change.
  const { toggle: toggleTranslation } = translation;

  const current = questions[index];

  // ── Track per-question time
  useEffect(() => {
    if (!current) return;
    const questionId = current.questionId;
    beginStint();

    // Bank whatever is left of the stint on the way out; answering already
    // banked (and reset) the part before the save, so this cannot double up.
    return () => accrueTime(questionId);
  }, [current, accrueTime, beginStint]);

  const select = useCallback(
    (optionId: string) => {
      if (!current) return;
      const multi = current.type === "mcq_multi";

      setAnswers((prev) => {
        const next = new Map(prev);
        const existing = next.get(current.questionId) ?? {
          selected: [],
          flagged: false,
        };
        const selected = multi
          ? existing.selected.includes(optionId)
            ? existing.selected.filter((id) => id !== optionId)
            : [...existing.selected, optionId]
          : [optionId];
        next.set(current.questionId, { ...existing, selected });
        return next;
      });

      // Before the save, not after: the debounced flush reads timeSpent.
      accrueTime(current.questionId);
      scheduleSave(current.questionId);
    },
    [accrueTime, current, scheduleSave, setAnswers]
  );

  const respond = useCallback(
    (response: SlotMap) => {
      if (!current) return;
      setAnswers((prev) => {
        const next = new Map(prev);
        const existing = next.get(current.questionId) ?? {
          selected: [],
          flagged: false,
        };
        next.set(current.questionId, { ...existing, response });
        return next;
      });
      accrueTime(current.questionId);
      scheduleSave(current.questionId);
    },
    [accrueTime, current, scheduleSave, setAnswers]
  );

  const toggleFlag = useCallback(() => {
    if (!current) return;
    setAnswers((prev) => {
      const next = new Map(prev);
      const existing = next.get(current.questionId) ?? {
        selected: [],
        flagged: false,
      };
      next.set(current.questionId, {
        ...existing,
        flagged: !existing.flagged,
      });
      return next;
    });
    accrueTime(current.questionId);
    scheduleSave(current.questionId);
  }, [accrueTime, current, scheduleSave, setAnswers]);

  const go = useCallback(
    (nextIndex: number) => {
      setIndex(Math.max(0, Math.min(questions.length - 1, nextIndex)));
      setPaletteOpen(false);
    },
    [questions.length]
  );

  const postSubmit = useCallback(async (): Promise<boolean> => {
    try {
      const res = await fetch(`/api/tests/${test.id}/submit`, {
        method: "POST",
      });
      return res.ok || res.status === 409;
    } catch {
      return false;
    }
  }, [test.id]);

  const submit = useCallback(async () => {
    setSubmitting(true);
    cancelPendingFlush();
    // Submitting is final and scores what the server holds, so an answer
    // that didn't save would be marked blank. Stay here instead.
    if (!(await flush())) {
      toast.error(
        "Your latest answers aren't saved yet, so the test wasn't submitted. Check your connection and try again."
      );
      setSubmitting(false);
      return;
    }
    if (!(await postSubmit())) {
      toast.error("Could not submit your test. Try again.");
      setSubmitting(false);
      return;
    }
    router.replace(`/tests/${test.id}/results`);
  }, [cancelPendingFlush, flush, postSubmit, router, test.id]);

  const handleExpire = useCallback(async () => {
    if (submitting) return;
    setSubmitting(true);
    cancelPendingFlush();
    // Out of time there is no going back to the test: keep trying to save
    // while the server still accepts answers, then submit what it has.
    const giveUpAt = Date.now() + EXPIRY_SAVE_MS;
    while (!(await flush()) && Date.now() < giveUpAt) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    // If this fails, the results page finalizes an expired test anyway.
    await postSubmit();
    router.replace(`/tests/${test.id}/results`);
  }, [cancelPendingFlush, flush, postSubmit, router, submitting, test.id]);

  // ── Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      // Radios and selects included: they use letters and arrows themselves.
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      // Ctrl/Cmd+C is copy, not option C.
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === "ArrowRight") go(index + 1);
      else if (e.key === "ArrowLeft") go(index - 1);
      else if (e.key.toLowerCase() === "f") toggleFlag();
      // T only flips a translation that already exists — a stray keypress
      // can never start a paid request.
      else if (e.key.toLowerCase() === "t") {
        if (current) toggleTranslation(current.questionId);
      } else if (current?.type !== "ngn") {
        const pos = LETTERS.indexOf(e.key.toUpperCase());
        if (pos >= 0 && current && pos < current.options.length) {
          select(current.options[pos].id);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, go, index, select, toggleFlag, toggleTranslation]);

  const paletteEntries = useMemo(
    () =>
      questions.map((q, i) => {
        const a = answers.get(q.questionId);
        return {
          index: i,
          caseId: q.case?.id ?? null,
          answered: isAnswered(q, a),
          flagged: a?.flagged ?? false,
        };
      }),
    [answers, questions]
  );

  const unansweredCount = paletteEntries.filter((e) => !e.answered).length;

  if (!current) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="text-muted-foreground">
          This test has no questions. Please start a new one.
        </p>
      </div>
    );
  }

  const answer = answers.get(current.questionId);
  const isMulti = current.type === "mcq_multi";
  const shown = translation.translationFor(current.questionId);
  const stemAttrs = translatedAttrs(shown?.language ?? null);
  const chart = current.case ? (state.charts[current.case.id] ?? null) : null;
  const calculatorShown = hasCalculator(test.scoring_profile, current);
  // A chart beside the question needs the extra width.
  const pageWidth = chart ? "max-w-7xl" : "max-w-5xl";

  const palette = (
    <QuestionPalette entries={paletteEntries} current={index} onJump={go} />
  );

  return (
    <div className="flex min-h-svh flex-col bg-background">
      {/* Sticky top bar: timer, progress, autosave */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
        <div className={cn("mx-auto flex h-14 w-full items-center gap-3 px-4", pageWidth)}>
          <span className="text-sm font-medium tabular-nums">
            {index + 1}
            <span className="text-muted-foreground">/{questions.length}</span>
          </span>

          <AutosaveIndicator state={saveState} />

          <div className="ml-auto flex items-center gap-2">
            {/* Exam tests always have a deadline (CHECK-constrained); tutor
                sessions never reach this runner — take/page.tsx routes them
                to TutorRunner. */}
            {test.expires_at !== null && (
              <TestTimer
                expiresAt={test.expires_at}
                serverNow={state.serverNow}
                onExpire={handleExpire}
              />
            )}

            {calculatorShown && (
              <CalculatorButton
                open={calculatorOpen}
                onToggle={() => setCalculatorOpen((v) => !v)}
              />
            )}

            {/* Palette as a sheet on mobile */}
            <Sheet open={paletteOpen} onOpenChange={setPaletteOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="outline-muted"
                  size="icon"
                  className="lg:hidden"
                  aria-label="Open question palette"
                >
                  <LayoutGrid />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-[85vw] max-w-sm p-6">
                <SheetTitle className="mb-4 font-display text-lg">
                  Questions
                </SheetTitle>
                {palette}
              </SheetContent>
            </Sheet>
          </div>
        </div>

        {/* Teal: this is forward progress through the paper, not a resource
            being used up. */}
        <div
          className="h-0.5 bg-teal transition-[width] duration-300"
          style={{ width: `${((index + 1) / questions.length) * 100}%` }}
          aria-hidden="true"
        />
      </header>

      <div
        className={cn(
          "mx-auto flex w-full flex-1 gap-8 px-4 py-6 lg:py-10",
          pageWidth
        )}
      >
        <div
          className={cn(
            "flex min-w-0 flex-1",
            chart && "flex-col gap-5 lg:flex-row lg:gap-8"
          )}
        >
          {chart && current.case && (
            <CaseChart
              key={current.case.id}
              panels={chart}
              position={current.case.position}
              className="lg:sticky lg:top-24 lg:w-1/2 lg:shrink-0 lg:self-start"
            />
          )}
          {/* Question column */}
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{current.subjectName}</Badge>
              {current.case && (
                <Badge variant="outline">
                  Case study · {current.case.position} of {CASE_SIZE}
                </Badge>
              )}
              {/* The right-hand cluster keeps its alignment whether or not the
                  Translate control renders (it doesn't when no language is on). */}
              <span className="ml-auto flex items-center gap-2">
                {current.translatable && (
                  <TranslateControl api={translation} questionId={current.questionId} />
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={toggleFlag}
                  className={cn(answer?.flagged && "text-primary")}
                  aria-pressed={answer?.flagged ?? false}
                >
                  <Flag
                    className={cn(answer?.flagged && "fill-current")}
                    data-icon="inline-start"
                  />
                  {answer?.flagged ? "Flagged" : "Flag"}
                </Button>
              </span>
            </div>

            <TranslationNotice api={translation} />

            {/* The question stem is the hero — brand face, generous leading */}
            <h1
              className="font-display text-xl leading-relaxed text-foreground sm:text-2xl sm:leading-relaxed"
              {...stemAttrs}
            >
              {shown?.stem ?? current.stem}
            </h1>

            {questionImageUrl(current.imagePath) && (
              <div className="mt-4">
                <QuestionImage src={questionImageUrl(current.imagePath)!} />
              </div>
            )}

            {/* A small text link under the stem, no shortcut — deliberately
                unlike the review flag above. */}
            <div className="mt-2">
              <ReportQuestionTap
                testId={test.id}
                questionId={current.questionId}
                report={reports.get(current.questionId) ?? null}
                onChange={(next) => setReport(current.questionId, next)}
                language={shown?.language}
              />
            </div>

            {isMulti && (
              <p className="mt-3 text-sm font-medium text-primary">
                Select all that apply.
              </p>
            )}

            {current.type === "ngn" && (
              <div className="mt-6">
                <NgnQuestion
                  key={current.questionId}
                  content={current.ngn}
                  response={answer?.response ?? null}
                  onChange={respond}
                />
              </div>
            )}

            <div className="mt-6 space-y-3">
              {current.options.map((opt, i) => (
                <AnswerOption
                  key={opt.id}
                  id={opt.id}
                  groupName={`q-${current.questionId}`}
                  letter={LETTERS[i] ?? String(i + 1)}
                  multi={isMulti}
                  selected={answer?.selected.includes(opt.id) ?? false}
                  onSelect={select}
                  {...optionTranslation(shown, opt)}
                />
              ))}
            </div>

            {/* Desktop nav */}
            <div className="mt-8 hidden items-center gap-3 sm:flex">
              <Button
                variant="outline-muted"
                onClick={() => go(index - 1)}
                disabled={index === 0}
              >
                <ChevronLeft data-icon="inline-start" />
                Previous
              </Button>

              {index === questions.length - 1 ? (
                <SubmitDialog
                  unanswered={unansweredCount}
                  total={questions.length}
                  submitting={submitting}
                  onConfirm={submit}
                />
              ) : (
                <Button onClick={() => go(index + 1)} className="ml-auto">
                  Next
                  <ChevronRight data-icon="inline-end" />
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Desktop palette */}
        <aside className="hidden w-56 shrink-0 lg:block">
          <div className="sticky top-24 rounded-xl border border-border bg-card p-4">
            {palette}
            <div className="mt-4 border-t border-border pt-4">
              <SubmitDialog
                unanswered={unansweredCount}
                total={questions.length}
                submitting={submitting}
                onConfirm={submit}
                fullWidth
              />
            </div>
          </div>
        </aside>
      </div>

      {/* Bottom bar. On phones the calculator sits in it, above the buttons, so
          the page can always scroll clear of both; from sm up it floats. */}
      <div className="sticky bottom-0 z-30 sm:static">
        {calculatorShown && calculatorOpen && (
          <Calculator onClose={() => setCalculatorOpen(false)} />
        )}
        {/* Mobile nav — thumb reachable */}
        <div className="border-t border-border bg-background/95 px-4 py-3 backdrop-blur sm:hidden">
          <div className="flex items-center gap-2">
            <Button
              variant="outline-muted"
              size="icon-lg"
              onClick={() => go(index - 1)}
              disabled={index === 0}
              aria-label="Previous question"
            >
              <ChevronLeft />
            </Button>

            {index === questions.length - 1 ? (
              <SubmitDialog
                unanswered={unansweredCount}
                total={questions.length}
                submitting={submitting}
                onConfirm={submit}
                fullWidth
              />
            ) : (
              <Button
                size="lg"
                className="flex-1"
                onClick={() => go(index + 1)}
              >
                Next
                <ChevronRight data-icon="inline-end" />
              </Button>
            )}
          </div>
        </div>
      </div>

      {submitting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="size-6 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Submitting your test…</p>
          </div>
        </div>
      )}

      <TranslationChrome api={translation} />
    </div>
  );
}
