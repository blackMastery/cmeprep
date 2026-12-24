"use client";

import { picksIn, type NgnContentOf } from "@/lib/ngn-core";
import { cn } from "@/lib/utils";
import {
  PickMark,
  pickState,
  stateClasses,
  type NgnFormatProps,
} from "@/components/test/ngn/parts";

const SLOT = "text";

export function Highlight({
  content,
  response,
  onChange,
  disabled,
  review,
}: NgnFormatProps<NgnContentOf<"highlight">>) {
  const picks = picksIn(response, SLOT);

  function toggle(id: string) {
    if (disabled) return;
    onChange({
      ...response,
      [SLOT]: picks.includes(id) ? picks.filter((p) => p !== id) : [...picks, id],
    });
  }

  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-4 text-[0.95rem] leading-9 sm:p-5">
      {content.blocks.map((block, b) => (
        <p key={b} className="whitespace-pre-line">
          {block.segments.map((segment, i) => {
            if (!segment.id) return <span key={i}>{segment.text}</span>;
            const id = segment.id;
            const picked = picks.includes(id);
            const state = pickState(review, response, SLOT, id);
            return (
              // A span, not a <button>: browsers lay buttons out as solid
              // blocks, so a long phrase couldn't wrap with the sentence.
              <span
                key={i}
                role="button"
                tabIndex={disabled ? -1 : 0}
                aria-pressed={picked}
                aria-disabled={disabled}
                onClick={() => toggle(id)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" && e.key !== " ") return;
                  e.preventDefault();
                  toggle(id);
                }}
                className={cn(
                  "rounded-md border box-decoration-clone px-1.5 py-1 transition-colors",
                  "focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none",
                  !disabled && "cursor-pointer",
                  state !== "idle"
                    ? stateClasses[state]
                    : picked
                      ? // Underlined too: selected must not rest on colour.
                        "border-primary bg-primary/15 font-medium underline decoration-primary decoration-2 underline-offset-4"
                      : "border-dotted border-muted-foreground/40",
                  !disabled && !picked && "hover:bg-accent"
                )}
              >
                {segment.text}
                {state !== "idle" && " "}
                <PickMark state={state} />
              </span>
            );
          })}
        </p>
      ))}
    </div>
  );
}
