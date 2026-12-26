import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  authoredKeyChanged,
  checkAuthoredItem,
  describeKey,
  highlightMarkup,
  parseHighlightMarkup,
  sameItem,
} from "@/lib/ngn-authoring-core";
import { templateParts } from "@/lib/ngn-core";
import { anyJson, anyText, damaged, FUZZ_TIMEOUT, isStorable, ngnItem, runs, stringsIn } from "./support";

const reversedKeys = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(reversedKeys)
    : v !== null && typeof v === "object"
      ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, reversedKeys(x)]))
      : v;

/** Passages of real marks around awkward phrases; loose brackets alone almost
 * never line up into one. */
const scrap = fc
  .array(fc.constantFrom("[", "]", "*", " ", "\n", "\t", "a", "pale skin", "\u00a0"), { maxLength: 5 })
  .map((parts) => parts.join(""));
const phrase = fc.oneof({ weight: 4, arbitrary: scrap }, { weight: 1, arbitrary: anyText });
const markup = fc
  .array(
    fc.oneof(
      phrase,
      phrase.map((p) => `[[${p}]]`),
      phrase.map((p) => `[[*${p}]]`),
      fc.constant("\n\n")
    ),
    { maxLength: 6 }
  )
  .map((parts) => parts.join(""));

describe("fuzz: writing NGN items", { timeout: FUZZ_TIMEOUT }, () => {
  it("checks any item without throwing, and accepts only what it accepts again", () => {
    fc.assert(
      fc.property(fc.oneof(anyJson, damaged(ngnItem)), (raw) => {
        const checked = checkAuthoredItem(raw);
        if (!checked.ok) {
          expect(checked.error).not.toBe("");
          return;
        }
        expect(stringsIn(checked.item.content).filter((s) => !isStorable(s))).toEqual([]);
        expect(checkAuthoredItem(checked.item)).toEqual(checked);
        describeKey(checked.item);
      }),
      runs(3)
    );
  });

  it("does not see a new version when only the key order changed", () => {
    fc.assert(
      fc.property(ngnItem, (item) => {
        const reordered = reversedKeys(item) as typeof item;
        expect(sameItem(item, reordered)).toBe(true);
        expect(authoredKeyChanged(item, reordered)).toBe(false);
      }),
      runs()
    );
  });

  // The editor shows the stored passage as markup and saves what it parses:
  // a phrase that reads back differently changes the answer key unasked.
  it("saves a highlight passage back unchanged", () => {
    fc.assert(
      fc.property(markup, (text) => {
        const first = parseHighlightMarkup(text);
        if (!first.ok) return;
        const again = parseHighlightMarkup(
          highlightMarkup({ format: "highlight", blocks: first.blocks }, first.key)
        );
        expect(again).toEqual(first);
      }),
      runs(10)
    );
  });

  it("splits a sentence into parts that join back to it", () => {
    fc.assert(
      fc.property(anyText, (text) => {
        const joined = templateParts(text)
          .map((p) => (p.kind === "text" ? p.text : "[]"))
          .join("");
        expect(joined).toBe(text.replace(/\[\d{1,2}\]/g, "[]"));
      }),
      runs()
    );
  });
});
