import Image from "next/image";
import Link from "next/link";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Nodes } from "mdast";
import { EcgDivider } from "@/components/brand/ecg-line";
import { parseGuideImageSrc } from "@/lib/storage";

/** A Markdown table cell can only hold a line break as "<br>", and raw HTML is
 * otherwise printed as text. This lets that one tag through. */
function remarkLineBreaks() {
  const visit = (node: Nodes) => {
    if (!("children" in node)) return;
    node.children.forEach((child, i) => {
      if (child.type === "html" && /^<br\s*\/?>$/i.test(child.value)) {
        (node.children as Nodes[])[i] = { type: "break" };
      } else visit(child);
    });
  };
  return visit;
}

const LINK_CLASS = "text-primary underline underline-offset-2";

function RichLink({ href = "", children }: { href?: string; children?: React.ReactNode }) {
  if (href.startsWith("/")) {
    return (
      <Link href={href} className={LINK_CLASS}>
        {children}
      </Link>
    );
  }
  const external = /^https?:/.test(href);
  return (
    <a
      href={href}
      className={LINK_CLASS}
      {...(external && { target: "_blank", rel: "noopener noreferrer" })}
    >
      {children}
    </a>
  );
}

const SHARED: Components = {
  a: ({ href, children }) => <RichLink href={href}>{children}</RichLink>,
  strong: ({ children }) => (
    <strong className="font-semibold text-foreground">{children}</strong>
  ),
  h3: ({ children }) => (
    <h3 className="mt-6 font-display text-lg font-semibold">{children}</h3>
  ),
  blockquote: ({ children }) => (
    <blockquote className="mt-4 rounded-lg bg-secondary/40 px-5 py-4 leading-relaxed text-foreground [&>p]:mt-0 [&>p]:text-foreground">
      {children}
    </blockquote>
  ),
  table: ({ children }) => (
    <div className="mt-4 overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-left text-sm leading-relaxed">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-secondary/40">{children}</thead>,
  th: ({ children }) => (
    <th scope="col" className="px-4 py-3 font-semibold text-foreground">
      {children}
    </th>
  ),
  tr: ({ children }) => (
    <tr className="border-border align-top not-first:border-t [tbody_&]:border-t">
      {children}
    </tr>
  ),
  td: ({ children }) => (
    <td className="px-4 py-3 text-muted-foreground first:w-2/5 first:font-medium first:text-foreground">
      {children}
    </td>
  ),
};

/** The page already has its own <h1>, so a `#` heading is drawn like `##`. */
const policyHeading: Components["h2"] = ({ children }) => (
  <h2 className="mt-10 font-display text-xl font-semibold tracking-tight first:mt-0 sm:text-2xl">
    {children}
  </h2>
);
const pageHeading: Components["h2"] = ({ children }) => (
  <>
    <EcgDivider className="my-12" />
    <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
      {children}
    </h2>
  </>
);

/** A guide's section titles are <h2>, so headings inside one start at <h3>. */
const guideHeading: Components["h2"] = ({ children }) => (
  <h3 className="mt-6 font-display text-lg font-semibold">{children}</h3>
);

type Variant = "policy" | "page" | "guide";

const POLICY: Components = {
  ...SHARED,
  h1: policyHeading,
  h2: policyHeading,
  p: ({ children }) => (
    <p className="mt-4 leading-relaxed text-muted-foreground">{children}</p>
  ),
  ul: ({ children }) => (
    <ul className="mt-4 list-disc space-y-2.5 pl-5 leading-relaxed text-muted-foreground marker:text-primary">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="mt-4 list-decimal space-y-2.5 pl-5 leading-relaxed text-muted-foreground marker:text-primary">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="pl-1">{children}</li>,
};

const VARIANTS: Record<Variant, Components> = {
  policy: POLICY,
  guide: {
    ...POLICY,
    h1: guideHeading,
    h2: guideHeading,
    h3: ({ children }) => <h4 className="mt-5 font-semibold">{children}</h4>,
  },
  page: {
    ...SHARED,
    h1: pageHeading,
    h2: pageHeading,
    p: ({ children }) => (
      <p className="mt-6 text-lg leading-relaxed text-muted-foreground">{children}</p>
    ),
    ul: ({ children }) => (
      <ul className="mt-4 list-disc space-y-3 [h2+&]:mt-6 pl-6 text-lg leading-relaxed text-muted-foreground marker:text-primary">
        {children}
      </ul>
    ),
    ol: ({ children }) => (
      <ol className="mt-4 list-decimal space-y-3 [h2+&]:mt-6 pl-6 text-lg leading-relaxed text-muted-foreground marker:text-primary">
        {children}
      </ol>
    ),
    li: ({ children }) => <li className="pl-1">{children}</li>,
  },
};

const guideImage = (guideId: string): Components["img"] =>
  function GuideImage({ src, alt }) {
    const image = parseGuideImageSrc(src, guideId);
    if (!image) return null;
    return (
      <Image
        src={image.url}
        alt={alt ?? ""}
        width={image.width}
        height={image.height}
        sizes="(max-width: 768px) 100vw, 720px"
        className="mx-auto my-2 h-auto max-h-[80svh] w-auto max-w-full rounded-lg border border-border"
      />
    );
  };

/**
 * Markdown an admin writes in /admin/settings, drawn like the page it belongs
 * to; the editor's preview uses the same component. Raw HTML is never passed
 * through (no rehype-raw), and images are left out because a policy or About
 * page should not load a file from another site. A free guide passes its id in
 * `imagesFor` and may show its own uploads, and nothing else.
 */
export function RichText({
  children,
  variant,
  imagesFor,
}: {
  children: string;
  variant: Variant;
  imagesFor?: string;
}) {
  const components = imagesFor
    ? { ...VARIANTS[variant], img: guideImage(imagesFor) }
    : VARIANTS[variant];
  return (
    // An About page heading brings its divider, which keeps its space above.
    <div className={variant === "page" ? undefined : "[&>:first-child]:mt-0"}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkLineBreaks]}
        components={components}
        disallowedElements={imagesFor ? [] : ["img"]}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
