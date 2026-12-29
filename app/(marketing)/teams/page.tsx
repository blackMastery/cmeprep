import type { Metadata } from "next";
import Link from "next/link";
import { Check, Radar } from "lucide-react";
import { OG_IMAGE, SITE_NAME, TWITTER_IMAGE } from "@/lib/site";
import { getContact, getSiteContent } from "@/lib/site-content";
import type { ContentIcon } from "@/lib/site-content-core";
import { FeatureIcon } from "@/components/marketing/content-icons";
import { Button } from "@/components/ui/button";

const TEAMS_TITLE = "Teams & Enterprises";

export async function generateMetadata(): Promise<Metadata> {
  const { description } = await getSiteContent("teams");
  const social = { title: `${TEAMS_TITLE} · ${SITE_NAME}`, description };
  return {
    title: TEAMS_TITLE,
    description,
    alternates: { canonical: "/teams" },
    // `images` is repeated here deliberately — declaring openGraph/twitter at
    // page level replaces the root's instead of merging, so omitting it would
    // strip og:image from this page. See lib/site.ts.
    openGraph: { ...social, url: "/teams", images: [OG_IMAGE] },
    twitter: { ...social, images: [TWITTER_IMAGE] },
  };
}

type Feature = { icon: ContentIcon; title: string; body: string };

function FeatureGrid({
  id,
  title,
  intro,
  items,
  cols = 3,
  muted = false,
}: {
  id?: string;
  title: string;
  intro: string;
  items: Feature[];
  cols?: 2 | 3;
  muted?: boolean;
}) {
  return (
    <section
      id={id}
      className={muted ? "border-t border-border bg-secondary/30" : undefined}
    >
      <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:py-20">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            {title}
          </h2>
          <p className="mt-3 text-lg text-muted-foreground">{intro}</p>
        </div>

        <ul
          className={
            cols === 3
              ? "mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3"
              : "mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2"
          }
        >
          {items.map((feature, i) => (
            <li key={i} className="flex gap-4">
              <FeatureIcon name={feature.icon} />
              <div>
                <h3 className="font-display font-semibold">{feature.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {feature.body}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** The copy is edited in /admin/settings (lib/site-content-core.ts). */
export default async function TeamsPage() {
  const [copy, contact] = await Promise.all([
    getSiteContent("teams"),
    getContact(),
  ]);
  const contactHref =
    `mailto:${contact.email}?subject=` +
    encodeURIComponent("Teams & Enterprises inquiry");

  return (
    <>
      {/* ── Hero ─────────────────────────────────────────── */}
      <section className="bg-brand-surface">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:py-24">
          <div className="max-w-2xl text-white">
            <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-medium tracking-wide uppercase">
              {copy.badge}
            </span>

            <h1 className="mt-6 font-display text-4xl leading-[1.12] font-semibold tracking-tight whitespace-pre-line sm:text-5xl">
              {copy.headline}{" "}
              <span className="text-gold">{copy.headlineAccent}</span>
            </h1>

            <p className="mt-6 max-w-lg text-lg leading-relaxed text-white/90">
              {copy.intro}
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button size="xl" className="bg-gold text-ink hover:bg-gold-deep focus-visible:border-white/60 focus-visible:ring-white/50" asChild>
                <a href={contactHref}>Contact sales</a>
              </Button>
              <Button
                size="xl"
                className="border border-white/70 bg-transparent text-white hover:bg-white/15"
                asChild
              >
                <a href="#pricing">See plans &amp; pricing</a>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <FeatureGrid
        muted
        id="ai"
        title={copy.aiHeading}
        intro={copy.aiIntro}
        items={copy.aiFeatures}
        cols={2}
      />

      <FeatureGrid
        id="customization"
        title={copy.customHeading}
        intro={copy.customIntro}
        items={copy.customFeatures}
      />

      <FeatureGrid
        muted
        title={copy.orgHeading}
        intro={copy.orgIntro}
        items={copy.orgFeatures}
      />

      <FeatureGrid
        title={copy.contentHeading}
        intro={copy.contentIntro}
        items={copy.contentFeatures}
        cols={2}
      />

      {/* ── Risk flagging ────────────────────────────────── */}
      <section className="border-t border-border bg-secondary/30">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 py-16 sm:py-20 lg:grid-cols-2 lg:gap-16">
          <div>
            <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              {copy.readinessHeading}
            </h2>
            <p className="mt-3 text-lg text-muted-foreground">
              {copy.readinessIntro}
            </p>

            <ul className="mt-8 space-y-3">
              {copy.readinessPoints.map((signal, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <Check
                    className="mt-1 size-4 shrink-0 text-teal"
                    strokeWidth={3}
                    aria-hidden="true"
                  />
                  <span>{signal}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex justify-center">
            <span className="flex size-40 items-center justify-center rounded-3xl bg-secondary text-primary">
              <Radar className="size-20" aria-hidden="true" strokeWidth={1.5} />
            </span>
          </div>
        </div>
      </section>

      <FeatureGrid
        title={copy.supportHeading}
        intro={copy.supportIntro}
        items={copy.supportFeatures}
        cols={2}
      />

      {/* ── Pricing ──────────────────────────────────────── */}
      <section id="pricing" className="border-t border-border bg-secondary/30">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:py-20">
          <div className="text-center">
            <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              {copy.pricingHeading}
            </h2>
            <p className="mt-3 text-muted-foreground">
              {copy.pricingIntro}
            </p>
          </div>

          <div className="mx-auto mt-12 grid max-w-md gap-6">
            <div className="flex flex-col rounded-2xl bg-primary p-7 text-primary-foreground shadow-lg">
              <span className="mb-4 self-start rounded-full bg-white/15 px-3 py-1 text-xs font-medium">
                {copy.planLabel}
              </span>

              <h3 className="font-display text-xl font-medium">
                {copy.planName}
              </h3>

              <p className="mt-3 font-display text-4xl font-semibold">
                {copy.planPrice}
              </p>
              <p className="mt-1 text-sm text-primary-foreground/75">
                {copy.planNote}
              </p>

              <p className="mt-4 text-sm leading-relaxed text-primary-foreground/85">
                {copy.planText}
              </p>

              <ul className="mt-6 flex-1 space-y-3 text-sm">
                {copy.planFeatures.map((feature, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <Check
                      className="mt-0.5 size-4 shrink-0"
                      strokeWidth={3}
                      aria-hidden="true"
                    />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <Button size="lg" variant="secondary" className="mt-8 w-full" asChild>
                {/* Signed-out visitors bounce through /login and land back
                    in the app; org creation itself is free. */}
                <Link href="/org/new">Create your organisation</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* ── Contact sales ────────────────────────────────── */}
      <section className="bg-brand-surface">
        <div className="mx-auto flex w-full max-w-4xl flex-col items-center gap-6 px-4 py-16 text-center text-white sm:py-20">
          <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            {copy.closingHeading}
          </h2>
          <p className="text-lg text-white/90">
            {copy.closingText}
          </p>
          <Button size="xl" className="bg-gold text-ink hover:bg-gold-deep focus-visible:border-white/60 focus-visible:ring-white/50" asChild>
            <a href={contactHref}>Contact sales</a>
          </Button>
          <p className="text-sm text-white/80">Or email {contact.email}</p>
        </div>
      </section>
    </>
  );
}
