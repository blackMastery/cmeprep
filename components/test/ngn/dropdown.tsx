"use client";

import { Fragment } from "react";
import { picksIn, templateParts, type NgnContentOf } from "@/lib/ngn-core";
import { SlotAnswer, type NgnFormatProps } from "@/components/test/ngn/parts";

export function Dropdown({
  content,
  response,
  onChange,
  disabled,
  review,
}: NgnFormatProps<NgnContentOf<"dropdown">>) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 text-[0.95rem] leading-[3.25rem] whitespace-pre-line sm:p-5">
      {templateParts(content.template).map((part, i) => {
        if (part.kind === "text") return <Fragment key={i}>{part.text}</Fragment>;
        const slot = content.slots[part.slot];
        if (review) {
          return (
            <SlotAnswer
              key={i}
              slot={slot.id}
              response={response}
              review={review}
              labelOf={(id) => slot.choices.find((c) => c.id === id)?.label ?? ""}
            />
          );
        }
        return (
          <select
            key={i}
            aria-label={`Blank ${part.slot + 1}`}
            value={picksIn(response, slot.id)[0] ?? ""}
            disabled={disabled}
            onChange={(e) =>
              onChange({
                ...response,
                [slot.id]: e.target.value === "" ? [] : [e.target.value],
              })
            }
            className="mx-0.5 h-11 max-w-full rounded-lg border border-input bg-background px-2 align-middle text-base focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none sm:text-sm"
          >
            <option value="">Choose…</option>
            {slot.choices.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        );
      })}
    </div>
  );
}
