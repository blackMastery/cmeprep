"use client";

import { picksIn, slotSpecs, type NgnContentOf } from "@/lib/ngn-core";
import { cn } from "@/lib/utils";
import {
  ChoiceChip,
  DropPlace,
  GroupHeading,
  SlotAnswer,
  usePlacement,
  type NgnFormatProps,
} from "@/components/test/ngn/parts";

export function Bowtie({
  content,
  response,
  onChange,
  disabled,
  review,
}: NgnFormatProps<NgnContentOf<"bowtie">>) {
  const placement = usePlacement(response, onChange);
  const places = new Map(slotSpecs(content).map((s) => [s.id, s.max]));

  // Left wing, knot, right wing. Reading order on a phone is the same.
  const parts = [
    { slot: "actions", heading: "Actions to take", name: "Action", choices: content.actions },
    {
      slot: "condition",
      heading: "Condition most likely",
      name: "Condition",
      choices: content.conditions,
    },
    {
      slot: "parameters",
      heading: "Parameters to monitor",
      name: "Parameter",
      choices: content.parameters,
    },
  ];

  return (
    // Sized by its container, like Matrix.
    <div className="@container">
      <div className="grid gap-4 @xl:grid-cols-3">
        {parts.map((part) => {
          const picks = picksIn(response, part.slot);
          const count = places.get(part.slot) ?? 1;
          const labelOf = (id: string) => part.choices.find((c) => c.id === id)?.label ?? "";
          return (
            <div
              key={part.slot}
              role="group"
              aria-label={part.heading}
              className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4"
            >
              <GroupHeading>{part.heading}</GroupHeading>
              {review ? (
                <SlotAnswer
                  slot={part.slot}
                  response={response}
                  review={review}
                  labelOf={labelOf}
                />
              ) : (
                <>
                  <div
                    className={cn(
                      "flex flex-col gap-2 @xl:min-h-24",
                      count === 1 && "@xl:justify-center"
                    )}
                  >
                    {Array.from({ length: count }, (_, i) => (
                      <DropPlace
                        key={i}
                        name={count === 1 ? part.name : `${part.name} ${i + 1}`}
                        filled={picks[i] ? { id: picks[i], label: labelOf(picks[i]) } : null}
                        accepts={part.choices}
                        placement={placement}
                        slot={part.slot}
                        index={i}
                        disabled={disabled}
                        className="w-full"
                      />
                    ))}
                  </div>
                  <div className="flex flex-col gap-2 border-t border-border pt-4">
                    {part.choices.map((choice) => (
                      <ChoiceChip
                        key={choice.id}
                        choice={choice}
                        placement={placement}
                        used={picks.includes(choice.id)}
                        disabled={disabled}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
