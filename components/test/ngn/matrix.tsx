"use client";

import { useId } from "react";
import { picksIn, type NgnContentOf } from "@/lib/ngn-core";
import { cn } from "@/lib/utils";
import {
  PickMark,
  pickState,
  stateClasses,
  type NgnFormatProps,
} from "@/components/test/ngn/parts";

/**
 * One radio group per row. The same elements are a table where there is
 * room and a card per row where there isn't. Measured on the container, not
 * the window: the admin preview is a narrow column on a wide screen. Rendering two versions and hiding one would put two
 * radios with the same name on the page, and the hidden one would win.
 */
export function Matrix({
  content,
  response,
  onChange,
  disabled,
  review,
}: NgnFormatProps<NgnContentOf<"matrix">>) {
  const uid = useId();
  const columns = {
    gridTemplateColumns: `minmax(0, 2fr) repeat(${content.columns.length}, minmax(0, 1fr))`,
  };

  return (
    <div className="@container">
      <div className="space-y-3 @lg:space-y-0 @lg:overflow-hidden @lg:rounded-xl @lg:border @lg:border-border @lg:bg-card">
        <div
          aria-hidden="true"
          className="hidden border-b border-border bg-muted/60 text-sm font-medium @lg:grid"
          style={columns}
        >
          <span className="p-3" />
          {content.columns.map((c) => (
            <span key={c.id} className="p-3 text-center break-words">
              {c.label}
            </span>
          ))}
        </div>

        {content.rows.map((row) => {
          const labelId = `${uid}-${row.id}`;
          return (
            <div
              key={row.id}
              role="radiogroup"
              aria-labelledby={labelId}
              className="rounded-xl border border-border bg-card p-3 @lg:grid @lg:rounded-none @lg:border-0 @lg:border-b @lg:p-0 @lg:last:border-b-0"
              style={columns}
            >
              <p
                id={labelId}
                className="mb-2 text-[0.95rem] leading-relaxed font-medium @lg:mb-0 @lg:self-center @lg:p-3 @lg:font-normal"
              >
                {row.label}
              </p>
              {content.columns.map((column) => {
                const checked = picksIn(response, row.id).includes(column.id);
                const state = pickState(review, response, row.id, column.id);
                return (
                  <label
                    key={column.id}
                    className={cn(
                      "flex min-h-11 items-center gap-3 rounded-lg border border-transparent px-2 text-sm",
                      "has-focus-visible:ring-3 has-focus-visible:ring-ring/40 has-focus-visible:ring-inset",
                      "@lg:flex-col @lg:justify-center @lg:gap-1 @lg:rounded-none @lg:p-2",
                      checked && state === "idle" && "bg-accent",
                      !disabled && "cursor-pointer hover:bg-accent/60",
                      stateClasses[state]
                    )}
                  >
                    <input
                      type="radio"
                      name={`${uid}-${row.id}`}
                      checked={checked}
                      disabled={disabled}
                      onChange={() => onChange({ ...response, [row.id]: [column.id] })}
                      className="size-5 shrink-0 accent-[var(--primary)]"
                    />
                    <span className="@lg:sr-only">{column.label}</span>
                    <PickMark state={state} />
                  </label>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
