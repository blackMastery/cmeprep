"use client";

import { Fragment } from "react";
import { picksIn, templateParts, type NgnContentOf } from "@/lib/ngn-core";
import {
  ChoiceChip,
  DropPlace,
  GroupHeading,
  SlotAnswer,
  usePlacement,
  type NgnFormatProps,
} from "@/components/test/ngn/parts";

export function DragDrop({
  content,
  response,
  onChange,
  disabled,
  review,
}: NgnFormatProps<NgnContentOf<"dragdrop">>) {
  const placement = usePlacement(response, onChange);
  const placed = new Set(Object.values(response).flat());

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-border bg-card p-4 text-[0.95rem] leading-[3.25rem] whitespace-pre-line sm:p-5">
        {templateParts(content.template).map((part, i) => {
          if (part.kind === "text") return <Fragment key={i}>{part.text}</Fragment>;
          const slot = content.slots[part.slot];
          const choices = content.banks.find((b) => b.id === slot.bankId)?.choices ?? [];
          if (review) {
            return (
              <SlotAnswer
                key={i}
                slot={slot.id}
                response={response}
                review={review}
                labelOf={(id) => choices.find((c) => c.id === id)?.label ?? ""}
              />
            );
          }
          const pick = picksIn(response, slot.id)[0];
          return (
            <DropPlace
              key={i}
              name={`Blank ${part.slot + 1}`}
              filled={choices.find((c) => c.id === pick) ?? null}
              accepts={choices}
              placement={placement}
              slot={slot.id}
              index={0}
              disabled={disabled}
              className="mx-0.5 min-w-28"
            />
          );
        })}
      </div>

      {!review &&
        content.banks.map((bank) => (
          <div
            key={bank.id}
            role="group"
            aria-label={bank.label || "Choices"}
            className="space-y-2"
          >
            <GroupHeading>{bank.label || "Choices"}</GroupHeading>
            <div className="flex flex-wrap gap-2">
              {bank.choices.map((choice) => (
                <ChoiceChip
                  key={choice.id}
                  choice={choice}
                  placement={placement}
                  used={placed.has(choice.id)}
                  disabled={disabled}
                />
              ))}
            </div>
          </div>
        ))}
    </div>
  );
}
