import { Fragment, type ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { OG_IMAGE, SITE_NAME, SUPPORT_EMAIL, TWITTER_IMAGE } from "@/lib/site";
import { EcgDivider } from "@/components/brand/ecg-line";

/** The policy pages, in the order they are linked. */
export const POLICY_LINKS = [
  { href: "/terms", label: "Terms of use" },
  { href: "/refunds", label: "Refund policy" },
  { href: "/disclaimer", label: "Exam disclaimer" },
  { href: "/privacy", label: "Privacy policy" },
] as const;

/** Short disclaimer for the footer and checkout; /disclaimer is the full one. */
export const EXAM_DISCLAIMER_SHORT =
  "CMEQbank is an independent study service. It is not affiliated with, endorsed by or approved by any examination body, including those that run the CAMC, USMLE, PLAB and NCLEX examinations. Exam names belong to their owners. Our questions are for study only and do not guarantee a result.";

/** Text may use **bold** and [label](/path); the support email links itself. */
type PolicyBlock =
  | { p: string }
  | { quote: string }
  | { list: readonly string[] }
  | {
      table: {
        head: readonly string[];
        rows: readonly (readonly string[])[];
      };
    };

export type PolicySection = {
  /** Omitted for an opening passage above the first heading. */
  heading?: string;
  blocks: readonly PolicyBlock[];
};

export function policyMetadata({
  path,
  title,
  description,
}: {
  path: string;
  title: string;
  description: string;
}): Metadata {
  const social = { title: `${title} · ${SITE_NAME}`, description };
  return {
    title,
    description,
    alternates: { canonical: path },
    // Images are repeated because a page-level openGraph/twitter replaces the
    // root's instead of merging. See lib/site.ts.
    openGraph: { ...social, url: path, images: [OG_IMAGE] },
    twitter: { ...social, images: [TWITTER_IMAGE] },
  };
}

const LINK_CLASS = "text-primary underline underline-offset-2";

function inline(text: string): ReactNode {
  return text
    .split(/(\*\*.+?\*\*|\[[^\]]+\]\([^)]+\)|info@cmeqbank\.com)/)
    .map((part, i) => {
      if (part === SUPPORT_EMAIL) {
        return (
          <a key={i} href={`mailto:${part}`} className={LINK_CLASS}>
            {part}
          </a>
        );
      }
      if (part.startsWith("**")) {
        return (
          <strong key={i} className="font-semibold text-foreground">
            {part.slice(2, -2)}
          </strong>
        );
      }
      const link = /^\[(.+)\]\((.+)\)$/.exec(part);
      if (link) {
        return (
          <Link key={i} href={link[2]} className={LINK_CLASS}>
            {link[1]}
          </Link>
        );
      }
      return <Fragment key={i}>{part}</Fragment>;
    });
}

function Block({ block }: { block: PolicyBlock }) {
  if ("p" in block) {
    return (
      <p className="mt-4 leading-relaxed text-muted-foreground">
        {inline(block.p)}
      </p>
    );
  }
  if ("quote" in block) {
    return (
      <blockquote className="mt-4 rounded-lg bg-secondary/40 px-5 py-4 leading-relaxed">
        {inline(block.quote)}
      </blockquote>
    );
  }
  if ("list" in block) {
    return (
      <ul className="mt-4 list-disc space-y-2.5 pl-5 leading-relaxed text-muted-foreground marker:text-primary">
        {block.list.map((item) => (
          <li key={item} className="pl-1">
            {inline(item)}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <div className="mt-4 overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-left text-sm leading-relaxed">
        <thead className="bg-secondary/40">
          <tr>
            {block.table.head.map((cell) => (
              <th key={cell} scope="col" className="px-4 py-3 font-semibold">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.table.rows.map(([first, ...rest]) => (
            <tr key={first} className="border-t border-border align-top">
              <th scope="row" className="w-2/5 px-4 py-3 font-medium">
                {inline(first)}
              </th>
              {rest.map((cell) => (
                <td key={cell} className="px-4 py-3 text-muted-foreground">
                  {inline(cell)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PolicyPage({
  path,
  title,
  lastUpdated,
  sections,
}: {
  path: string;
  title: string;
  lastUpdated: string;
  sections: readonly PolicySection[];
}) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:py-16">
      <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
        {title}
      </h1>
      <p className="mt-3 text-sm text-muted-foreground">
        Last updated {lastUpdated}
      </p>

      <EcgDivider className="my-10" />

      <div className="space-y-10">
        {sections.map((section, i) => (
          <section key={section.heading ?? i}>
            {section.heading && (
              <h2 className="font-display text-xl font-semibold tracking-tight sm:text-2xl">
                {section.heading}
              </h2>
            )}
            {section.blocks.map((block, j) => (
              <Block key={j} block={block} />
            ))}
          </section>
        ))}
      </div>

      <EcgDivider className="my-10" />

      <nav
        aria-label="Our other policies"
        className="flex flex-wrap gap-x-6 gap-y-2 text-sm"
      >
        {POLICY_LINKS.filter((link) => link.href !== path).map((link) => (
          <Link key={link.href} href={link.href} className={LINK_CLASS}>
            {link.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
