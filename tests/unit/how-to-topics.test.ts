import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HOW_TO_TOPICS } from "@/lib/how-to-topics";

const source = (slug: string) =>
  readFileSync(`components/guide/pages/${slug}.tsx`, "utf8");

describe("how-to topics", () => {
  it.each(HOW_TO_TOPICS)("$slug lists the sections on its page, in order", (topic) => {
    const onPage = [
      ...source(topic.slug).matchAll(/<GuideSection\s+id="([^"]+)"\s+title="([^"]+)"/g),
    ].map(([, id]) => id);
    expect(onPage).toEqual(topic.sections.map(({ id }) => id));
  });

  it("links only to guides and sections that exist", () => {
    for (const { slug } of HOW_TO_TOPICS) {
      for (const [, to, id] of source(slug).matchAll(/"\/how-to\/([\w-]+)(?:#([\w-]+))?"/g)) {
        const target = HOW_TO_TOPICS.find((topic) => topic.slug === to);
        expect(target, to).toBeDefined();
        if (id) expect(target!.sections.map((s) => s.id as string)).toContain(id);
      }
    }
  });
});
