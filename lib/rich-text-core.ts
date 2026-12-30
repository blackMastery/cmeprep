import { Image } from "@tiptap/extension-image";
import { Paragraph } from "@tiptap/extension-paragraph";
import { TableKit } from "@tiptap/extension-table";
import { Markdown } from "@tiptap/markdown";
import StarterKit from "@tiptap/starter-kit";
import { cleanAlt } from "@/lib/free-guides-core";
import { parseGuideImageSrc } from "@/lib/storage";

/**
 * The formatting editor in /admin/settings, minus its screen: which formatting
 * it knows and how that becomes Markdown.
 *
 * Markdown stays the stored form, so the public pages, the version history and
 * the seed don't depend on the editor. The toolbar can therefore only offer
 * what Markdown can hold and components/marketing/rich-text.tsx draws.
 */

/** Text that would start a list or a heading if it opened a line. */
const LINE_START = /^(?:(\d+)([.)])|([-+#]+))(?=\s|$)/gm;

const PlainParagraph = Paragraph.extend({
  renderMarkdown: (node, helpers) =>
    // An empty paragraph gives "" rather than Tiptap's "&nbsp;", which the
    // public page would show as a stray blank line.
    helpers
      .renderChildren(node.content ?? [])
      .replace(LINE_START, (_, number, mark, symbols) =>
        symbols ? `\\${symbols}` : `${number}\\${mark}`
      ),
});

export const RICH_TEXT_EXTENSIONS = [
  StarterKit.configure({
    paragraph: false,
    // The page title is the only first-level heading.
    heading: { levels: [2, 3] },
    // Markdown has no underline.
    underline: false,
    link: {
      openOnClick: false,
      // The policies name cmeqbank.com without linking it; typing near it
      // must not turn it into a link.
      autolink: false,
      defaultProtocol: "https",
    },
  }),
  PlainParagraph,
  TableKit.configure({ table: { resizable: false } }),
  Markdown,
];

/**
 * Images, for free guides only. The text keeps a site path; this draws it from
 * storage. A pasted picture is accepted only if it is one of this guide's own
 * uploads, marked by data-guide-src, so no guide loads a file from elsewhere.
 */
export function guideImageExtension(guideId: string) {
  return Image.extend({
    // Typing ![x](address) would otherwise add any image from any site.
    addInputRules: () => [],
    addAttributes: () => ({
      src: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute("data-guide-src"),
        renderHTML: ({ src }: { src?: unknown }) => {
          const image = parseGuideImageSrc(src, guideId);
          return image
            ? {
                src: image.url,
                width: image.width,
                height: image.height,
                "data-guide-src": src,
              }
            : {};
        },
      },
      alt: { default: "" },
    }),
    parseHTML: () => [
      {
        tag: "img[data-guide-src]",
        getAttrs: (element) =>
          parseGuideImageSrc(element.getAttribute("data-guide-src"), guideId)
            ? null
            : false,
      },
    ],
    renderMarkdown: (node) =>
      `![${cleanAlt(String(node.attrs?.alt ?? ""))}](${node.attrs?.src ?? ""})`,
  });
}

/** How many pictures in pasted HTML the editor will leave out. */
export function countForeignImages(html: string): number {
  return (html.match(/<(?:img|v:imagedata)\b[^>]*>/gi) ?? []).filter(
    (tag) => !tag.includes("data-guide-src")
  ).length;
}

/** Tidy the editor's Markdown for storage. */
export function tidyMarkdown(markdown: string): string {
  return (
    markdown
      // Escaping the underscore would stop {{tutor_daily}} being recognised.
      .replace(/\{\{[^{}\n]*\}\}/g, (placeholder) =>
        placeholder.replaceAll("\\", "")
      )
      .replace(/\n{3,}/g, "\n\n")
      .trim()
  );
}

/**
 * Pasted headings, mapped to the two levels there are. Word marks its sections
 * as level 1, which would otherwise arrive as ordinary paragraphs.
 */
export function normalizePastedHeadings(html: string): string {
  return html
    .replace(/<(\/?)h1(?=[\s>])/gi, "<$1h2")
    .replace(/<(\/?)h[4-6](?=[\s>])/gi, "<$1h3");
}

/** What someone typed into the link box, as an address. Null if it isn't one. */
export function linkHref(typed: string): string | null {
  const text = typed.trim();
  if (text === "" || /\s/.test(text) || text.startsWith("//")) return null;
  if (/^[/#]/.test(text)) return text;
  if (/^mailto:.+@.+/i.test(text)) return text;
  if (/^[^@/:]+@[^@/:]+\.[^@/:]+$/.test(text)) return `mailto:${text}`;
  const address = /^https?:\/\//i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(address);
    // "javascript:alert(1)" lands here as a host with a bad port and throws.
    return url.hostname.includes(".") && !url.username ? address : null;
  } catch {
    return null;
  }
}
