import type { Metadata } from "next";
import Link from "next/link";
import { Mail, MessageCircle } from "lucide-react";
import {
  OG_IMAGE,
  SITE_NAME,
  SUPPORT_EMAIL,
  TWITTER_IMAGE,
  WHATSAPP_DISPLAY,
  WHATSAPP_HREF,
} from "@/lib/site";
import { getCurrentUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { EcgDivider } from "@/components/brand/ecg-line";
import { ContactForm } from "@/components/marketing/contact-form";
import { SocialLinks } from "@/components/marketing/social-links";

const ABOUT_TITLE = "About";
const ABOUT_DESCRIPTION =
  "CMEQbank gives medical graduates smart, affordable exam preparation: original, exam-style questions on predicted high-yield topics, reviewed by Residents.";

export const metadata: Metadata = {
  title: ABOUT_TITLE,
  description: ABOUT_DESCRIPTION,
  alternates: { canonical: "/about" },
  // `images` is repeated here deliberately — declaring openGraph/twitter at
  // page level replaces the root's instead of merging, so omitting it would
  // strip og:image from this page. See lib/site.ts.
  openGraph: {
    url: "/about",
    title: `${ABOUT_TITLE} · ${SITE_NAME}`,
    description: ABOUT_DESCRIPTION,
    images: [OG_IMAGE],
  },
  twitter: {
    title: `${ABOUT_TITLE} · ${SITE_NAME}`,
    description: ABOUT_DESCRIPTION,
    images: [TWITTER_IMAGE],
  },
};

type AboutItem = {
  /** Bold lead-in; the text continues the same sentence or follows it. */
  lead: string;
  text: string;
};

type AboutSection = {
  heading: string;
  /** One paragraph per entry, rendered in order. */
  body?: readonly string[];
  lists?: readonly {
    intro?: string;
    /** Numbered when the order matters. */
    ordered?: boolean;
    items: readonly AboutItem[];
  }[];
};

const STUDY_HREF = "https://pubmed.ncbi.nlm.nih.gov/39923067/";

/**
 * Page copy lives here rather than inline so adding a section is a data edit.
 *
 * Only sections with real copy belong in this array — an unfinished one must
 * never render placeholder text on a live marketing page.
 */
const SECTIONS: readonly AboutSection[] = [
  {
    heading: "Our Mission",
    body: [
      "We want every medical graduate, from the Caribbean to Latin America, Africa and Asia, to study smarter and not just longer. We focus their revision on the topics that matter most.",
    ],
  },
  {
    heading: "What We Do",
    lists: [
      {
        intro:
          "Our prediction model is built only from legitimate, public sources:",
        ordered: true,
        items: [
          {
            lead: "Collect.",
            text: "We gather officially released past papers where an exam body publishes them, plus each exam's official content outline and sample questions.",
          },
          {
            lead: "Organise.",
            text: "We file every source by exam and by year.",
          },
          {
            lead: "Digitise and clean.",
            text: "We convert the sources into clean text and break them down by topic.",
          },
          {
            lead: "Tag.",
            text: "We label each item by topic and system, and match it to the official outline.",
          },
          {
            lead: "Analyse.",
            text: "AI finds the patterns: which topics come up most often, which are most likely to appear next, with a confidence level for each, and the question styles each topic tends to use.",
          },
          {
            lead: "Write.",
            text: "Our team writes original, exam-style questions on those predicted high-yield topics with the help of our AI agents.",
          },
        ],
      },
      {
        intro: "You practise with the results:",
        items: [
          {
            lead: "Question banks",
            text: "of original, exam-style questions, weighted toward predicted high-yield topics",
          },
          { lead: "An OSCE station bank", text: "for clinical exams" },
          { lead: "Timed mock exams", text: "with instant scoring" },
          {
            lead: "Real-time analytics and study plans",
            text: "that focus on your weak areas",
          },
        ],
      },
    ],
  },
  {
    heading: "Our Integrity Promise",
    lists: [
      {
        items: [
          {
            lead: "No recalled questions.",
            text: "We never use, buy or ask for questions remembered from a live exam. Doing so breaks exam rules and could put your own results at risk.",
          },
          {
            lead: "Original content only.",
            text: "Every question on CMEQbank is written by us.",
          },
          {
            lead: "Honest predictions.",
            text: "Our predictions are study guidance, not a guarantee of what will appear on your exam.",
          },
          {
            lead: "Independent.",
            text: "CMEQbank is not affiliated with or endorsed by any exam body.",
          },
        ],
      },
    ],
  },
  {
    heading: "What Sets Us Apart",
    lists: [
      {
        items: [
          {
            lead: "AI-powered focus.",
            text: "We measure what's high-yield instead of guessing.",
          },
          {
            lead: "Made for our region.",
            text: "We serve students from the Caribbean, Latin America and developing countries, whom the big international question banks often overlook.",
          },
          {
            lead: "Priced for real students.",
            text: "Full access starts at US$54 a month, and three months costs US$72.",
          },
          {
            lead: "Readiness score:",
            text: "we ask every student for their exam result, with consent. About all results so far give a margin of roughly ±5 points on a pass rate compared to the results in the question bank.",
          },
        ],
      },
    ],
  },
];

export default async function AboutPage() {
  // Only to pre-fill the reply-to address — a signed-in visitor should not
  // have to retype what we already know.
  const user = await getCurrentUser();

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-12 sm:py-16">
      <section>
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          About Us
        </h1>
        <p className="mt-6 text-lg leading-relaxed text-muted-foreground">
          CMEQbank was founded in 2017 to give medical graduates smart,
          affordable exam preparation built for the regions the big providers
          overlook. Today we are Complete Medical Exams (CME) Prep Inc. We use
          AI to predict what your exam is most likely to test and have Residents
          review each question, then help you practice it until you&apos;re
          ready.{" "}
          <a
            href={STUDY_HREF}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-primary underline underline-offset-2"
          >
            Published studies
          </a>{" "}
          have shown that AI coupled with medical expert review gives the best
          outcomes for questions, and this is the approach we use.
        </p>
        <p className="mt-8 font-display text-xl font-semibold tracking-tight sm:text-2xl">
          Predict it. Practise it. Pass it.
        </p>
      </section>

      {SECTIONS.map((section) => (
        <section key={section.heading}>
          <EcgDivider className="my-12" />

          <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            {section.heading}
          </h2>

          {section.body?.map((paragraph) => (
            <p
              key={paragraph.slice(0, 32)}
              className="mt-6 text-lg leading-relaxed text-muted-foreground"
            >
              {paragraph}
            </p>
          ))}

          {section.lists?.map((list) => {
            const List = list.ordered ? "ol" : "ul";
            return (
              <div
                key={list.items[0].lead}
                className="mt-6 text-lg leading-relaxed text-muted-foreground"
              >
                {list.intro && <p className="mb-4">{list.intro}</p>}
                <List
                  className={`space-y-3 pl-6 marker:text-primary ${
                    list.ordered ? "list-decimal" : "list-disc"
                  }`}
                >
                  {list.items.map((item) => (
                    <li key={item.lead} className="pl-1">
                      <strong className="font-semibold text-foreground">
                        {item.lead}
                      </strong>{" "}
                      {item.text}
                    </li>
                  ))}
                </List>
              </div>
            );
          })}
        </section>
      ))}

      <p className="mt-10 text-lg italic text-muted-foreground">
        Smarter prep. Better outcomes.
      </p>

      <EcgDivider className="my-12" />

      <section id="contact" className="scroll-mt-20">
        <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          Contact us
        </h2>
        <p className="mt-3 text-lg leading-relaxed text-muted-foreground">
          Questions about a plan, a question in the bank, or access for your
          institution? Send us a message and we&apos;ll come back to you.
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
                href={`mailto:${SUPPORT_EMAIL}`}
                className="font-medium text-primary underline underline-offset-2"
              >
                {SUPPORT_EMAIL}
              </a>
            </p>
            <p className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
              <MessageCircle className="size-4 shrink-0" aria-hidden="true" />
              WhatsApp
              <a
                href={WHATSAPP_HREF}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-primary underline underline-offset-2"
              >
                {WHATSAPP_DISPLAY}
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
          Start practising
        </h2>
        <p className="mt-2 text-muted-foreground">
          Try it free, then pick the plan that matches the examination you are
          preparing for.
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
