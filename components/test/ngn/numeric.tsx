"use client";

import { useState } from "react";
import {
  numericMatches,
  parseNumericAnswer,
  picksIn,
  ROUND_TO_LABEL,
  type NgnContentOf,
} from "@/lib/ngn-core";
import { cn } from "@/lib/utils";
import {
  PickMark,
  stateClasses,
  type NgnFormatProps,
} from "@/components/test/ngn/parts";

/** A typed number, for dosage questions. */
export function Numeric({
  content,
  response,
  onChange,
  disabled,
  review,
}: NgnFormatProps<NgnContentOf<"numeric">>) {
  const typed = picksIn(response, "answer")[0];
  // Kept apart from the response, which only ever holds a real number: the
  // server refuses anything else, and with it the whole batch being saved.
  const [text, setText] = useState(typed ?? "");

  if (review) {
    const [value, min, max] = ["value", "min", "max"].map((k) => picksIn(review, k)[0]);
    const state = numericMatches(review, typed) ? "correct" : "incorrect";
    return (
      <dl className="space-y-3 rounded-xl border border-border bg-card p-4 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <dt className="text-muted-foreground">Your answer</dt>
          <dd>
            {typed === undefined ? (
              "No answer"
            ) : (
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 tabular-nums",
                  stateClasses[state]
                )}
              >
                {typed} {content.unit}
                <PickMark state={state} />
              </span>
            )}
          </dd>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <dt className="text-muted-foreground">Correct answer</dt>
          <dd className="font-medium tabular-nums">
            {value} {content.unit}
            {min !== undefined && max !== undefined && (
              <span className="font-normal text-muted-foreground">
                {" "}
                ({min} to {max} accepted)
              </span>
            )}
          </dd>
        </div>
      </dl>
    );
  }

  // A lone point is a number being started, not a mistake.
  const invalid =
    text.trim() !== "" && text.trim() !== "." && parseNumericAnswer(text) === null;

  return (
    <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-3">
        <input
          // Not type="number": scrolling over one can change the answer, and
          // browsers disagree about decimals.
          type="text"
          inputMode="decimal"
          autoComplete="off"
          maxLength={20}
          value={text}
          disabled={disabled}
          onChange={(e) => {
            const next = e.target.value;
            setText(next);
            onChange({ answer: parseNumericAnswer(next) === null ? [] : [next.trim()] });
          }}
          aria-label={`Your answer in ${content.unit}`}
          aria-invalid={invalid}
          aria-describedby="numeric-help"
          className="h-12 w-36 rounded-lg border border-input bg-background px-3 text-lg tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 aria-invalid:border-destructive"
        />
        <span className="text-base font-medium">{content.unit}</span>
      </div>
      <p
        id="numeric-help"
        role={invalid ? "alert" : undefined}
        className={cn(
          "mt-2 text-sm",
          invalid ? "text-destructive" : "text-muted-foreground"
        )}
      >
        {invalid
          ? "Use digits and one decimal point only, like 12.5. This answer isn't saved yet."
          : `Round to the nearest ${ROUND_TO_LABEL[content.roundTo]}.`}
      </p>
    </div>
  );
}
