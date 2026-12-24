"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Pencil, Plus } from "lucide-react";
import {
  createCase,
  deleteCase,
  saveCase,
  setCasePublished,
  type CaseState,
} from "@/app/admin/questions/cases/actions";
import type { CaseForEdit } from "@/lib/admin/cases";
import { AdminField, AdminSelect, AdminSubmit } from "@/components/admin/form-parts";
import { FormMessage } from "@/components/auth/form-parts";
import { ConfirmAction, ConfirmSubmit } from "@/components/confirm-dialog";
import { Markdown } from "@/components/markdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function NewCaseForm({ exams }: { exams: { id: string; name: string }[] }) {
  const [state, action] = useActionState<CaseState, FormData>(createCase, null);
  return (
    // Kept on a refusal: React would otherwise clear what was typed.
    <form action={action} onReset={(e) => e.preventDefault()} className="space-y-4">
      <FormMessage error={state?.error} />
      <AdminSelect label="Exam" name="examId" required defaultValue="">
        <option value="" disabled>
          Choose an exam…
        </option>
        {exams.map((e) => (
          <option key={e.id} value={e.id}>
            {e.name}
          </option>
        ))}
      </AdminSelect>
      <AdminField
        label="Case ID"
        name="ref"
        required
        maxLength={40}
        placeholder="CS-04"
        hint="Your own short name for it. Students never see it."
      />
      <AdminField
        label="Title"
        name="title"
        required
        maxLength={200}
        placeholder="Older adult with pneumonia and sepsis"
        hint="Students see it only when reviewing, so it can name the diagnosis."
      />
      <AdminSubmit>Create case study</AdminSubmit>
    </form>
  );
}

type Panel = { key: string; id?: string; visibleFrom: number; title: string; bodyMd: string };

/** What a save would store: trimmed as the server trims it, and with panels
 * in the order they are loaded back. */
const fingerprint = (
  title: string,
  panels: Pick<Panel, "visibleFrom" | "title" | "bodyMd">[],
  order: string[]
) =>
  JSON.stringify([
    title.trim(),
    [...panels]
      .sort((a, b) => a.visibleFrom - b.visibleFrom)
      .map((p) => [p.visibleFrom, p.title.trim(), p.bodyMd.trim()]),
    order,
  ]);

export function CaseEditor({ record }: { record: CaseForEdit }) {
  const { study, items, usageCount } = record;
  const [saveState, save] = useActionState<CaseState, FormData>(saveCase, null);
  const [publishState, publish] = useActionState<CaseState, FormData>(setCasePublished, null);
  const [deleteState, remove] = useActionState<CaseState, FormData>(deleteCase, null);

  const [title, setTitle] = useState(study.title);
  const [panels, setPanels] = useState<Panel[]>(() =>
    record.panels.map((p) => ({
      key: p.id,
      id: p.id,
      visibleFrom: p.visible_from,
      title: p.title,
      bodyMd: p.body_md,
    }))
  );
  const [order, setOrder] = useState(() => items.map((i) => i.id));
  const ordered = order.flatMap((id) => items.find((i) => i.id === id) ?? []);

  const patchPanel = (key: string, patch: Partial<Panel>) =>
    setPanels((prev) => prev.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  const move = (index: number, by: number) =>
    setOrder((prev) => {
      const next = [...prev];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });

  // Publishing acts on what is stored, so unsaved edits would be left out.
  // Panel ids are not compared: one just added has none here even once saved.
  const unsaved =
    fingerprint(title, panels, order) !==
    fingerprint(
      study.title,
      record.panels.map((p) => ({
        visibleFrom: p.visible_from,
        title: p.title,
        bodyMd: p.body_md,
      })),
      items.map((i) => i.id)
    );
  const payload = JSON.stringify({
    caseId: study.id,
    expectedUpdatedAt: study.updated_at,
    title,
    panels: panels.map(({ id, visibleFrom, title, bodyMd }) => ({ id, visibleFrom, title, bodyMd })),
    order,
  });

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      <form action={save} onReset={(e) => e.preventDefault()} className="space-y-6">
        <input type="hidden" name="payload" value={payload} />
        <FormMessage error={saveState?.error} success={unsaved ? undefined : saveState?.success} />

        <Card className="[--card-spacing:--spacing(5)]">
          <CardContent>
            <AdminField
              label="Title"
              name="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              hint="Students see it only when reviewing, so it can name the diagnosis."
            />
          </CardContent>
        </Card>

        <Card className="[--card-spacing:--spacing(5)]">
          <CardContent className="space-y-4">
            <div>
              <h2 className="font-display text-lg">Patient chart</h2>
              <p className="text-xs text-muted-foreground">
                Each panel appears from the question you choose and stays.
                Never write an answer in a panel: later ones reach the
                student&apos;s browser before they are shown.
                {usageCount > 0 &&
                  ` Used in ${usageCount} test${usageCount === 1 ? "" : "s"}; those show your changes too.`}
              </p>
            </div>
            {panels.map((panel, i) => (
              <PanelFields
                key={panel.key}
                index={i}
                panel={panel}
                onChange={(patch) => patchPanel(panel.key, patch)}
                onRemove={() => setPanels((prev) => prev.filter((p) => p.key !== panel.key))}
              />
            ))}
            <Button
              type="button"
              variant="outline-muted"
              size="sm"
              disabled={panels.length >= 20}
              onClick={() =>
                setPanels((prev) => [
                  ...prev,
                  { key: crypto.randomUUID(), visibleFrom: 1, title: "", bodyMd: "" },
                ])
              }
            >
              <Plus data-icon="inline-start" />
              Add panel
            </Button>
          </CardContent>
        </Card>

        <Card className="[--card-spacing:--spacing(5)]">
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg">Questions</h2>
              {items.length < 6 && (
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/admin/questions/new?case=${study.id}`}>
                    <Plus data-icon="inline-start" />
                    Add question
                  </Link>
                </Button>
              )}
            </div>
            {ordered.length === 0 && (
              <p className="text-sm text-muted-foreground">
                No questions yet. A case study needs exactly six.
              </p>
            )}
            <ol className="space-y-2">
              {ordered.map((item, i) => (
                <li
                  key={item.id}
                  className="flex items-start gap-2 rounded-lg border border-border p-3"
                >
                  <span className="w-5 shrink-0 text-sm font-medium tabular-nums">{i + 1}</span>
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="line-clamp-2">{item.stem}</span>
                    {item.blocker && (
                      <span className="mt-1 block text-xs text-destructive">{item.blocker}</span>
                    )}
                  </span>
                  <span className="flex shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={i === 0}
                      onClick={() => move(i, -1)}
                      aria-label={`Move question ${i + 1} up`}
                    >
                      <ArrowUp />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={i === ordered.length - 1}
                      onClick={() => move(i, 1)}
                      aria-label={`Move question ${i + 1} down`}
                    >
                      <ArrowDown />
                    </Button>
                    <Button variant="ghost" size="icon-sm" asChild>
                      <Link href={`/admin/questions/${item.id}`} aria-label={`Edit question ${i + 1}`}>
                        <Pencil />
                      </Link>
                    </Button>
                  </span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>

        <AdminSubmit>Save changes</AdminSubmit>
      </form>

      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <Card className="[--card-spacing:--spacing(5)]">
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2">
              <Badge variant={study.is_published ? "default" : "secondary"}>
                {study.is_published ? "Published" : "Draft"}
              </Badge>
              <span className="text-sm text-muted-foreground">{record.examName}</span>
            </div>
            <FormMessage
              error={publishState?.error ?? deleteState?.error}
              success={publishState?.success}
            />
            <p className="text-xs text-muted-foreground">
              {study.is_published
                ? "Unpublishing stops new tests using it. Tests already started keep it."
                : (record.blocker ?? "Ready to publish. All six questions go live together.")}
            </p>
            <form action={publish}>
              <input type="hidden" name="caseId" value={study.id} />
              <input
                type="hidden"
                name="publish"
                value={study.is_published ? "false" : "true"}
              />
              <AdminSubmit
                className="w-full"
                variant={study.is_published ? "outline" : "default"}
                disabled={!study.is_published && (record.blocker !== null || unsaved)}
              >
                {study.is_published ? "Unpublish" : "Publish"}
              </AdminSubmit>
            </form>
            {!study.is_published && unsaved && (
              <p className="text-xs text-muted-foreground">Save your changes before publishing.</p>
            )}
            <form action={remove} className="border-t border-border pt-4">
              <input type="hidden" name="caseId" value={study.id} />
              <ConfirmSubmit
                size="sm"
                title={`Delete ${study.ref}?`}
                confirmLabel="Delete case study"
                description={
                  <>
                    The case study and its {items.length} question
                    {items.length === 1 ? "" : "s"} leave the bank and stop
                    appearing in new tests. Tests already taken keep them.
                  </>
                }
              >
                Delete case study
              </ConfirmSubmit>
            </form>
          </CardContent>
        </Card>
      </aside>
    </div>
  );
}

function PanelFields({
  panel,
  index,
  onChange,
  onRemove,
}: {
  panel: Panel;
  index: number;
  onChange: (patch: Partial<Panel>) => void;
  onRemove: () => void;
}) {
  const [preview, setPreview] = useState(false);
  const id = `panel-${panel.key}`;
  return (
    <div className="space-y-3 rounded-lg border border-border p-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-48 flex-1 space-y-1.5">
          <Label htmlFor={`${id}-title`}>Panel {index + 1} title</Label>
          <Input
            id={`${id}-title`}
            value={panel.title}
            onChange={(e) => onChange({ title: e.target.value })}
            placeholder="Nurses' notes, 1400"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-from`}>Shows from</Label>
          <select
            id={`${id}-from`}
            value={panel.visibleFrom}
            onChange={(e) => onChange({ visibleFrom: Number(e.target.value) })}
            className="h-9 rounded-lg border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                Question {n}
              </option>
            ))}
          </select>
        </div>
      </div>
      {preview ? (
        <div className="min-h-32 overflow-x-auto rounded-lg border border-border bg-background p-3">
          <Markdown>{panel.bodyMd || "*Nothing yet*"}</Markdown>
        </div>
      ) : (
        <Textarea
          rows={7}
          value={panel.bodyMd}
          onChange={(e) => onChange({ bodyMd: e.target.value })}
          aria-label={`Panel ${index + 1} text`}
          placeholder="Markdown: **bold**, lists, and tables with | between cells."
        />
      )}
      <div className="flex justify-between">
        <Button type="button" variant="ghost" size="xs" onClick={() => setPreview((v) => !v)}>
          {preview ? "Edit" : "Preview"}
        </Button>
        <ConfirmAction
          title="Remove this panel?"
          confirmLabel="Remove panel"
          onConfirm={onRemove}
          description="It goes for good when you save, from tests already taken too."
        >
          Remove panel
        </ConfirmAction>
      </div>
    </div>
  );
}
