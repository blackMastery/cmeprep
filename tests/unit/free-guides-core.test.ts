import { MarkdownManager } from "@tiptap/markdown";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { RichText } from "@/components/marketing/rich-text";
import {
  byFirstPublished,
  checkFreeGuide,
  cleanAlt,
  FREE_GUIDE_LIMITS,
  guideAudience,
  guideDateLine,
  guideEnding,
  isSlug,
  slugFrom,
} from "@/lib/free-guides-core";
import {
  countForeignImages,
  guideImageExtension,
  RICH_TEXT_EXTENSIONS,
  tidyMarkdown,
} from "@/lib/rich-text-core";
import { guideImageSrc, parseGuideFilePath, parseGuideImageSrc } from "@/lib/storage";

vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.example.com");

const GUIDE = "a0000000-0000-4000-8000-000000000001";
const OTHER = "a0000000-0000-4000-8000-000000000002";
const OBJECT = "b0000000-0000-4000-8000-000000000001";
const NOW = new Date("2026-12-30T12:00:00Z");
const image = (guide = GUIDE) => guideImageSrc(`${guide}/${OBJECT}-800x600.png`);
const file = (over = {}) => ({
  path: `${GUIDE}/${OBJECT}.pdf`,
  name: "Checklist.pdf",
  size: 1000,
  type: "application/pdf",
  ...over,
});
const full = {
  title: "How to register",
  summary: "What you need.",
  body: "Start here.",
  examId: "",
  checkedOn: "",
  files: [],
};
const check = (over: object, intent: "draft" | "publish" = "publish") =>
  checkFreeGuide({ ...full, ...over }, GUIDE, intent, NOW);

describe("checkFreeGuide", () => {
  it("accepts a complete guide, with no exam, date or files needed", () => {
    expect(check({})).toEqual({ value: full, errors: {} });
  });

  it("needs only a title for a draft", () => {
    expect(check({ summary: "", body: "" }, "draft").errors).toEqual({});
    expect(Object.keys(check({ title: " " }, "draft").errors)).toEqual(["title"]);
    expect(Object.keys(check({ summary: "", body: " " }).errors)).toEqual(["summary", "body"]);
  });

  it("holds the limits exactly", () => {
    for (const name of ["title", "summary", "body"] as const) {
      const max = FREE_GUIDE_LIMITS[name];
      expect(check({ [name]: "a".repeat(max) }).errors).toEqual({});
      expect(check({ [name]: "a".repeat(max + 1) }).errors[name]).toContain(String(max));
    }
  });

  it("refuses a date that isn't real or is in the future", () => {
    expect(check({ checkedOn: "2026-12-31" }).errors).toEqual({});
    expect(check({ checkedOn: "2027-01-02" }).errors.checkedOn).toBeTruthy();
    expect(check({ checkedOn: "2026-02-30" }).errors.checkedOn).toBeTruthy();
  });

  it.each([null, 3, "x", [], { title: {}, files: "no" }])("survives %j", (raw) => {
    expect(checkFreeGuide(raw, GUIDE, "publish", NOW).errors.title).toBeTruthy();
  });

  it("accepts only images uploaded to this guide, with a description", () => {
    expect(check({ body: `![A map](${image()})` }).errors).toEqual({});
    for (const body of [
      `![A map](${image(OTHER)})`,
      "![A map](https://example.com/a.png)",
      "![A map](<https://example.com/a.png>)",
      `![](${image()})`,
    ]) {
      expect(check({ body }, "draft").errors.body, body).toBeTruthy();
    }
    // Text that only looks like an image.
    expect(check({ body: "\\![A map](https://example.com)" }).errors).toEqual({});
  });

  it("accepts only files uploaded to this guide", () => {
    expect(check({ files: [file()] }).value.files).toEqual([file()]);
    for (const files of [
      [file({ path: `${OTHER}/${OBJECT}.pdf` })],
      [file({ path: `${GUIDE}/../secret.pdf` })],
      [file({ type: "application/msword" })],
      [file({ type: "text/html" })],
      [file({ size: 26 * 1024 * 1024 })],
      [file({ size: NaN })],
      [file(), file()],
      [null],
    ]) {
      expect(check({ files }).errors.files, JSON.stringify(files)).toBeTruthy();
    }
  });

  it("limits the number of files", () => {
    const files = (n: number) =>
      Array.from({ length: n }, (_, i) =>
        file({ path: `${GUIDE}/b0000000-0000-4000-8000-0000000001${String(i).padStart(2, "0")}.pdf` })
      );
    expect(check({ files: files(10) }).errors).toEqual({});
    expect(check({ files: files(11) }).errors.files).toContain("10");
  });
});

describe("addresses", () => {
  it.each([
    ["How to register for PLAB 1", "how-to-register-for-plab-1"],
    ["Étude: what's new & why?", "etude-whats-new-why"],
    ["--  --", "guide"],
    ["考试", "guide"],
    [`${"a".repeat(79)} b`, "a".repeat(79)],
  ])("%s", (title, slug) => {
    expect(slugFrom(title)).toBe(slug);
    expect(isSlug(slug)).toBe(true);
  });

  it.each(["", "A", "a--b", "-a", "a-", "a/b", "a b", "a".repeat(81)])("refuses %j", (slug) => {
    expect(isSlug(slug)).toBe(false);
  });

  it("reads only paths this app makes", () => {
    expect(parseGuideFilePath(`${GUIDE}/${OBJECT}.pdf`)).toEqual({ guideId: GUIDE, fileId: OBJECT, ext: "pdf" });
    expect(parseGuideFilePath(`${GUIDE}/${OBJECT}.png`)).toBeNull();
    expect(parseGuideImageSrc(image(), GUIDE)).toMatchObject({
      width: 800,
      height: 600,
      url: `https://db.example.com/storage/v1/object/public/guide-images/${GUIDE}/${OBJECT}-800x600.png`,
    });
    expect(parseGuideImageSrc(guideImageSrc(`${GUIDE}/${OBJECT}-0x600.png`), GUIDE)).toBeNull();
  });
});

describe("images in the editor and on the page", () => {
  const manager = new MarkdownManager({
    extensions: [...RICH_TEXT_EXTENSIONS, guideImageExtension(GUIDE)],
  });
  const roundTrip = (markdown: string) =>
    tidyMarkdown(manager.serialize(manager.parse(markdown)));
  const html = (children: string, imagesFor?: string) =>
    renderToStaticMarkup(RichText({ variant: "policy", children, imagesFor }));

  it("keeps an image, and the text around it, through a save", () => {
    const markdown = `Before\n\n![A map of centres](${image()})\n\n- one\n- two`;
    expect(roundTrip(markdown)).toBe(markdown);
    expect(roundTrip(roundTrip(markdown))).toBe(markdown);
  });

  it("writes a description that can't break the Markdown", () => {
    expect(cleanAlt(" a [b](c)\n\\ d ")).toBe("a b (c) d");
  });

  it("draws this guide's images and nothing else", () => {
    const own = html(`![A map](${image()})`, GUIDE);
    expect(own).toContain('alt="A map"');
    expect(own).toContain('width="800"');
    expect(html(`![x](${image(OTHER)})`, GUIDE)).not.toContain("<img");
    expect(html("![x](https://example.com/a.png)", GUIDE)).not.toContain("<img");
    expect(html(`![x][a]\n\n[a]: https://example.com/a.png`, GUIDE)).not.toContain("<img");
  });

  it("still draws no images anywhere else", () => {
    expect(html(`![A map](${image()})`)).not.toContain("<img");
  });

  it("counts the pictures a paste will lose", () => {
    expect(countForeignImages('<p>a</p><img src="https://x/a.png"><IMG src="data:x">')).toBe(2);
    expect(countForeignImages(`<img data-guide-src="${image()}">`)).toBe(0);
    expect(countForeignImages("<p>text</p>")).toBe(0);
  });
});

describe("what readers see", () => {
  it("orders by first publish, newest first", () => {
    const guides = [
      { id: "b", firstPublishedAt: "2026-01-01T00:00:00Z" },
      { id: "c", firstPublishedAt: "2026-03-01T00:00:00Z" },
      { id: "a", firstPublishedAt: "2026-01-01T00:00:00Z" },
    ];
    expect(guides.sort(byFirstPublished).map((g) => g.id)).toEqual(["c", "a", "b"]);
  });

  it("dates the guide", () => {
    expect(guideDateLine("2026-12-24", "2026-12-30T01:00:00Z")).toBe("Facts checked on 24 December 2026");
    expect(guideDateLine("", "2026-12-30T01:00:00Z")).toBe("Updated on 30 December 2026");
  });

  it("ends with the right button", () => {
    const sold = { isActive: true };
    const retired = { isActive: false };
    expect(guideEnding(null, true, true)).toBeNull();
    expect(guideEnding(sold, true, true)).toBe("practice");
    expect(guideEnding(retired, true, true)).toBe("practice");
    expect(guideEnding(sold, false, true)).toBe("buy");
    expect(guideEnding(sold, false, false)).toBeNull();
    expect(guideEnding(retired, false, true)).toBeNull();
  });
});

describe("guideAudience", () => {
  const reader = (id: string, over = {}) => ({ id, role: "student", banned: false, hadExam: false, ...over });
  const readers = [
    reader("none"),
    reader("had", { hadExam: true }),
    reader("trial", { role: "trial" }),
    reader("admin", { role: "admin" }),
    reader("banned", { hadExam: true, banned: true }),
  ];

  it("sends an exam's guide to its students and to trial users", () => {
    expect(guideAudience(readers, "exam")).toEqual(["had", "trial", "admin"]);
  });

  it("sends a general guide to everyone who isn't banned", () => {
    expect(guideAudience(readers, null)).toEqual(["none", "had", "trial", "admin"]);
  });
});
