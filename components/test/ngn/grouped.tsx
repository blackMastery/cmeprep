"use client";

import { useId } from "react";
import { picksIn, type NgnContentOf } from "@/lib/ngn-core";
import { AnswerOption } from "@/components/test/answer-option";
import { pickState, type NgnFormatProps } from "@/components/test/ngn/parts";

export function Grouped({
  content,
  response,
  onChange,
  disabled,
  review,
}: NgnFormatProps<NgnContentOf<"grouped">>) {
  const uid = useId();
  return (
    <div className="space-y-6">
      {content.groups.map((group) => {
        const picks = picksIn(response, group.id);
        return (
          <div key={group.id} role="group" aria-labelledby={`${uid}-${group.id}`}>
            <p id={`${uid}-${group.id}`} className="mb-2 font-display font-medium">
              {group.label}
            </p>
            <div className="space-y-2">
              {group.choices.map((choice, i) => (
                <AnswerOption
                  key={choice.id}
                  id={choice.id}
                  groupName={`${uid}-${group.id}`}
                  label={choice.label}
                  letter={String(i + 1)}
                  multi
                  selected={picks.includes(choice.id)}
                  state={pickState(review, response, group.id, choice.id)}
                  disabled={disabled}
                  onSelect={(id) =>
                    onChange({
                      ...response,
                      [group.id]: picks.includes(id)
                        ? picks.filter((p) => p !== id)
                        : [...picks, id],
                    })
                  }
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
