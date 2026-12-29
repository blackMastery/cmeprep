import type { Metadata } from "next";
import Link from "next/link";
import { EcgDivider } from "@/components/brand/ecg-line";
import { RichText } from "@/components/marketing/rich-text";
import { OG_IMAGE, SITE_NAME, TWITTER_IMAGE } from "@/lib/site";
import { getPolicy } from "@/lib/site-content";
import type { PolicyKey } from "@/lib/site-content-core";

/** The policy pages, in the order they are linked. */
export const POLICY_LINKS = [
  { href: "/terms", label: "Terms of use" },
  { href: "/refunds", label: "Refund policy" },
  { href: "/disclaimer", label: "Exam disclaimer" },
  { href: "/privacy", label: "Privacy policy" },
] as const;

export async function policyMetadata(policy: PolicyKey): Promise<Metadata> {
  const { title, description } = await getPolicy(policy);
  const social = { title: `${title} · ${SITE_NAME}`, description };
  return {
    title,
    description,
    alternates: { canonical: `/${policy}` },
    // Images are repeated because a page-level openGraph/twitter replaces the
    // root's instead of merging. See lib/site.ts.
    openGraph: { ...social, url: `/${policy}`, images: [OG_IMAGE] },
    twitter: { ...social, images: [TWITTER_IMAGE] },
  };
}

/** The text is edited in /admin/settings (lib/site-content-core.ts). */
export async function PolicyPage({ policy }: { policy: PolicyKey }) {
  const { title, body, lastUpdated } = await getPolicy(policy);
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:py-16">
      <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
        {title}
      </h1>
      <p className="mt-3 text-sm text-muted-foreground">
        Last updated {lastUpdated}
      </p>

      <EcgDivider className="my-10" />

      <RichText variant="policy">{body}</RichText>

      <EcgDivider className="my-10" />

      <nav
        aria-label="Our other policies"
        className="flex flex-wrap gap-x-6 gap-y-2 text-sm"
      >
        {POLICY_LINKS.filter((link) => link.href !== `/${policy}`).map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="text-primary underline underline-offset-2"
          >
            {link.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
