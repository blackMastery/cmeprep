"use client";

import { useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  blankItem,
  highlightMarkup,
  parseHighlightMarkup,
  type AuthoredItem,
} from "@/lib/ngn-authoring-core";
import {
  NGN_FORMAT_LABEL,
  NGN_FORMATS,
  picksIn,
  ROUND_TO_LABEL,
  type NgnChoice,
  type NgnContentOf,
  type NgnFormat,
  type RoundTo,
  type SlotMap,
} from "@/lib/ngn-core";
import { FormMessage } from "@/components/auth/form-parts";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/**
 * The editor for an interactive question's choices and answer key.
 *
 * It edits the stored shape directly, so there is no second model to keep in
 * step; ids are kept, which is how a reworded choice stays the same answer.
 * Controls carry no `name`: the item is submitted as one JSON field.
 */

/** Random, so an id never comes back meaning a different choice. */
export const newChoiceId = () => `x${crypto.randomUUID().slice(0, 8)}`;

const HELP: Record<NgnFormat, string> = {
  highlight: "The student highlights the phrases that matter in a passage.",
  matrix: "The student chooses one column for each row.",
  dropdown: "The student completes a sentence from drop-down lists.",
  dragdrop: "The student drags choices into the blanks of a sentence.",
  grouped: "The student selects all that apply in each group.",
  bowtie: "The student chooses 1 condition, 2 actions and 2 parameters.",
  numeric: "The student works out a number and types it.",
};

const SELECT =
  "h-9 min-w-0 rounded-lg border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

type Update = (patch: Partial<AuthoredItem>) => void;

export function NgnFields({
  item,
  onChange,
  inCase,
  issue,
  error,
}: {
  item: AuthoredItem;
  onChange: (next: AuthoredItem) => void;
  /** Case items use the case's chart, so they have none of their own. */
  inCase: boolean;
  /** What still has to be filled in, or null. */
  issue: string | null;
  error?: string;
}) {
  const { content } = item;
  const update: Update = (patch) => onChange({ ...item, ...patch });
  // Trying another format must not throw away what was typed in this one.
  const drafts = useRef<Partial<Record<NgnFormat, AuthoredItem>>>({});

  function changeFormat(format: NgnFormat) {
    drafts.current[content.format] = item;
    onChange(drafts.current[format] ?? blankItem(format, newChoiceId));
  }

  return (
    <Card className="[--card-spacing:--spacing(5)]">
      <CardContent className="space-y-5">
        <div className="space-y-1.5">
          <Label htmlFor="ngnFormat">Interactive format</Label>
          <select
            id="ngnFormat"
            value={content.format}
            onChange={(e) => changeFormat(e.target.value as NgnFormat)}
            className={`${SELECT} h-10 w-full sm:w-72`}
          >
            {NGN_FORMATS.map((f) => (
              <option key={f} value={f}>
                {NGN_FORMAT_LABEL[f]}
              </option>
            ))}
          </select>
          <p className="text-xs text-muted-foreground">{HELP[content.format]}</p>
        </div>

        {!inCase && content.format !== "highlight" && (
          <div className="space-y-1.5">
            <Label htmlFor="ngnExhibit">Patient chart (optional)</Label>
            <Textarea
              id="ngnExhibit"
              rows={4}
              value={content.exhibitMd ?? ""}
              onChange={(e) =>
                update({
                  content: { ...content, exhibitMd: e.target.value || undefined },
                })
              }
              placeholder="Markdown. Shown above the question."
            />
          </div>
        )}

        <FormatFields item={item} update={update} />

        {error ? (
          <FormMessage error={error} />
        ) : (
          issue && (
            <p className="text-xs text-muted-foreground" role="status">
              Still to do: {issue}
            </p>
          )
        )}
      </CardContent>
    </Card>
  );
}

function FormatFields({ item, update }: { item: AuthoredItem; update: Update }) {
  const { content, key } = item;
  switch (content.format) {
    case "numeric":
      return <NumericFields content={content} answers={key} update={update} />;
    case "highlight":
      return <HighlightFields content={content} answers={key} update={update} />;
    case "matrix":
      return <MatrixFields content={content} answers={key} update={update} />;
    case "dropdown":
      return (
        <>
          <DropdownFields content={content} answers={key} update={update} />
          <CauseFields item={item} slots={content.slots} update={update} />
        </>
      );
    case "dragdrop":
      return (
        <>
          <DragdropFields content={content} answers={key} update={update} />
          <CauseFields item={item} slots={content.slots} update={update} />
        </>
      );
    case "grouped":
      return <GroupedFields content={content} answers={key} update={update} />;
    case "bowtie":
      return (
        <div className="space-y-6">
          {(
            [
              ["condition", "conditions", "Conditions", 1],
              ["actions", "actions", "Actions", 2],
              ["parameters", "parameters", "Parameters", 2],
            ] as const
          ).map(([slot, list, title, picks]) => (
            <ChoiceList
              key={slot}
              title={title}
              hint={picks === 1 ? "Mark the correct one." : "Mark the two correct ones."}
              choices={content[list]}
              onChoices={(next) =>
                update({
                  content: { ...content, [list]: next },
                  key: { ...key, [slot]: keepExisting(picksIn(key, slot), next) },
                })
              }
              correct={picksIn(key, slot)}
              onCorrect={(next) => update({ key: { ...key, [slot]: next } })}
              single={picks === 1}
            />
          ))}
        </div>
      );
  }
}

type FieldsProps<F extends NgnFormat> = {
  content: NgnContentOf<F>;
  answers: SlotMap;
  update: Update;
};

const keepExisting = (picks: string[], choices: readonly NgnChoice[]) =>
  picks.filter((p) => choices.some((c) => c.id === p));

const withoutSlot = (answers: SlotMap, slot: string): SlotMap =>
  Object.fromEntries(Object.entries(answers).filter(([id]) => id !== slot));

function replaceAt<T>(list: readonly T[], index: number, next: T): T[] {
  return list.map((v, i) => (i === index ? next : v));
}

// ── Formats ─────────────────────────────────────────────────

function HighlightFields({ content, answers, update }: FieldsProps<"highlight">) {
  // The text is the source while typing: half-written brackets have no
  // stored form to be rebuilt from.
  const [text, setText] = useState(() => highlightMarkup(content, answers));
  const parsed = parseHighlightMarkup(text);
  return (
    <div className="space-y-1.5">
      <Label htmlFor="ngnHighlight">Passage</Label>
      <Textarea
        id="ngnHighlight"
        rows={9}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const next = parseHighlightMarkup(e.target.value);
          update({
            // Emptied when unreadable, so the last good version can't be
            // saved while the box shows something else.
            content: { format: "highlight", blocks: next.ok ? next.blocks : [] },
            key: next.ok ? next.key : {},
          });
        }}
        placeholder="Client is [[*restless]]. Skin is [[warm and dry]]."
      />
      <p className="text-xs text-muted-foreground">
        Put <code>[[ ]]</code> around each phrase students can select, and{" "}
        <code>[[* ]]</code> around the correct ones. Leave a blank line to
        start a new paragraph.
      </p>
      {!parsed.ok && <p className="text-xs text-destructive">{parsed.error}.</p>}
    </div>
  );
}

function MatrixFields({ content, answers, update }: FieldsProps<"matrix">) {
  const { rows, columns } = content;
  return (
    <div className="space-y-6">
      <ChoiceList
        title="Columns"
        choices={columns}
        onChoices={(next) =>
          update({
            content: { ...content, columns: next },
            key: Object.fromEntries(
              Object.entries(answers).map(([row, picks]) => [row, keepExisting(picks, next)])
            ),
          })
        }
      />
      <ChoiceList
        title="Rows"
        hint="Choose the correct column for each row."
        min={1}
        choices={rows}
        onChoices={(next) =>
          update({
            content: { ...content, rows: next },
            key: Object.fromEntries(
              Object.entries(answers).filter(([id]) => next.some((r) => r.id === id))
            ),
          })
        }
        extra={(row, i) => (
          <AnswerSelect
            label={`Correct column for row ${i + 1}`}
            choices={columns}
            value={picksIn(answers, row.id)[0]}
            onChange={(id) => update({ key: { ...answers, [row.id]: id ? [id] : [] } })}
          />
        )}
      />
    </div>
  );
}

function DropdownFields({ content, answers, update }: FieldsProps<"dropdown">) {
  const { slots } = content;
  return (
    <div className="space-y-6">
      <SentenceField
        value={content.template}
        blanks={slots.length}
        onChange={(template) => update({ content: { ...content, template } })}
      />
      {slots.map((slot, i) => (
        <ChoiceList
          key={slot.id}
          title={`List for blank [${i + 1}]`}
          hint="Mark the correct one."
          choices={slot.choices}
          onChoices={(choices) =>
            update({
              content: { ...content, slots: replaceAt(slots, i, { ...slot, choices }) },
              key: { ...answers, [slot.id]: keepExisting(picksIn(answers, slot.id), choices) },
            })
          }
          correct={picksIn(answers, slot.id)}
          onCorrect={(next) => update({ key: { ...answers, [slot.id]: next } })}
          single
        />
      ))}
      <BlankButtons
        count={slots.length}
        onAdd={() =>
          update({
            content: {
              ...content,
              template: `${content.template} [${slots.length + 1}]`.trim(),
              slots: [
                ...slots,
                {
                  id: newChoiceId(),
                  choices: [1, 2, 3].map(() => ({ id: newChoiceId(), label: "" })),
                },
              ],
            },
          })
        }
        onRemove={() => {
          const last = slots.at(-1)!;
          update({
            content: {
              ...content,
              template: withoutBlank(content.template, slots.length),
              slots: slots.slice(0, -1),
            },
            key: withoutSlot(answers, last.id),
            rule: "zero_one",
            causeSlot: null,
          });
        }}
      />
    </div>
  );
}

function DragdropFields({ content, answers, update }: FieldsProps<"dragdrop">) {
  const { banks, slots } = content;
  return (
    <div className="space-y-6">
      <SentenceField
        value={content.template}
        blanks={slots.length}
        onChange={(template) => update({ content: { ...content, template } })}
      />
      {banks.map((bank, i) => (
        <div key={bank.id} className="space-y-2">
          <div className="flex items-end gap-2">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor={`bank-${bank.id}`}>Heading for choice list {i + 1}</Label>
              <Input
                id={`bank-${bank.id}`}
                value={bank.label}
                onChange={(e) =>
                  update({
                    content: {
                      ...content,
                      banks: replaceAt(banks, i, { ...bank, label: e.target.value }),
                    },
                  })
                }
              />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              // A blank would be left pointing at a list that is gone.
              disabled={banks.length === 1 || slots.some((s) => s.bankId === bank.id)}
              onClick={() =>
                update({
                  content: { ...content, banks: banks.filter((b) => b.id !== bank.id) },
                })
              }
            >
              Remove list
            </Button>
          </div>
          <ChoiceList
            title={`Choice list ${i + 1}`}
            choices={bank.choices}
            onChoices={(choices) =>
              update({
                content: { ...content, banks: replaceAt(banks, i, { ...bank, choices }) },
                key: Object.fromEntries(
                  slots.map((s) => [
                    s.id,
                    s.bankId === bank.id
                      ? keepExisting(picksIn(answers, s.id), choices)
                      : picksIn(answers, s.id),
                  ])
                ),
              })
            }
          />
        </div>
      ))}
      <Button
        type="button"
        variant="outline-muted"
        size="sm"
        disabled={banks.length >= 6}
        onClick={() =>
          update({
            content: {
              ...content,
              banks: [
                ...banks,
                {
                  id: newChoiceId(),
                  label: "",
                  choices: [1, 2, 3].map(() => ({ id: newChoiceId(), label: "" })),
                },
              ],
            },
          })
        }
      >
        <Plus data-icon="inline-start" />
        Add choice list
      </Button>

      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium">Correct answers</legend>
        {slots.map((slot, i) => (
          <div key={slot.id} className="flex flex-wrap items-center gap-2 text-sm">
            <span className="w-8 tabular-nums">[{i + 1}]</span>
            {banks.length > 1 && (
              <select
                aria-label={`Choice list for blank ${i + 1}`}
                value={slot.bankId}
                onChange={(e) =>
                  update({
                    content: {
                      ...content,
                      slots: replaceAt(slots, i, { ...slot, bankId: e.target.value }),
                    },
                    key: { ...answers, [slot.id]: [] },
                  })
                }
                className={SELECT}
              >
                {banks.map((b, n) => (
                  <option key={b.id} value={b.id}>
                    {b.label || `Choice list ${n + 1}`}
                  </option>
                ))}
              </select>
            )}
            <AnswerSelect
              label={`Correct choice for blank ${i + 1}`}
              choices={banks.find((b) => b.id === slot.bankId)?.choices ?? []}
              value={picksIn(answers, slot.id)[0]}
              onChange={(id) => update({ key: { ...answers, [slot.id]: id ? [id] : [] } })}
            />
          </div>
        ))}
      </fieldset>
      <BlankButtons
        count={slots.length}
        onAdd={() =>
          update({
            content: {
              ...content,
              template: `${content.template} [${slots.length + 1}]`.trim(),
              slots: [...slots, { id: newChoiceId(), bankId: banks[0].id }],
            },
          })
        }
        onRemove={() =>
          update({
            content: {
              ...content,
              template: withoutBlank(content.template, slots.length),
              slots: slots.slice(0, -1),
            },
            key: withoutSlot(answers, slots.at(-1)!.id),
            rule: "zero_one",
            causeSlot: null,
          })
        }
      />
    </div>
  );
}

function GroupedFields({ content, answers, update }: FieldsProps<"grouped">) {
  const { groups } = content;
  return (
    <div className="space-y-6">
      {groups.map((group, i) => (
        <div key={group.id} className="space-y-2">
          <div className="flex items-end gap-2">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor={`group-${group.id}`}>Group {i + 1}</Label>
              <Input
                id={`group-${group.id}`}
                value={group.label}
                placeholder="Respiratory"
                onChange={(e) =>
                  update({
                    content: {
                      ...content,
                      groups: replaceAt(groups, i, { ...group, label: e.target.value }),
                    },
                  })
                }
              />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={groups.length === 1}
              onClick={() =>
                update({
                  content: { ...content, groups: groups.filter((g) => g.id !== group.id) },
                  key: withoutSlot(answers, group.id),
                })
              }
            >
              Remove group
            </Button>
          </div>
          <ChoiceList
            title={`Choices in group ${i + 1}`}
            hint="Mark every correct one."
            choices={group.choices}
            onChoices={(choices) =>
              update({
                content: { ...content, groups: replaceAt(groups, i, { ...group, choices }) },
                key: { ...answers, [group.id]: keepExisting(picksIn(answers, group.id), choices) },
              })
            }
            correct={picksIn(answers, group.id)}
            onCorrect={(next) => update({ key: { ...answers, [group.id]: next } })}
          />
        </div>
      ))}
      <Button
        type="button"
        variant="outline-muted"
        size="sm"
        disabled={groups.length >= 20}
        onClick={() =>
          update({
            content: {
              ...content,
              groups: [
                ...groups,
                {
                  id: newChoiceId(),
                  label: "",
                  choices: [1, 2, 3].map(() => ({ id: newChoiceId(), label: "" })),
                },
              ],
            },
          })
        }
      >
        <Plus data-icon="inline-start" />
        Add group
      </Button>
    </div>
  );
}

function NumericFields({ content, answers, update }: FieldsProps<"numeric">) {
  // An empty box means "not given", which the key says by leaving it out.
  const setAnswer = (slot: string, text: string) => {
    const rest = withoutSlot(answers, slot);
    update({ key: text.trim() === "" ? rest : { ...rest, [slot]: [text.trim()] } });
  };
  const number = (slot: string, label: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={`ngn-${slot}`}>{label}</Label>
      <Input
        id={`ngn-${slot}`}
        inputMode="decimal"
        autoComplete="off"
        maxLength={12}
        value={picksIn(answers, slot)[0] ?? ""}
        onChange={(e) => setAnswer(slot, e.target.value)}
        className="h-9"
      />
    </div>
  );
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="ngnUnit">Unit</Label>
          <Input
            id="ngnUnit"
            value={content.unit}
            maxLength={40}
            placeholder="mL/hr"
            onChange={(e) => update({ content: { ...content, unit: e.target.value } })}
            className="h-9"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ngnRoundTo">Round to the nearest</Label>
          <select
            id="ngnRoundTo"
            value={content.roundTo}
            onChange={(e) =>
              update({ content: { ...content, roundTo: e.target.value as RoundTo } })
            }
            className={`${SELECT} w-full`}
          >
            {Object.entries(ROUND_TO_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {number("value", "Correct answer")}
        {number("min", "Accept from (optional)")}
        {number("max", "Accept to (optional)")}
      </div>
      <p className="text-xs text-muted-foreground">
        Only the exact answer is right unless you give a range. 0.5, .5 and 0.50
        count as the same.
      </p>
    </div>
  );
}

// ── Shared pieces ───────────────────────────────────────────

const withoutBlank = (template: string, n: number) =>
  template.replace(new RegExp(`\\s*\\[${n}\\]`), "");

function SentenceField({
  value,
  blanks,
  onChange,
}: {
  value: string;
  blanks: number;
  onChange: (next: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor="ngnSentence">Sentence with blanks</Label>
      <Textarea
        id="ngnSentence"
        rows={3}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="The client is at risk for [1] as evidenced by [2]."
      />
      <p className="text-xs text-muted-foreground">
        Write {Array.from({ length: blanks }, (_, i) => `[${i + 1}]`).join(", ")}{" "}
        where {blanks === 1 ? "the blank goes" : "the blanks go"}, once each.
      </p>
    </div>
  );
}

function BlankButtons({
  count,
  onAdd,
  onRemove,
}: {
  count: number;
  onAdd: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex gap-2">
      <Button type="button" variant="outline-muted" size="sm" disabled={count >= 20} onClick={onAdd}>
        <Plus data-icon="inline-start" />
        Add blank
      </Button>
      <Button type="button" variant="ghost" size="sm" disabled={count <= 1} onClick={onRemove}>
        Remove blank [{count}]
      </Button>
    </div>
  );
}

function CauseFields({
  item,
  slots,
  update,
}: {
  item: AuthoredItem;
  slots: readonly { id: string }[];
  update: Update;
}) {
  const on = item.rule === "rationale";
  return (
    <div className="space-y-2 rounded-lg border border-border p-3">
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          checked={on}
          disabled={slots.length < 2}
          onChange={(e) =>
            update(
              e.target.checked
                ? { rule: "rationale", causeSlot: slots[0].id }
                : { rule: "zero_one", causeSlot: null }
            )
          }
          className="mt-0.5 size-4 accent-[var(--primary)]"
        />
        <span>
          Cause and effect scoring
          <span className="block text-xs text-muted-foreground">
            The other blanks earn a point only when the cause is right too.
            Otherwise every blank earns its own point.
          </span>
        </span>
      </label>
      {on && (
        <label className="flex items-center gap-2 text-sm">
          The cause is blank
          <select
            value={item.causeSlot ?? ""}
            onChange={(e) => update({ causeSlot: e.target.value })}
            className={SELECT}
          >
            {slots.map((s, i) => (
              <option key={s.id} value={s.id}>
                [{i + 1}]
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}

function AnswerSelect({
  label,
  choices,
  value,
  onChange,
}: {
  label: string;
  choices: readonly NgnChoice[];
  value: string | undefined;
  onChange: (id: string) => void;
}) {
  return (
    <select
      aria-label={label}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      className={`${SELECT} max-w-56`}
    >
      <option value="">Correct answer…</option>
      {choices.map((c, i) => (
        <option key={c.id} value={c.id}>
          {c.label || `Choice ${i + 1}`}
        </option>
      ))}
    </select>
  );
}

/** A list of texts to edit, with the correct ones marked when asked for. */
function ChoiceList({
  title,
  hint,
  choices,
  onChoices,
  correct,
  onCorrect,
  single = false,
  min = 2,
  extra,
}: {
  title: string;
  hint?: string;
  choices: NgnChoice[];
  onChoices: (next: NgnChoice[]) => void;
  /** Leave out for lists whose answers are marked elsewhere. */
  correct?: string[];
  onCorrect?: (next: string[]) => void;
  single?: boolean;
  min?: number;
  extra?: (choice: NgnChoice, index: number) => React.ReactNode;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{title}</legend>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      <ul className="space-y-2">
        {choices.map((choice, i) => (
          <li key={choice.id} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
            {correct && onCorrect && (
              <input
                type={single ? "radio" : "checkbox"}
                checked={correct.includes(choice.id)}
                onChange={(e) =>
                  onCorrect(
                    single
                      ? [choice.id]
                      : e.target.checked
                        ? [...correct, choice.id]
                        : correct.filter((id) => id !== choice.id)
                  )
                }
                aria-label={`${title}: choice ${i + 1} is correct`}
                className="size-4 shrink-0 accent-[var(--success)]"
              />
            )}
            <Input
              value={choice.label}
              onChange={(e) =>
                onChoices(replaceAt(choices, i, { ...choice, label: e.target.value }))
              }
              aria-label={`${title}: text ${i + 1}`}
              className="h-9 min-w-40 flex-1"
            />
            {extra?.(choice, i)}
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              disabled={choices.length <= min}
              onClick={() => onChoices(choices.filter((c) => c.id !== choice.id))}
              aria-label={`${title}: remove ${i + 1}`}
            >
              <Trash2 />
            </Button>
          </li>
        ))}
      </ul>
      <Button
        type="button"
        variant="outline-muted"
        size="xs"
        disabled={choices.length >= 20}
        onClick={() => onChoices([...choices, { id: newChoiceId(), label: "" }])}
      >
        <Plus data-icon="inline-start" />
        Add
      </Button>
    </fieldset>
  );
}
