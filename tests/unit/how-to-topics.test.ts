import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ADMIN_HOW_TO_TOPICS } from "@/lib/admin-how-to-topics";
import { HOW_TO_TOPICS, type HowToTopicInfo } from "@/lib/how-to-topics";

const GUIDES: {
  name: string;
  topics: readonly HowToTopicInfo[];
  folder: string;
  basePath: string;
}[] = [
  { name: "student", topics: HOW_TO_TOPICS, folder: "pages", basePath: "/how-to" },
  { name: "admin", topics: ADMIN_HOW_TO_TOPICS, folder: "admin", basePath: "/admin/how-to" },
];

describe.each(GUIDES)("$name how-to topics", ({ topics, folder, basePath }) => {
  const source = (slug: string) =>
    readFileSync(`components/guide/${folder}/${slug}.tsx`, "utf8");

  it.each(topics)("$slug lists the sections on its page, in order", (topic) => {
    const onPage = [
      ...source(topic.slug).matchAll(/<GuideSection\s+id="([^"]+)"\s+title="([^"]+)"/g),
    ].map(([, id]) => id);
    expect(onPage).toEqual(topic.sections.map(({ id }) => id));
  });

  it("links only to guides and sections that exist", () => {
    const links = new RegExp(`"${basePath}/([\\w-]+)(?:#([\\w-]+))?"`, "g");
    for (const { slug } of topics) {
      for (const [, to, id] of source(slug).matchAll(links)) {
        const target = topics.find((topic) => topic.slug === to);
        expect(target, to).toBeDefined();
        if (id) expect(target!.sections.map((s) => s.id)).toContain(id);
      }
    }
  });
});
