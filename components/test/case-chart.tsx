"use client";

import { useState } from "react";
import { ChevronDown, ClipboardList } from "lucide-react";
import { CASE_SIZE, isNewPanel, visiblePanels, type ChartPanel } from "@/lib/nclex-core";
import { cn } from "@/lib/utils";
import { Markdown } from "@/components/markdown";

/**
 * The patient chart of a case study.
 *
 * In a test, key it by CASE and keep it mounted between that case's items:
 * the open/closed state and scroll position live here, and losing your place
 * in the chart at every Next would be maddening.
 */
export function CaseChart({
  panels,
  position,
  title,
  finished = false,
  className,
}: {
  panels: ChartPanel[];
  /** The item on screen, 1–6: later panels stay hidden. */
  position: number;
  /** Pass only on a finished paper: a title can name the diagnosis. */
  title?: string;
  /** Review: every panel, each saying when it was added. */
  finished?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(true);
  const shown = visiblePanels(panels, finished ? CASE_SIZE : position);
  const hasNew = !finished && shown.some((p) => isNewPanel(p, position));

  return (
    <section
      aria-label="Patient chart"
      className={cn("rounded-xl border border-border bg-card", className)}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={cn(
          "flex min-h-11 w-full items-center gap-2 rounded-xl px-4 py-2 text-left text-sm font-medium",
          "focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none",
          // Beside the question there is nothing to make room for.
          !finished && "lg:hidden"
        )}
      >
        <ClipboardList className="size-4 shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0">{title ?? "Patient chart"}</span>
        {hasNew && <NewMark />}
        <ChevronDown
          className={cn("ml-auto size-4 shrink-0 transition-transform", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>

      {!finished && (
        <h2 className="hidden items-center gap-2 border-b border-border px-4 py-3 text-sm font-medium lg:flex">
          <ClipboardList className="size-4 text-primary" aria-hidden="true" />
          Patient chart
          {/* The new panel is last, so it can sit below the scroll. */}
          {hasNew && <NewMark />}
        </h2>
      )}

      <div
        // Focusable, so the keyboard can scroll it.
        tabIndex={0}
        role="group"
        aria-label="Chart notes"
        className={cn(
          "space-y-5 overflow-auto border-t border-border px-4 py-4",
          "focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none focus-visible:ring-inset",
          finished ? "max-h-[32rem]" : "max-h-[45svh] lg:max-h-[calc(100svh-11rem)] lg:border-t-0",
          !open && (finished ? "hidden" : "hidden lg:block")
        )}
      >
        {shown.map((panel) => (
          <article key={panel.id}>
            <h3 className="mb-1 flex flex-wrap items-center gap-2 font-display text-sm font-semibold">
              {panel.title}
              {!finished && isNewPanel(panel, position) && <NewMark />}
              {finished && panel.visibleFrom > 1 && (
                <span className="text-xs font-normal text-muted-foreground">
                  Added at item {panel.visibleFrom}
                </span>
              )}
            </h3>
            <Markdown>{panel.bodyMd}</Markdown>
          </article>
        ))}
      </div>
    </section>
  );
}

function NewMark() {
  return (
    <span className="rounded-full bg-teal/15 px-2 py-0.5 text-xs font-medium text-teal">
      New
    </span>
  );
}
