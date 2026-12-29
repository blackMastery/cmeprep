import type { Metadata } from "next";
import Link from "next/link";
import { Mail, MessageCircle } from "lucide-react";
import { OG_IMAGE, SITE_NAME, TWITTER_IMAGE } from "@/lib/site";
import { getContact, getSiteContent } from "@/lib/site-content";
import { whatsappHref } from "@/lib/site-content-core";
import { getCurrentUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { EcgDivider } from "@/components/brand/ecg-line";
import { ContactForm } from "@/components/marketing/contact-form";
import { RichText } from "@/components/marketing/rich-text";
import { SocialLinks } from "@/components/marketing/social-links";

const ABOUT_TITLE = "About";

export async function generateMetadata(): Promise<Metadata> {
  const { description } = await getSiteContent("about");
  const social = { title: `${ABOUT_TITLE} · ${SITE_NAME}`, description };
  return {
    title: ABOUT_TITLE,
    description,
    alternates: { canonical: "/about" },
    // `images` is repeated here deliberately — declaring openGraph/twitter at
    // page level replaces the root's instead of merging, so omitting it would
    // strip og:image from this page. See lib/site.ts.
    openGraph: { ...social, url: "/about", images: [OG_IMAGE] },
    twitter: { ...social, images: [TWITTER_IMAGE] },
  };
}

/** The copy is edited in /admin/settings (lib/site-content-core.ts). */
export default async function AboutPage() {
  const [copy, contact, user] = await Promise.all([
    getSiteContent("about"),
    getContact(),
    // Only to pre-fill the reply-to address — a signed-in visitor should not
    // have to retype what we already know.
    getCurrentUser(),
  ]);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-12 sm:py-16">
      <section>
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          {copy.heading}
        </h1>
        <RichText variant="page">{copy.intro}</RichText>
        <p className="mt-8 font-display text-xl font-semibold tracking-tight sm:text-2xl">
          {copy.tagline}
        </p>
      </section>

      <RichText variant="page">{copy.body}</RichText>

      <p className="mt-10 text-lg italic text-muted-foreground">
        {copy.closing}
      </p>

      <EcgDivider className="my-12" />

      <section id="contact" className="scroll-mt-20">
        <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          {copy.contactHeading}
        </h2>
        <p className="mt-3 text-lg leading-relaxed text-muted-foreground">
          {copy.contactIntro}
        </p>

        <div className="mt-8 rounded-2xl border border-border p-6 sm:p-7">
          <ContactForm defaultEmail={user?.email} />
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="space-y-1.5">
            <p className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
              <Mail className="size-4 shrink-0" aria-hidden="true" />
              Prefer email?
              <a
                href={`mailto:${contact.email}`}
                className="font-medium text-primary underline underline-offset-2"
              >
                {contact.email}
              </a>
            </p>
            <p className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
              <MessageCircle className="size-4 shrink-0" aria-hidden="true" />
              WhatsApp
              <a
                href={whatsappHref(contact)}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-primary underline underline-offset-2"
              >
                {contact.whatsapp}
              </a>
            </p>
          </div>
          <SocialLinks
            linkClassName="text-muted-foreground hover:text-foreground"
          />
        </div>
      </section>

      <EcgDivider className="my-12" />

      <section className="rounded-2xl bg-secondary/40 p-7">
        <h2 className="font-display text-2xl font-semibold tracking-tight">
          {copy.ctaHeading}
        </h2>
        <p className="mt-2 text-muted-foreground">
          {copy.ctaText}
        </p>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Button size="lg" asChild>
            <Link href="/register">Start free</Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link href="/#pricing">See pricing</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
