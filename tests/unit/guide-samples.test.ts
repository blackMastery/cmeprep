import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ADMIN_GUIDE_IMAGES,
  GUIDE_IMAGES,
  isAdminGuideImage,
  isGuideImage,
} from "@/lib/guide-images";
import { CASE_SAMPLE, CHOICE_SAMPLES, NGN_SAMPLES } from "@/lib/guide-samples";
import { keyIssue, NGN_FORMATS, ngnContentSchema, type ScoringRule } from "@/lib/ngn-core";

describe("how-to guide samples", () => {
  const ngn = [...Object.values(NGN_SAMPLES), ...CASE_SAMPLE.questions];

  it.each(ngn.map((s) => [s.stem, s] as const))("is a valid item: %s", (_, sample) => {
    const { format } = sample.content;
    const rule: ScoringRule =
      format === "highlight" || format === "grouped" ? "plus_minus" : "zero_one";
    expect(ngnContentSchema.safeParse(sample.content).error).toBeUndefined();
    expect(keyIssue(sample.content, rule, null, sample.key)).toBeNull();
  });

  it("shows every interactive format", () => {
    expect(Object.keys(NGN_SAMPLES).sort()).toEqual([...NGN_FORMATS].sort());
  });

  it("only marks real options as correct", () => {
    for (const { options, correct } of Object.values(CHOICE_SAMPLES)) {
      const ids = options.map((o) => o.id);
      expect(correct.every((id) => ids.includes(id))).toBe(true);
    }
  });
});

describe("how-to guide images", () => {
  it.each(Object.keys(GUIDE_IMAGES))("%s is a private file", (name) => {
    expect(existsSync(path.join("content/guide", `${name}.webp`))).toBe(true);
    expect(existsSync(path.join("public", `${name}.webp`))).toBe(false);
  });

  it.each(Object.keys(ADMIN_GUIDE_IMAGES))("admin %s is a private file", (name) => {
    expect(existsSync(path.join("content/admin-guide", `${name}.webp`))).toBe(true);
    expect(existsSync(path.join("public", `${name}.webp`))).toBe(false);
  });

  it("never serves an admin screenshot from the student route", () => {
    for (const name of Object.keys(ADMIN_GUIDE_IMAGES)) {
      expect(isGuideImage(name), name).toBe(false);
    }
    expect(isAdminGuideImage("../guide/submit")).toBe(false);
  });

  it("refuses names that aren't listed", () => {
    expect(isGuideImage("exam-screen")).toBe(true);
    expect(isGuideImage("../../.env")).toBe(false);
    expect(isGuideImage("constructor")).toBe(false);
  });
});
