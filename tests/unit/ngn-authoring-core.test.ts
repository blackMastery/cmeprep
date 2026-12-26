import { describe, expect, it } from "vitest";
import { highlightMarkup, parseHighlightMarkup } from "@/lib/ngn-authoring-core";

describe("saving a highlight passage again", () => {
  // Unchanged text must read back the same: "[[ *a]]" used to come back as
  // "[[*a]]", turning a wrong phrase into a correct one.
  it.each(["[[ *a]] [[b]]", "[[ [a]]", "[[a] ]]", "[[*a] ]]", "[[**a]]", "[[*[a]]"])("keeps %s", (text) => {
    const first = parseHighlightMarkup(text);
    if (!first.ok) throw new Error(first.error);
    const again = highlightMarkup({ format: "highlight", blocks: first.blocks }, first.key);
    expect(again).toBe(text);
    expect(parseHighlightMarkup(again)).toEqual(first);
  });
});
