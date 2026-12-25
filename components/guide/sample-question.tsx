"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import type { ChoiceSample, NgnSample } from "@/lib/guide-samples";
import { isComplete, type SlotMap } from "@/lib/ngn-core";
import { Button } from "@/components/ui/button";
import { AnswerOption, type AnswerState } from "@/components/test/answer-option";
import { ExplanationStrip } from "@/components/test/explanation-strip";
import { NgnQuestion } from "@/components/test/ngn/ngn-question";

/**
 * A practice question inside the guide, built from the same components as a
 * real test so the guide can't drift from the app. Nothing is saved or scored.
 * The key is in the browser from the start, which is fine only because these
 * are made-up samples (lib/guide-samples.ts).
 */
export function SampleQuestion({
  id,
  sample,
}: {
  /** Unique on the page: it names the radio group. */
  id: string;
  sample: ChoiceSample | NgnSample;
}) {
  const [picks, setPicks] = useState<string[]>([]);
  const [response, setResponse] = useState<SlotMap>({});
  const [checked, setChecked] = useState(false);

  const ready =
    sample.kind === "ngn" ? isComplete(sample.content, response) : picks.length > 0;

  function reset() {
    setPicks([]);
    setResponse({});
    setChecked(false);
  }

  return (
    <div className="space-y-4">
      <p className="font-display text-lg leading-relaxed">{sample.stem}</p>

      {sample.kind === "ngn" ? (
        <NgnQuestion
          // Remounted on reset: the number box keeps its own text.
          key={checked ? "checked" : "open"}
          content={sample.content}
          response={response}
          onChange={setResponse}
          review={checked ? sample.key : null}
        />
      ) : (
        <div className="space-y-2.5">
          {sample.options.map((option, i) => {
            const selected = picks.includes(option.id);
            const right = sample.correct.includes(option.id);
            let state: AnswerState = "idle";
            if (checked && selected) state = right ? "correct" : "incorrect";
            else if (checked && right) state = "missed";
            return (
              <AnswerOption
                key={option.id}
                id={option.id}
                groupName={`guide-${id}`}
                label={option.label}
                letter={"ABCDEFGH"[i]}
                multi={sample.multi}
                selected={selected}
                state={state}
                disabled={checked}
                onSelect={(picked) =>
                  setPicks((prev) =>
                    !sample.multi
                      ? [picked]
                      : prev.includes(picked)
                        ? prev.filter((p) => p !== picked)
                        : [...prev, picked]
                  )
                }
              />
            );
          })}
        </div>
      )}

      {checked && <ExplanationStrip explanation={sample.explanation} />}

      {checked ? (
        <Button variant="outline-muted" onClick={reset}>
          <RotateCcw data-icon="inline-start" />
          Try again
        </Button>
      ) : (
        <Button onClick={() => setChecked(true)} disabled={!ready}>
          Check answer
        </Button>
      )}
    </div>
  );
}
