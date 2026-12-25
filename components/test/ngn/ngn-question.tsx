"use client";

import type { NgnContent, NgnFormat, SlotMap } from "@/lib/ngn-core";
import { Markdown } from "@/components/markdown";
import { Bowtie } from "@/components/test/ngn/bowtie";
import { DragDrop } from "@/components/test/ngn/dragdrop";
import { Dropdown } from "@/components/test/ngn/dropdown";
import { Grouped } from "@/components/test/ngn/grouped";
import { Highlight } from "@/components/test/ngn/highlight";
import { Matrix } from "@/components/test/ngn/matrix";
import { Numeric } from "@/components/test/ngn/numeric";

const INSTRUCTION: Record<NgnFormat, string> = {
  highlight: "Select the phrases to highlight. Select one again to clear it.",
  matrix: "Choose one answer in each row.",
  dropdown: "Choose the best option for each blank.",
  dragdrop: "Choose an answer, then the blank it belongs in.",
  grouped: "Select all that apply in each group.",
  bowtie: "Choose an answer, then the place it belongs in: 2 actions, 1 condition, 2 parameters.",
  numeric: "Type your answer as a number.",
};

const EMPTY: SlotMap = {};
const ignore = () => {};

/**
 * Any NGN item, for the exam, tutor, review, bookmark and admin screens.
 * Controlled. `review` is the answer key, so pass it only when the server has
 * already served it; the item is then read-only and marked.
 *
 * Key it by question: the tap-to-place formats remember the picked-up choice.
 */
export function NgnQuestion({
  content,
  response,
  onChange = ignore,
  disabled = false,
  review = null,
}: {
  /** Null = the stored item could not be read. */
  content: NgnContent | null;
  response: SlotMap | null;
  onChange?: (next: SlotMap) => void;
  disabled?: boolean;
  review?: SlotMap | null;
}) {
  if (!content) {
    return (
      <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
        This question can&apos;t be displayed. Please report it and move on.
      </p>
    );
  }

  const readOnly = disabled || review !== null;
  const shared = { response: response ?? EMPTY, onChange, disabled: readOnly, review };

  return (
    <div className="space-y-4">
      {content.exhibitMd && (
        <div className="overflow-x-auto rounded-xl border border-border bg-card p-4">
          <Markdown>{content.exhibitMd}</Markdown>
        </div>
      )}
      {!readOnly && (
        <p className="text-sm font-medium text-primary">{INSTRUCTION[content.format]}</p>
      )}
      <Format content={content} {...shared} />
    </div>
  );
}

function Format({
  content,
  ...props
}: {
  content: NgnContent;
  response: SlotMap;
  onChange: (next: SlotMap) => void;
  disabled: boolean;
  review: SlotMap | null;
}) {
  switch (content.format) {
    case "highlight":
      return <Highlight content={content} {...props} />;
    case "matrix":
      return <Matrix content={content} {...props} />;
    case "dropdown":
      return <Dropdown content={content} {...props} />;
    case "dragdrop":
      return <DragDrop content={content} {...props} />;
    case "grouped":
      return <Grouped content={content} {...props} />;
    case "bowtie":
      return <Bowtie content={content} {...props} />;
    case "numeric":
      return <Numeric content={content} {...props} />;
  }
}
