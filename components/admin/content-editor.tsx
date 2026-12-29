"use client";

import { useEffect, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { saveContentAction } from "@/app/admin/settings/actions";
import { FormMessage } from "@/components/auth/form-parts";
import { RichText } from "@/components/marketing/rich-text";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  changedFields,
  CONTENT_ICONS,
  fillPlaceholders,
  PLACEHOLDERS,
  type ContentErrors,
  type ContentField,
  type ContentGroup,
  type ContentKey,
  type ItemsField,
  type ListField,
  type LooseContent,
  type LooseValue,
  type PlaceholderValues,
  type StringField,
} from "@/lib/site-content-core";
import { cn } from "@/lib/utils";

/** Only a few settings pages have long text, so the editor loads on those. */
const RichTextEditor = dynamic(
  () => import("@/components/admin/rich-text-editor"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-52 items-center justify-center rounded-lg border border-input text-sm text-muted-foreground">
        Loading the editor…
      </div>
    ),
  }
);

type Variant = "policy" | "page";

/** One form for every page in /admin/settings, drawn from its field list. */
export function ContentEditor({
  contentKey,
  groups,
  baseVersion,
  saved,
  initial,
  placeholders,
  variant,
}: {
  contentKey: ContentKey;
  groups: readonly ContentGroup[];
  baseVersion: number;
  /** What the site shows now. */
  saved: LooseContent;
  /** What the boxes start with: `saved`, or an earlier version. */
  initial: LooseContent;
  /** Null where placeholders can't be used. */
  placeholders: PlaceholderValues | null;
  variant: Variant;
}) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [errors, setErrors] = useState<ContentErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const canSave = changedFields(saved, value).length > 0;
  const edited = changedFields(initial, value).length > 0;

  useEffect(() => {
    if (!edited) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [edited]);

  function save() {
    startTransition(async () => {
      const result = await saveContentAction(contentKey, baseVersion, value);
      if (result.ok) {
        toast.success("Saved. The site is up to date.");
        // Drops ?version=, which would now reopen the old text.
        router.replace(`/admin/settings/${contentKey}`);
        return;
      }
      setErrors(result.fieldErrors ?? {});
      setMessage(result.error);
      // After React has marked the boxes.
      requestAnimationFrame(() => {
        document
          .querySelector<HTMLElement>("[data-content-editor] [aria-invalid=true]")
          ?.focus();
      });
    });
  }

  return (
    <form
      data-content-editor
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <fieldset disabled={pending} className="space-y-6">
        <legend className="sr-only">Page text</legend>
        {placeholders && <PlaceholderHelp values={placeholders} />}

        {groups.map((group) => (
          <section
            key={group.title}
            className="space-y-5 rounded-xl border border-border bg-card p-5"
          >
            <div>
              <h2 className="font-display text-lg font-semibold">{group.title}</h2>
              {group.hint && (
                <p className="mt-0.5 text-sm text-muted-foreground">{group.hint}</p>
              )}
            </div>
            {Object.entries(group.fields).map(([name, field]) => (
              <FieldEditor
                key={name}
                name={name}
                field={field}
                value={value[name]}
                errors={errors}
                disabled={pending}
                placeholders={placeholders}
                variant={variant}
                onChange={(next) => setValue((v) => ({ ...v, [name]: next }))}
              />
            ))}
          </section>
        ))}
      </fieldset>

      <div className="sticky bottom-0 z-10 mt-6 space-y-3 border-t border-border bg-background py-4">
        <FormMessage error={message ?? undefined} />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={pending || !canSave} aria-busy={pending}>
            {pending ? "Saving…" : "Save and publish"}
          </Button>
          <p className="text-sm text-muted-foreground">
            {edited ? "You have unsaved changes." : "Changes go live when you save."}
          </p>
        </div>
      </div>
    </form>
  );
}

function PlaceholderHelp({ values }: { values: PlaceholderValues }) {
  return (
    <details className="rounded-xl border border-border bg-card px-5 py-3 text-sm">
      <summary className="cursor-pointer font-medium">
        Placeholders you can use in the text
      </summary>
      <p className="mt-2 text-muted-foreground">
        The site replaces these with the current value, so the text stays right
        when the value changes.
      </p>
      <ul className="mt-2 space-y-1 pb-1">
        {Object.entries(PLACEHOLDERS).map(([name, label]) => (
          <li key={name}>
            <code className="rounded bg-muted px-1.5 py-0.5">{`{{${name}}}`}</code>{" "}
            <span className="text-muted-foreground">
              {label}, now {values[name as keyof PlaceholderValues]}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function FieldEditor({
  name,
  field,
  value,
  errors,
  disabled,
  placeholders,
  variant,
  onChange,
}: {
  name: string;
  field: ContentField;
  value: LooseValue;
  errors: ContentErrors;
  /** The fieldset covers ordinary boxes; the formatting editor isn't one. */
  disabled: boolean;
  placeholders: PlaceholderValues | null;
  variant: Variant;
  onChange: (next: LooseValue) => void;
}) {
  if (field.kind === "list") {
    return (
      <Rows
        name={name}
        field={field}
        rows={value as string[]}
        blank=""
        error={errors[name]}
        onChange={onChange}
        render={(row, i, set) => (
          <StringInput
            id={`${name}.${i}`}
            field={{ kind: "textarea", label: `${field.itemLabel} ${i + 1}`, max: field.max }}
            hideLabel
            value={row}
            error={errors[`${name}.${i}`]}
            onChange={set}
          />
        )}
      />
    );
  }
  if (field.kind === "items") {
    const blank = Object.fromEntries(
      Object.entries(field.fields).map(([sub, f]) => [
        sub,
        f.kind === "icon" ? Object.keys(CONTENT_ICONS)[0] : "",
      ])
    );
    return (
      <Rows
        name={name}
        field={field}
        rows={value as Record<string, string>[]}
        blank={blank}
        error={errors[name]}
        onChange={onChange}
        render={(row, i, set) => (
          <div className="space-y-3">
            {Object.entries(field.fields).map(([sub, f]) => (
              <StringInput
                key={sub}
                id={`${name}.${i}.${sub}`}
                field={f}
                value={row[sub]}
                error={errors[`${name}.${i}.${sub}`]}
                onChange={(next) => set({ ...row, [sub]: next })}
              />
            ))}
          </div>
        )}
      />
    );
  }
  if (field.kind === "markdown") {
    return (
      <MarkdownInput
        id={name}
        field={field}
        value={value as string}
        error={errors[name]}
        disabled={disabled}
        placeholders={placeholders}
        variant={variant}
        onChange={onChange}
      />
    );
  }
  return (
    <StringInput
      id={name}
      field={field}
      value={value as string}
      error={errors[name]}
      onChange={onChange}
    />
  );
}

/** A reorderable list. Its boxes are fully controlled, so rows key by index. */
function Rows<T extends string | Record<string, string>>({
  name,
  field,
  rows,
  blank,
  error,
  render,
  onChange,
}: {
  name: string;
  field: ListField | ItemsField;
  rows: T[];
  blank: T;
  error?: string;
  render: (row: T, index: number, set: (next: T) => void) => React.ReactNode;
  onChange: (next: LooseValue) => void;
}) {
  const update = (next: T[]) => onChange(next as LooseValue);
  const move = (from: number, to: number) => {
    const next = [...rows];
    [next[from], next[to]] = [next[to], next[from]];
    update(next);
  };
  const fixed = field.minItems === field.maxItems;

  return (
    <div role="group" aria-labelledby={`${name}-label`} className="space-y-2">
      <p id={`${name}-label`} className="text-sm font-medium">
        {field.label}
      </p>
      {field.hint && <p className="text-xs text-muted-foreground">{field.hint}</p>}
      <ol className="space-y-3">
        {rows.map((row, i) => {
          const label = `${field.itemLabel.toLowerCase()} ${i + 1}`;
          return (
            <li key={i} className="flex gap-2 rounded-lg border border-border p-3">
              <div className="min-w-0 flex-1">
                {render(row, i, (next) =>
                  update(rows.map((r, j) => (j === i ? next : r)))
                )}
              </div>
              <div className="flex shrink-0 flex-col">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={i === 0}
                  onClick={() => move(i, i - 1)}
                  aria-label={`Move ${label} up`}
                >
                  <ArrowUp />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={i === rows.length - 1}
                  onClick={() => move(i, i + 1)}
                  aria-label={`Move ${label} down`}
                >
                  <ArrowDown />
                </Button>
                {!fixed && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={rows.length <= field.minItems}
                    onClick={() => update(rows.filter((_, j) => j !== i))}
                    aria-label={`Remove ${label}`}
                  >
                    <Trash2 />
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {error && <p className="text-xs text-destructive">{error}</p>}
      {!fixed && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={rows.length >= field.maxItems}
          onClick={() => update([...rows, blank])}
        >
          <Plus data-icon="inline-start" />
          Add {field.itemLabel.toLowerCase()}
        </Button>
      )}
    </div>
  );
}

const INPUT_TYPE: Partial<Record<StringField["kind"], string>> = {
  email: "email",
  phone: "tel",
  instagram: "url",
  facebook: "url",
};

function StringInput({
  id,
  field,
  value,
  error,
  hideLabel = false,
  onChange,
}: {
  id: string;
  field: StringField;
  value: string;
  error?: string;
  hideLabel?: boolean;
  onChange: (next: string) => void;
}) {
  const note = error ?? field.hint;
  const shared = {
    id,
    value,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": note ? `${id}-note` : undefined,
    onChange: (
      event: React.ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >
    ) => onChange(event.target.value),
  };
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className={cn(hideLabel && "sr-only")}>
        {field.label}
        {field.optional && (
          <span className="font-normal text-muted-foreground">(optional)</span>
        )}
      </Label>
      {field.kind === "icon" ? (
        <select
          {...shared}
          className="h-10 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive"
        >
          {Object.entries(CONTENT_ICONS).map(([icon, label]) => (
            <option key={icon} value={icon}>
              {label}
            </option>
          ))}
        </select>
      ) : field.kind === "textarea" ? (
        <Textarea {...shared} className="min-h-16" />
      ) : (
        <Input {...shared} type={INPUT_TYPE[field.kind] ?? "text"} className="h-10" />
      )}
      {note && (
        <p
          id={`${id}-note`}
          className={cn("text-xs", error ? "text-destructive" : "text-muted-foreground")}
        >
          {note}
        </p>
      )}
    </div>
  );
}

function MarkdownInput({
  id,
  field,
  value,
  error,
  disabled,
  placeholders,
  variant,
  onChange,
}: {
  id: string;
  field: StringField;
  value: string;
  error?: string;
  disabled: boolean;
  placeholders: PlaceholderValues | null;
  variant: Variant;
  onChange: (next: string) => void;
}) {
  const [preview, setPreview] = useState(false);
  // A rejected box has to be on screen to be fixed.
  const showPreview = preview && !error;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3">
        <Label id={`${id}-label`} asChild>
          <span>{field.label}</span>
        </Label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-pressed={showPreview}
          onClick={() => setPreview(!showPreview)}
        >
          {showPreview ? "Edit" : "Preview"}
        </Button>
      </div>
      {showPreview && (
        <div className="max-h-[70svh] overflow-y-auto rounded-lg border border-border bg-background p-5">
          <RichText variant={variant}>
            {placeholders ? fillPlaceholders(value, placeholders) : value}
          </RichText>
        </div>
      )}
      {/* Hidden, not removed, so a look at the preview keeps the undo steps. */}
      <div hidden={showPreview}>
        <RichTextEditor
          id={id}
          value={value}
          disabled={disabled}
          invalid={error !== undefined}
          placeholders={placeholders}
          onChange={onChange}
        />
      </div>
      <p
        id={`${id}-note`}
        className={cn("text-xs", error ? "text-destructive" : "text-muted-foreground")}
      >
        {error ?? "Preview shows the text as visitors will see it."}
      </p>
    </div>
  );
}
