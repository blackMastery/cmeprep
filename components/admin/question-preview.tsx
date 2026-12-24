"use client";

import { useState } from "react";
import type { NgnContent, SlotMap } from "@/lib/ngn-core";
import { questionImageUrl } from "@/lib/storage";
import { Card, CardContent } from "@/components/ui/card";
import { AnswerOption } from "@/components/test/answer-option";
import { NgnQuestion } from "@/components/test/ngn/ngn-question";
import { QuestionImage } from "@/components/test/question-image";

const LETTERS = "ABCDEFGH".split("");

/**
 * Live student-view preview.
 *
 * Renders from local editor state only — it must never read
 * `question_options_public`, which by definition cannot see an unpublished
 * question. Reuses the real AnswerOption so what the admin sees is what the
 * student gets.
 */
export function QuestionPreview({
  stem,
  imagePath,
  options,
  multi,
  modelAnswer = null,
  ngn = null,
}: {
  stem: string;
  imagePath: string | null;
  options: { label: string; isCorrect: boolean }[];
  multi: boolean;
  /** Non-null = OSCE: render the free-text answer box instead of options. */
  modelAnswer?: string | null;
  /** Non-null = interactive: render the item instead of options.
   * "unfinished" while the editor holds something that can't be shown yet. */
  ngn?: { content: NgnContent | null; key: SlotMap | null } | "unfinished" | null;
}) {
  const [showKey, setShowKey] = useState(false);
  const imageUrl = questionImageUrl(imagePath);

  return (
    <Card className="[--card-spacing:--spacing(5)]">
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-medium text-muted-foreground">
            Student preview
          </h2>
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={showKey}
              onChange={(e) => setShowKey(e.target.checked)}
              className="size-3.5 accent-[var(--success)]"
            />
            Show key
          </label>
        </div>

        <div className="rounded-lg bg-background p-3">
          <p className="font-display text-sm leading-relaxed">
            {stem.trim() || (
              <span className="text-muted-foreground">
                The stem will appear here…
              </span>
            )}
          </p>

          {imageUrl && (
            <div className="mt-3">
              <QuestionImage src={imageUrl} alt="" maxHeight={160} />
            </div>
          )}

          {multi && (
            <p className="mt-2 text-xs font-medium text-primary">
              Select all that apply.
            </p>
          )}

          {ngn === "unfinished" ? (
            <p className="mt-3 text-sm text-muted-foreground">
              The question will appear here once its choices and answers are
              filled in.
            </p>
          ) : ngn !== null ? (
            <div className="mt-3">
              <NgnQuestion
                content={ngn.content}
                response={null}
                review={showKey ? ngn.key : null}
                disabled
              />
            </div>
          ) : modelAnswer !== null ? (
            <div className="mt-3 space-y-2">
              <div className="rounded-lg border border-input bg-card px-3 py-2.5 text-sm text-muted-foreground">
                Type your answer…
              </div>
              {showKey && (
                <div className="rounded-lg border-l-2 border-teal bg-teal/5 px-3 py-2.5">
                  <p className="mb-1 text-xs font-semibold tracking-wide text-teal uppercase">
                    Model answer
                  </p>
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">
                    {modelAnswer.trim() || (
                      <span className="text-muted-foreground">
                        The model answer will appear here…
                      </span>
                    )}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-3 space-y-2">
              {options.map((opt, i) => (
                <AnswerOption
                  key={i}
                  id={`preview-${i}`}
                  groupName="preview"
                  label={opt.label || `Option ${LETTERS[i] ?? i + 1}`}
                  letter={LETTERS[i] ?? String(i + 1)}
                  multi={multi}
                  selected={false}
                  state={showKey && opt.isCorrect ? "missed" : "idle"}
                  disabled
                />
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
