"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  createSaveQueue,
  readSaveReply,
  type SendResult,
} from "@/lib/autosave-core";
import type { SlotMap } from "@/lib/ngn-core";
import type { TakeQuestion } from "@/lib/tests";
import type { SaveState } from "@/components/test/autosave-indicator";

const AUTOSAVE_DEBOUNCE_MS = 800;
const RETRY_MS = 5_000;
const SAVE_TIMEOUT_MS = 10_000;

export type LocalAnswer = {
  selected: string[];
  /** OSCE free text. The OSCE runner seeds this for EVERY question (so the
   * payload rows stay uniform); MCQ runners leave it undefined and it never
   * enters their payloads. */
  text?: string;
  /** NGN items only: slot id → chosen choice ids. */
  response?: SlotMap;
  flagged: boolean;
};

/**
 * The staged-answer machinery shared by the exam, tutor and OSCE runners:
 * local answer state, the debounced PATCH autosave, and the pagehide beacon
 * flush. The queue itself (one save at a time, what counts as saved) is in
 * lib/autosave-core.ts. All runners depend on its exact save semantics.
 */
export function useAnswerAutosave(testId: string, questions: TakeQuestion[]) {
  const [answers, setAnswers] = useState<Map<string, LocalAnswer>>(() => {
    const initial = new Map<string, LocalAnswer>();
    for (const q of questions) {
      initial.set(q.questionId, {
        selected: q.selectedOptionIds,
        ...(q.type === "osce" ? { text: q.answerText ?? "" } : {}),
        ...(q.type === "ngn" ? { response: q.response ?? {} } : {}),
        flagged: q.flagged,
      });
    }
    return initial;
  });

  const [saveState, setSaveState] = useState<SaveState>("idle");

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timeSpent = useRef<Map<string, number>>(new Map());
  const mountedRef = useRef(false);
  // Set in an effect below: flush can't name itself for its own retry.
  const flushRef = useRef<() => Promise<boolean>>(async () => false);

  /** Start of the current, not-yet-banked stint on the displayed question. */
  const stintStartedAtRef = useRef<number>(0);

  /** Start the clock for the question now on screen. */
  const beginStint = useCallback(() => {
    stintStartedAtRef.current = Date.now();
  }, []);

  /**
   * Bank the time spent on `questionId` since the last accrual and restart
   * the stint clock.
   *
   * Must be called BEFORE scheduling a save, not only when the question is
   * left: the autosave fires ~800ms after the answer while the learner is
   * still on the question, so a total banked only on exit was always written
   * as 0 — and the question is clean by then, so nothing ever corrected it.
   * Every exam attempt landed with time_spent_sec = 0, which is what made the
   * org pacing signal read "about 0s per question".
   *
   * Resetting the clock on each accrual is what keeps the exit accrual from
   * double-counting the stint this call just banked.
   */
  const accrueTime = useCallback((questionId: string) => {
    const now = Date.now();
    const elapsed = Math.round((now - stintStartedAtRef.current) / 1000);
    stintStartedAtRef.current = now;
    const spent = timeSpent.current;
    spent.set(questionId, (spent.get(questionId) ?? 0) + elapsed);
  }, []);

  // The debounced flush runs ~800ms after a click, but a callback closed over
  // `answers` would serialize the value from the render that scheduled it —
  // i.e. always one interaction stale, silently dropping the user's most
  // recent answer or flag. Reading through a ref at flush time fixes that.
  // Synced in an effect (not during render) so concurrent rendering stays safe;
  // the commit lands long before the debounce fires.
  const answersRef = useRef(answers);
  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  const buildPayload = useCallback(
    (ids: string[]) => ({
      answers: ids.flatMap((questionId) => {
        const answer = answersRef.current.get(questionId);
        if (!answer) return [];
        return [
          {
            questionId,
            selectedOptionIds: answer.selected,
            ...(answer.text !== undefined ? { answerText: answer.text } : {}),
            // With every save of the question, a flag included: the row is
            // upserted whole, so leaving it out would clear it.
            ...(answer.response !== undefined ? { response: answer.response } : {}),
            flagged: answer.flagged,
            timeSpentSec: timeSpent.current.get(questionId) ?? 0,
          },
        ];
      }),
    }),
    []
  );

  const [queue] = useState(() => createSaveQueue(setSaveState));

  const send = useCallback(
    async (ids: string[]): Promise<SendResult> => {
      const payload = buildPayload(ids);
      if (payload.answers.length === 0) return "saved";
      const res = await fetch(`/api/tests/${testId}/answers`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        // Later saves and the submit wait for this one, so it can't hang.
        signal: AbortSignal.timeout(SAVE_TIMEOUT_MS),
      });
      return readSaveReply(res.status, await res.json().catch(() => null));
    },
    [buildPayload, testId]
  );

  // Fade the confirmation back out.
  useEffect(() => {
    if (saveState !== "saved") return;
    const timer = setTimeout(() => setSaveState("idle"), 2500);
    return () => clearTimeout(timer);
  }, [saveState]);

  /**
   * Save everything outstanding, waiting for a save already on its way.
   * Resolves to false when something is still unsaved: check it before
   * submitting or leaving. Tries again by itself after a failure.
   */
  const flush = useCallback(async (): Promise<boolean> => {
    const saved = await queue.flush(send);
    if (!saved && mountedRef.current) {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => void flushRef.current(), RETRY_MS);
    }
    return saved;
  }, [queue, send]);
  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  const scheduleSave = useCallback(
    (questionId: string) => {
      queue.mark(questionId);
      setSaveState("saving");
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => void flush(), AUTOSAVE_DEBOUNCE_MS);
    },
    [flush, queue]
  );

  /** Stop the debounce timer (before an explicit flush, e.g. submit). */
  const cancelPendingFlush = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  /**
   * Tutor mode: once a question is revealed its staged answer is locked
   * server-side — drop any pending save so the runner doesn't try (and the
   * indicator doesn't claim) to save a selection the server would ignore.
   * Call only AFTER the reveal succeeded, or the staged selection is
   * orphaned with no retry path.
   */
  const markClean = useCallback((questionId: string) => {
    queue.clean(questionId);
    // scheduleSave already flipped the indicator to "saving"; if this was
    // the only dirty question, the debounced flush will no-op and nothing
    // else would ever resolve the state — it would read "Saving…" forever.
    if (queue.unsaved().length === 0) {
      setSaveState((s) => (s === "saving" ? "idle" : s));
    }
  }, [queue]);

  // Don't leave timers running after the test screen goes away.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  // ── Flush pending work when the page goes away (tab close, phone lock).
  useEffect(() => {
    const onHide = () => {
      // Saves in flight too: the browser may cancel them with the page.
      const ids = queue.unsaved();
      if (ids.length === 0) return;
      const payload = buildPayload(ids);
      if (payload.answers.length === 0) return;
      // sendBeacon survives unload where fetch may not. It can only POST,
      // which the route accepts for this alone.
      navigator.sendBeacon?.(
        `/api/tests/${testId}/answers?beacon=1`,
        new Blob([JSON.stringify(payload)], { type: "application/json" })
      );
    };
    // Phones often drop a hidden page without ever firing pagehide.
    const onVisibility = () => {
      if (document.visibilityState === "hidden") onHide();
    };
    // On window: pagehide never reaches a listener on document.
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [buildPayload, queue, testId]);

  return {
    answers,
    setAnswers,
    saveState,
    scheduleSave,
    flush,
    cancelPendingFlush,
    markClean,
    timeSpent,
    accrueTime,
    beginStint,
  };
}
