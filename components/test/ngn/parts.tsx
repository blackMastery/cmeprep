"use client";

import { useState, type ReactNode } from "react";
import { Check, X } from "lucide-react";
import { picksIn, placeChoice, removeChoice, type SlotMap } from "@/lib/ngn-core";
import { cn } from "@/lib/utils";

/** What every format component takes. `review` is the answer key: pass it
 * only where the server has already served it (revealed or finished). */
export type NgnFormatProps<C> = {
  content: C;
  response: SlotMap;
  onChange: (next: SlotMap) => void;
  disabled: boolean;
  review: SlotMap | null;
};

export type PickState = "idle" | "correct" | "incorrect" | "missed";

export function pickState(
  review: SlotMap | null,
  response: SlotMap,
  slot: string,
  choiceId: string
): PickState {
  if (!review) return "idle";
  const picked = picksIn(response, slot).includes(choiceId);
  const right = picksIn(review, slot).includes(choiceId);
  if (picked) return right ? "correct" : "incorrect";
  return right ? "missed" : "idle";
}

const VERDICT: Record<Exclude<PickState, "idle">, string> = {
  correct: "your answer, correct",
  incorrect: "your answer, incorrect",
  missed: "correct answer, not chosen",
};

/** Icon plus words: right and wrong are never told apart by colour alone. */
export function PickMark({ state }: { state: PickState }) {
  if (state === "idle") return null;
  const Icon = state === "incorrect" ? X : Check;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 align-middle text-xs font-medium",
        state === "incorrect" ? "text-destructive" : "text-success"
      )}
    >
      <Icon className="size-3.5" strokeWidth={3} aria-hidden="true" />
      {state === "missed" && <span aria-hidden="true">Correct answer</span>}
      <span className="sr-only"> ({VERDICT[state]})</span>
    </span>
  );
}

export const stateClasses: Record<PickState, string> = {
  idle: "",
  correct: "border-success bg-success/10",
  incorrect: "border-destructive bg-destructive/10",
  missed: "border-dashed border-success/60 bg-success/5",
};

/** A graded slot: what was chosen, then anything correct that wasn't. */
export function SlotAnswer({
  slot,
  response,
  review,
  labelOf,
}: {
  slot: string;
  response: SlotMap;
  review: SlotMap;
  labelOf: (choiceId: string) => string;
}) {
  const picked = picksIn(response, slot);
  const missed = picksIn(review, slot).filter((id) => !picked.includes(id));
  return (
    <span className="inline-flex max-w-full flex-wrap items-center gap-1.5 align-middle">
      {picked.length === 0 && (
        <span className="rounded-lg border border-border px-2 py-0.5 text-sm text-muted-foreground">
          No answer
        </span>
      )}
      {[...picked, ...missed].map((id) => {
        const state = pickState(review, response, slot, id);
        return (
          <span
            key={id}
            className={cn(
              "inline-flex max-w-full items-center gap-1.5 rounded-lg border px-2 py-0.5 text-sm",
              stateClasses[state]
            )}
          >
            {labelOf(id)}
            <PickMark state={state} />
          </span>
        );
      })}
    </span>
  );
}

/**
 * Tap a choice, then the place it goes. Everything is a real button, so touch
 * and keyboard work the same way; dragging does the same two steps by mouse.
 */
export function usePlacement(
  response: SlotMap,
  onChange: (next: SlotMap) => void
) {
  const [armed, setArmed] = useState<string | null>(null);
  return {
    armed,
    arm: setArmed,
    toggle: (choiceId: string) =>
      setArmed((current) => (current === choiceId ? null : choiceId)),
    place: (slot: string, index: number) => {
      if (armed === null) return;
      onChange(placeChoice(response, slot, index, armed));
      setArmed(null);
    },
    clear: (slot: string, choiceId: string) =>
      onChange(removeChoice(response, slot, choiceId)),
  };
}

export type Placement = ReturnType<typeof usePlacement>;

export function ChoiceChip({
  choice,
  placement,
  used,
  disabled,
}: {
  choice: { id: string; label: string };
  placement: Placement;
  /** Already in a place; tapping it again picks it up to move it. */
  used: boolean;
  disabled: boolean;
}) {
  const armed = placement.armed === choice.id;
  return (
    <button
      type="button"
      disabled={disabled}
      draggable={!disabled}
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", choice.id);
        e.dataTransfer.effectAllowed = "move";
        placement.arm(choice.id);
      }}
      onDragEnd={() => placement.arm(null)}
      onClick={() => placement.toggle(choice.id)}
      aria-pressed={armed}
      className={cn(
        "inline-flex min-h-11 max-w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition-colors",
        "focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none",
        armed
          ? "border-primary bg-primary text-primary-foreground"
          : used
            ? "border-dashed border-border bg-muted text-muted-foreground"
            : "border-border bg-card",
        !disabled && !armed && "cursor-grab hover:border-primary/50 hover:bg-accent"
      )}
    >
      {used && !armed && <Check className="size-3.5 shrink-0" aria-hidden="true" />}
      {choice.label}
      {used && <span className="sr-only"> (already placed)</span>}
    </button>
  );
}

export function DropPlace({
  name,
  filled,
  accepts,
  placement,
  slot,
  index,
  disabled,
  className,
}: {
  /** Spoken name, e.g. "Blank 1". */
  name: string;
  filled: { id: string; label: string } | null;
  /** The choices allowed here. */
  accepts: readonly { id: string }[];
  placement: Placement;
  slot: string;
  index: number;
  disabled: boolean;
  className?: string;
}) {
  const ready =
    placement.armed !== null && accepts.some((c) => c.id === placement.armed);

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        if (ready) placement.place(slot, index);
        else if (filled && placement.armed === null) placement.clear(slot, filled.id);
      }}
      onDragOver={(e) => {
        if (ready && !disabled) e.preventDefault();
      }}
      onDrop={(e) => {
        e.preventDefault();
        if (ready && !disabled) placement.place(slot, index);
      }}
      aria-label={
        ready
          ? `Place in ${name}${filled ? `, replacing ${filled.label}` : ""}`
          : filled
            ? `${name}: ${filled.label}. Press to remove`
            : `${name}, empty`
      }
      className={cn(
        "inline-flex min-h-11 max-w-full items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-left align-middle text-sm transition-colors",
        "focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none",
        filled
          ? "border-primary bg-accent font-medium"
          : "border-dashed border-muted-foreground/50 text-muted-foreground",
        ready && "border-solid border-primary ring-2 ring-primary/30",
        className
      )}
    >
      {filled ? filled.label : name}
      {filled && !disabled && (
        <X className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
      )}
    </button>
  );
}

export function GroupHeading({ children }: { children: ReactNode }) {
  return (
    <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
      {children}
    </p>
  );
}
