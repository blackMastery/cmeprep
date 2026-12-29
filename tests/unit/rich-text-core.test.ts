import { MarkdownManager } from "@tiptap/markdown";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RichText } from "@/components/marketing/rich-text";
import {
  linkHref,
  normalizePastedHeadings,
  RICH_TEXT_EXTENSIONS,
  tidyMarkdown,
} from "@/lib/rich-text-core";
import { SITE_CONTENT_DEFAULTS as D } from "@/lib/site-content-defaults";

const manager = new MarkdownManager({ extensions: RICH_TEXT_EXTENSIONS });
const roundTrip = (markdown: string) =>
  tidyMarkdown(manager.serialize(manager.parse(markdown)));
const write = (...content: object[]) =>
  tidyMarkdown(manager.serialize({ type: "doc", content } as never));
const html = (markdown: string) =>
  renderToStaticMarkup(
    RichText({ variant: "policy", children: markdown })
  );
const text = (value: string) => ({ type: "text", text: value });
const paragraph = (...content: object[]) => ({ type: "paragraph", content });

describe("opening text in the editor and saving it", () => {
  it.each([
    ["terms", D.terms.body],
    ["refunds", D.refunds.body],
    ["disclaimer", D.disclaimer.body],
    ["privacy", D.privacy.body],
    ["about", D.about.body],
    ["about intro", D.about.intro],
    ["placeholders", "{{tutor_daily}} a day, {{tutor_trial}} free. {{email}}"],
    ["symbols", "[exam] a_b_c 5 * 3 * 2, 1 < 2 & R&D"],
    ["nested list", "- one\n  - two\n- three"],
    // <br> in a cell needs a browser to parse, so it isn't covered here.
    ["table", "| a | b |\n| --- | --- |\n| **one** | x\\|y |"],
  ])("%s looks the same to a visitor", (_, markdown) => {
    const saved = roundTrip(markdown);
    expect(html(saved)).toBe(html(markdown));
    expect(roundTrip(saved)).toBe(saved);
  });

  it("keeps placeholders exactly as written", () => {
    expect(roundTrip("Up to {{tutor_daily}} a day")).toBe(
      "Up to {{tutor_daily}} a day"
    );
  });
});

describe("what the editor writes", () => {
  it("keeps a paragraph that starts like a list or heading a paragraph", () => {
    const lines = ["1. Who we are", "- dash", "# hash", "+592 641 9483"];
    const markdown = write(...lines.map((line) => paragraph(text(line))));
    const out = html(markdown);
    for (const line of lines) expect(out).toContain(`>${line}</p>`);
    expect(roundTrip(markdown)).toBe(markdown);
  });

  it("drops blank paragraphs", () => {
    expect(
      write(paragraph(text("a")), paragraph(), paragraph(), paragraph(text("b")), paragraph())
    ).toBe("a\n\nb");
  });

  it("shows a line break in a table cell as a break, and no other HTML", () => {
    const out = html("| a |\n| --- |\n| one<br>two |\n\n<img src=x onerror=y>");
    expect(out).toContain("one<br/>");
    expect(out).not.toContain("<img");
  });
});

describe("normalizePastedHeadings", () => {
  it("maps Word's headings to the two levels there are", () => {
    expect(
      normalizePastedHeadings('<h1 class="x">A</h1><h2>B</h2><h5>C</h5><hr>')
    ).toBe('<h2 class="x">A</h2><h2>B</h2><h3>C</h3><hr>');
  });
});

describe("linkHref", () => {
  it.each([
    ["/refunds", "/refunds"],
    [" example.com/a ", "https://example.com/a"],
    ["http://example.com", "http://example.com"],
    ["info@cmeqbank.com", "mailto:info@cmeqbank.com"],
    ["mailto:a@b.com", "mailto:a@b.com"],
  ])("%s", (typed, href) => expect(linkHref(typed)).toBe(href));

  it.each(["", "two words", "refunds", "javascript:alert(1)", "data:text/html,x", "//evil.test"])(
    "refuses %j",
    (typed) => expect(linkHref(typed)).toBeNull()
  );
});
