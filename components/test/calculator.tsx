"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { Calculator as CalculatorIcon, Delete, GripHorizontal, X } from "lucide-react";
import {
  CALCULATOR_START,
  calculatorDisplay,
  keyFromKeyboard,
  pressKey,
  type CalculatorKey,
  type Operator,
} from "@/lib/calculator-core";
import type { NgnContent } from "@/lib/ngn-core";
import type { ScoringProfile } from "@/lib/supabase/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

/** On every question of an NCLEX-scored paper, as in the real exam, and on
 * calculation questions anywhere. */
export function hasCalculator(
  profile: ScoringProfile,
  question: { ngn: NgnContent | null } | undefined
): boolean {
  return profile === "nclex" || question?.ngn?.format === "numeric";
}

export function CalculatorButton({
  open,
  onToggle,
}: {
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <Button
      variant="outline-muted"
      size="icon"
      onClick={onToggle}
      aria-pressed={open}
      aria-label="Calculator"
      title="Calculator"
      className={cn(open && "border-primary text-primary")}
    >
      <CalculatorIcon />
    </Button>
  );
}

const SYMBOL: Record<Operator, string> = { "+": "+", "-": "−", "*": "×", "/": "÷" };

const KEYS: { key: CalculatorKey; text: string; name?: string; className?: string }[] = [
  { key: "7", text: "7" },
  { key: "8", text: "8" },
  { key: "9", text: "9" },
  { key: "/", text: SYMBOL["/"], name: "Divide" },
  { key: "clear", text: "C", name: "Clear" },
  { key: "4", text: "4" },
  { key: "5", text: "5" },
  { key: "6", text: "6" },
  { key: "*", text: SYMBOL["*"], name: "Multiply" },
  { key: "back", text: "", name: "Delete last digit" },
  { key: "1", text: "1" },
  { key: "2", text: "2" },
  { key: "3", text: "3" },
  { key: "-", text: SYMBOL["-"], name: "Subtract" },
  { key: "=", text: "=", name: "Equals", className: "row-span-2" },
  { key: "0", text: "0", className: "col-span-2" },
  { key: ".", text: ".", name: "Decimal point" },
  { key: "+", text: SYMBOL["+"], name: "Add" },
];

const MARGIN = 8;

/**
 * Never modal: the question must stay readable and answerable beside it. On
 * phones it takes its place in the page's bottom bar, so nothing is ever
 * stuck underneath; from `sm` up it floats and can be dragged by its top bar.
 */
export function Calculator({ onClose }: { onClose: () => void }) {
  const [state, setState] = useState(CALCULATOR_START);
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const grabRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const opener = document.activeElement;
    panelRef.current?.focus({ preventScroll: true });
    return () => {
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, []);

  // A smaller window must not leave it out of reach.
  useEffect(() => {
    const onResize = () => setPosition(null);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const press = (key: CalculatorKey) => setState((prev) => pressKey(prev, key));

  const drag = (e: PointerEvent) => {
    const panel = panelRef.current;
    if (!grabRef.current || !panel) return;
    const within = (n: number, max: number) => Math.max(MARGIN, Math.min(max - MARGIN, n));
    setPosition({
      x: within(e.clientX - grabRef.current.x, window.innerWidth - panel.offsetWidth),
      y: within(e.clientY - grabRef.current.y, window.innerHeight - panel.offsetHeight),
    });
  };

  return (
    <div
      ref={panelRef}
      data-calculator=""
      role="group"
      aria-label="Calculator"
      tabIndex={-1}
      style={
        position
          ? ({ "--calc-x": `${position.x}px`, "--calc-y": `${position.y}px` } as CSSProperties)
          : undefined
      }
      // Only its own keys, and only while focus is inside: everything else
      // still reaches the test's shortcuts.
      onKeyDown={(e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === "Escape") {
          e.stopPropagation();
          onClose();
          return;
        }
        const key = keyFromKeyboard(e.key);
        if (!key) return;
        // Stopped either way: in tutor mode Enter would check the answer.
        e.stopPropagation();
        // Tabbed to a button, Enter presses that button.
        if (e.key === "Enter" && e.target !== panelRef.current) return;
        e.preventDefault();
        press(key);
      }}
      className={cn(
        "border-t border-border bg-popover p-2 text-popover-foreground shadow-lg outline-none",
        "sm:fixed sm:z-40 sm:w-72 sm:rounded-xl sm:border sm:focus-visible:ring-3 sm:focus-visible:ring-ring/30",
        // Opens clear of the AI Tutor button in the corner.
        position ? "sm:top-(--calc-y) sm:left-(--calc-x)" : "sm:right-6 sm:bottom-32"
      )}
    >
      <div className="mb-2 flex items-center gap-2">
        <div
          className="hidden cursor-grab touch-none p-1 text-muted-foreground active:cursor-grabbing sm:block"
          onPointerDown={(e) => {
            const box = panelRef.current!.getBoundingClientRect();
            grabRef.current = { x: e.clientX - box.left, y: e.clientY - box.top };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={drag}
          onPointerUp={() => (grabRef.current = null)}
          onPointerCancel={() => (grabRef.current = null)}
          title="Drag to move"
          aria-hidden="true"
        >
          <GripHorizontal className="size-4" />
        </div>
        <output
          aria-live="polite"
          className="flex h-10 min-w-0 flex-1 items-center justify-end gap-2 rounded-lg border border-border bg-background px-3 text-xl tabular-nums"
        >
          {state.operator && (
            <span className="text-sm text-muted-foreground">{SYMBOL[state.operator]}</span>
          )}
          <span className={cn("truncate", state.error && "text-sm text-destructive")}>
            {calculatorDisplay(state)}
          </span>
        </output>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label="Close calculator"
        >
          <X />
        </Button>
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {KEYS.map(({ key, text, name, className }) => (
          <button
            key={key}
            type="button"
            // Focus stays on the panel, so typing carries on after a click
            // and Enter still means equals.
            onMouseDown={(e) => {
              e.preventDefault();
              panelRef.current?.focus({ preventScroll: true });
            }}
            onClick={() => press(key)}
            aria-label={name}
            className={cn(
              "flex min-h-10 touch-manipulation items-center justify-center rounded-lg border border-border bg-card text-base font-medium tabular-nums transition-colors select-none hover:bg-accent",
              "focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none",
              key === "=" && "border-primary bg-primary text-primary-foreground hover:bg-primary/90",
              className
            )}
          >
            {key === "back" ? <Delete className="size-4" aria-hidden="true" /> : text}
          </button>
        ))}
      </div>
    </div>
  );
}
