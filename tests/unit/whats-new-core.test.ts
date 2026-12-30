import { describe, expect, it } from "vitest";
import { HOW_TO_TOPICS } from "@/lib/how-to-topics";
import { featuresSeenSchema } from "@/lib/validation";
import {
  FEATURE_KEYS,
  FEATURES,
  featuresAt,
  featuresSince,
} from "@/lib/whats-new-core";

describe("what's new", () => {
  it("announces only what is newer than the account", () => {
    expect(featuresSince("2026-07-18T00:00:00Z")).toEqual(FEATURE_KEYS);
    expect(featuresSince("2099-01-01T00:00:00Z")).toEqual([]);
  });

  it("counts a page and the pages under it, and nothing else", () => {
    expect(featuresAt("/guides")).toEqual(["free-guides"]);
    expect(featuresAt("/guides/plab-1")).toEqual(["free-guides"]);
    expect(featuresAt("/guides-other")).toEqual([]);
    expect(featuresAt("/resources/guides/x")).toEqual(["exam-guides"]);
    expect(featuresAt("/how-to/case-studies")).toEqual(["case-studies", "how-to"]);
    expect(featuresAt("/how-to")).toEqual(["how-to"]);
    expect(featuresAt("/dashboard")).toEqual([]);
  });

  it("has unique keys, real dates and how-to links that exist", () => {
    expect(new Set(FEATURE_KEYS).size).toBe(FEATURE_KEYS.length);
    const topics = HOW_TO_TOPICS.map((t) => `/how-to/${t.slug}`);
    for (const { href, releasedAt } of FEATURES) {
      expect(Date.parse(releasedAt)).not.toBeNaN();
      if (href.startsWith("/how-to/")) expect(topics).toContain(href);
    }
  });

  it("only stores features on the list", () => {
    expect(featuresSeenSchema.safeParse({ features: FEATURE_KEYS }).success).toBe(true);
    expect(featuresSeenSchema.safeParse({ features: ["other"] }).success).toBe(false);
    expect(featuresSeenSchema.safeParse({ features: [] }).success).toBe(false);
  });
});
