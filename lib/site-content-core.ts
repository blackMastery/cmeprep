/**
 * What an admin can edit in /admin/settings: which fields each page has, what
 * counts as valid, and how the {{placeholders}} are filled in.
 *
 * Pure and client-safe. The registry below drives the editor, the check on
 * save and the types the pages read, so adding a field here plus its default
 * in lib/site-content-defaults.ts is the whole job. Loading and saving are in
 * lib/site-content.ts.
 */

import { SITE_TIME_ZONE } from "@/lib/orgs-core";
import type { SocialPlatform } from "@/lib/site";
import { storableText } from "@/lib/storable-text";
import { TUTOR_DAILY_CAP, TUTOR_TRIAL_ALLOWANCE } from "@/lib/tutor-core";

// ── Fields ──────────────────────────────────────────────────

/** Drawn by components/marketing/content-icons.tsx. */
export const CONTENT_ICONS = {
  book: "Book",
  bookmark: "Bookmark",
  chart: "Chart",
  clipboard: "Document with clock",
  dashboard: "Dashboard",
  folder: "Locked folder",
  headset: "Headset",
  key: "Key",
  lightbulb: "Light bulb",
  list: "Checklist",
  palette: "Palette",
  percent: "Percent",
  receipt: "Receipt",
  refresh: "Refresh",
  shield: "Shield",
  sliders: "Sliders",
  sparkles: "Sparkles",
  stethoscope: "Stethoscope",
  target: "Target",
  timer: "Timer",
  userSettings: "User settings",
  users: "Users",
} as const;

export type ContentIcon = keyof typeof CONTENT_ICONS;

type Base = { label: string; hint?: string };

/** One string. `markdown` is a long text with headings, lists and tables. */
export type StringField = Base & {
  kind:
    | "text"
    | "textarea"
    | "markdown"
    | "icon"
    | "email"
    | "phone"
    | "instagram"
    | "facebook";
  max: number;
  optional?: boolean;
};

/** Several strings, one per line on the page. */
export type ListField = Base & {
  kind: "list";
  itemLabel: string;
  max: number;
  minItems: number;
  maxItems: number;
};

/** Several cards with the same fields. */
export type ItemsField = Base & {
  kind: "items";
  itemLabel: string;
  fields: Readonly<Record<string, StringField>>;
  minItems: number;
  maxItems: number;
};

export type ContentField = StringField | ListField | ItemsField;

export type ContentGroup = {
  title: string;
  hint?: string;
  fields: Readonly<Record<string, ContentField>>;
};

export type ContentPage = {
  title: string;
  /** Shown on the settings index. */
  summary: string;
  section: "General" | "Guides" | "Pages" | "Policies";
  /** Where the result can be seen. */
  path: string;
  groups: readonly ContentGroup[];
};

const FEATURE_FIELDS = {
  icon: { kind: "icon", label: "Icon", max: 30 },
  title: { kind: "text", label: "Title", max: 80 },
  body: { kind: "textarea", label: "Text", max: 400 },
} as const satisfies Record<string, StringField>;

const features = <const L extends string>(label: L) =>
  ({
    kind: "items",
    label,
    itemLabel: "Feature",
    fields: FEATURE_FIELDS,
    minItems: 1,
    maxItems: 12,
  }) as const satisfies ItemsField;

const HEADING = { kind: "text", label: "Heading", max: 120 } as const;
const INTRO = { kind: "textarea", label: "Text", max: 600 } as const;

const SEARCH_DESCRIPTION = {
  kind: "textarea",
  label: "Search description",
  hint: "Shown under the page title in Google. Aim for about 155 characters.",
  max: 300,
} as const satisfies StringField;

const HEADLINE = {
  kind: "textarea",
  label: "Headline",
  hint: "Each line here is a line on the page.",
  max: 120,
} as const satisfies StringField;

const HEADLINE_ACCENT = {
  kind: "text",
  label: "Last words of the headline, in gold",
  max: 40,
} as const satisfies StringField;

const POLICY_GROUPS = [
  {
    title: "Policy",
    fields: {
      title: { kind: "text", label: "Title", max: 80 },
      body: { kind: "markdown", label: "Text", max: 60_000 },
      description: SEARCH_DESCRIPTION,
    },
  },
] as const satisfies readonly ContentGroup[];

// ── Pages ───────────────────────────────────────────────────

export const CONTENT_PAGES = {
  contact: {
    title: "Contact details",
    summary: "Email address, WhatsApp number and social media links.",
    section: "General",
    path: "/about#contact",
    groups: [
      {
        title: "Contact",
        hint: "Used on every page, in the policies and in the emails the site sends.",
        fields: {
          email: {
            kind: "email",
            label: "Email address",
            hint: "Replies to the emails the site sends also go here, so check that the inbox works first.",
            max: 200,
          },
          whatsapp: {
            kind: "phone",
            label: "WhatsApp number",
            hint: "Start with + and the country code. Visitors see it exactly as you type it.",
            max: 30,
          },
        },
      },
      {
        title: "Social media",
        hint: "Leave a box empty to hide that icon.",
        fields: {
          instagram: {
            kind: "instagram",
            label: "Instagram link",
            max: 200,
            optional: true,
          },
          facebook: {
            kind: "facebook",
            label: "Facebook link",
            max: 200,
            optional: true,
          },
        },
      },
    ],
  },
  footer: {
    title: "Footer and short disclaimer",
    summary: "The text at the bottom of every public page.",
    section: "General",
    path: "/",
    groups: [
      {
        title: "Footer",
        fields: {
          blurb: { kind: "textarea", label: "Text under the logo", max: 300 },
          disclaimer: {
            kind: "textarea",
            label: "Short exam disclaimer",
            hint: "Also shown at checkout. The full version is the Exam disclaimer page.",
            max: 800,
          },
        },
      },
    ],
  },
  home: {
    title: "Home page",
    summary: "Headline, figures, features, AI tutor and examinations.",
    section: "Pages",
    path: "/",
    groups: [
      {
        title: "Top of the page",
        fields: {
          badge: { kind: "text", label: "Small label above the headline", max: 80 },
          headline: HEADLINE,
          headlineAccent: HEADLINE_ACCENT,
          intro: INTRO,
        },
      },
      {
        title: "Figures",
        hint: "The third figure is your lowest plan price and updates by itself.",
        fields: {
          stats: {
            kind: "items",
            label: "Figures",
            itemLabel: "Figure",
            fields: {
              value: { kind: "text", label: "Figure", max: 20 },
              label: { kind: "text", label: "Label", max: 60 },
              note: { kind: "text", label: "Note", max: 100 },
            },
            // The row is three columns wide and the third is the price.
            minItems: 2,
            maxItems: 2,
          },
        },
      },
      {
        title: "Features",
        fields: {
          featuresHeading: HEADING,
          featuresIntro: INTRO,
          features: features("Features"),
        },
      },
      {
        title: "AI tutor",
        fields: {
          tutorHeading: HEADING,
          tutorIntro: INTRO,
          tutorPoints: {
            kind: "list",
            label: "Points",
            itemLabel: "Point",
            max: 250,
            minItems: 1,
            maxItems: 10,
          },
        },
      },
      {
        title: "Examinations",
        hint: "This is only the list visitors read. Exams are set up and put on sale under Exams.",
        fields: {
          examsHeading: HEADING,
          examsIntro: INTRO,
          exams: {
            kind: "items",
            label: "Examinations",
            itemLabel: "Examination",
            fields: {
              name: { kind: "text", label: "Name", max: 100 },
              code: { kind: "text", label: "Short name", max: 40 },
            },
            minItems: 1,
            maxItems: 20,
          },
        },
      },
      {
        title: "Pricing",
        hint: "Prices and plan details come from Plans.",
        fields: {
          pricingIntro: INTRO,
          teamsHeading: { kind: "text", label: "Teams banner heading", max: 80 },
          teamsText: { kind: "textarea", label: "Teams banner text", max: 300 },
        },
      },
      {
        title: "Bottom of the page",
        fields: { closingHeading: HEADING, closingText: INTRO },
      },
      { title: "Search engines", fields: { description: SEARCH_DESCRIPTION } },
    ],
  },
  about: {
    title: "About page",
    summary: "Who you are, how you work and the contact section.",
    section: "Pages",
    path: "/about",
    groups: [
      {
        title: "Top of the page",
        fields: {
          heading: HEADING,
          intro: { kind: "markdown", label: "Introduction", max: 3000 },
          tagline: { kind: "text", label: "Tagline", max: 120 },
        },
      },
      {
        title: "Main text",
        fields: {
          body: { kind: "markdown", label: "Text", max: 30_000 },
          closing: { kind: "text", label: "Closing line", max: 120 },
        },
      },
      {
        title: "Contact section",
        fields: { contactHeading: HEADING, contactIntro: INTRO },
      },
      {
        title: "Bottom of the page",
        fields: { ctaHeading: HEADING, ctaText: INTRO },
      },
      { title: "Search engines", fields: { description: SEARCH_DESCRIPTION } },
    ],
  },
  teams: {
    title: "Teams & Enterprises page",
    summary: "What organisations get, and the Team plan card.",
    section: "Pages",
    path: "/teams",
    groups: [
      {
        title: "Top of the page",
        fields: {
          badge: { kind: "text", label: "Small label above the headline", max: 80 },
          headline: HEADLINE,
          headlineAccent: HEADLINE_ACCENT,
          intro: INTRO,
        },
      },
      {
        title: "AI study tools",
        fields: {
          aiHeading: HEADING,
          aiIntro: INTRO,
          aiFeatures: features("Features"),
        },
      },
      {
        title: "Customization",
        fields: {
          customHeading: HEADING,
          customIntro: INTRO,
          customFeatures: features("Features"),
        },
      },
      {
        title: "Organisation and access",
        fields: {
          orgHeading: HEADING,
          orgIntro: INTRO,
          orgFeatures: features("Features"),
        },
      },
      {
        title: "Content control",
        fields: {
          contentHeading: HEADING,
          contentIntro: INTRO,
          contentFeatures: features("Features"),
        },
      },
      {
        title: "Exam readiness",
        fields: {
          readinessHeading: HEADING,
          readinessIntro: INTRO,
          readinessPoints: {
            kind: "list",
            label: "Points",
            itemLabel: "Point",
            max: 250,
            minItems: 1,
            maxItems: 10,
          },
        },
      },
      {
        title: "Support and terms",
        fields: {
          supportHeading: HEADING,
          supportIntro: INTRO,
          supportFeatures: features("Features"),
        },
      },
      {
        title: "Pricing",
        hint: "This is only the text visitors read. To change what organisations are charged, edit the plan under Plans, then update the price here to match.",
        fields: {
          pricingHeading: HEADING,
          pricingIntro: INTRO,
          planLabel: { kind: "text", label: "Label on the plan card", max: 60 },
          planName: { kind: "text", label: "Plan name", max: 40 },
          planPrice: { kind: "text", label: "Price", max: 60 },
          planNote: { kind: "text", label: "Line under the price", max: 120 },
          planText: { kind: "textarea", label: "Plan text", max: 300 },
          planFeatures: {
            kind: "list",
            label: "What the plan includes",
            itemLabel: "Item",
            max: 200,
            minItems: 1,
            maxItems: 15,
          },
        },
      },
      {
        title: "Bottom of the page",
        fields: { closingHeading: HEADING, closingText: INTRO },
      },
      { title: "Search engines", fields: { description: SEARCH_DESCRIPTION } },
    ],
  },
  guideNotice: {
    title: "Exam guide notice",
    summary: "The note under every exam guide.",
    section: "Pages",
    path: "/resources",
    groups: [
      {
        title: "Notice",
        hint: "Only people who can read a guide see this.",
        fields: {
          title: { kind: "text", label: "Heading", max: 80 },
          body: { kind: "markdown", label: "Text", max: 3000 },
        },
      },
    ],
  },
  freeGuideNotice: {
    title: "Free guide notice",
    summary: "The note under every free guide.",
    section: "Guides",
    path: "/guides",
    groups: [
      {
        title: "Notice",
        hint: "Everyone who reads a free guide sees this.",
        fields: {
          title: { kind: "text", label: "Heading", max: 80 },
          body: { kind: "markdown", label: "Text", max: 3000 },
        },
      },
    ],
  },
  terms: {
    title: "Terms of use",
    summary: "The agreement people accept when they sign up.",
    section: "Policies",
    path: "/terms",
    groups: POLICY_GROUPS,
  },
  refunds: {
    title: "Refund policy",
    summary: "When someone can get their money back.",
    section: "Policies",
    path: "/refunds",
    groups: POLICY_GROUPS,
  },
  disclaimer: {
    title: "Exam disclaimer",
    summary: "Independence from exam bodies and what predictions mean.",
    section: "Policies",
    path: "/disclaimer",
    groups: POLICY_GROUPS,
  },
  privacy: {
    title: "Privacy policy",
    summary: "What you collect, why, and who handles it.",
    section: "Policies",
    path: "/privacy",
    groups: POLICY_GROUPS,
  },
} as const satisfies Record<string, ContentPage>;

export type ContentKey = keyof typeof CONTENT_PAGES;
export const CONTENT_KEYS = Object.keys(CONTENT_PAGES) as ContentKey[];

export type PolicyKey = "terms" | "refunds" | "disclaimer" | "privacy";

/** Own keys only: "constructor" is not a page. */
export function isContentKey(x: unknown): x is ContentKey {
  return typeof x === "string" && Object.hasOwn(CONTENT_PAGES, x);
}

export function contentPage(key: ContentKey): ContentPage {
  return CONTENT_PAGES[key];
}

// ── Types the pages read ────────────────────────────────────

type StringValue<F> = F extends { kind: "icon" } ? ContentIcon : string;
type FieldValue<F> = F extends { kind: "items"; fields: infer S }
  ? { -readonly [K in keyof S]: StringValue<S[K]> }[]
  : F extends { kind: "list" }
    ? string[]
    : StringValue<F>;
type Merge<U> = (U extends unknown ? (u: U) => void : never) extends (
  i: infer I
) => void
  ? I
  : never;
type PageFields<K extends ContentKey> = Merge<
  (typeof CONTENT_PAGES)[K]["groups"][number]["fields"]
>;

export type SiteContent = {
  [K in ContentKey]: {
    -readonly [F in keyof PageFields<K>]: FieldValue<PageFields<K>[F]>;
  };
};

/** The same content without its page's exact shape, for the editor. */
export type LooseValue = string | string[] | Record<string, string>[];
export type LooseContent = Record<string, LooseValue>;

export function pageFields(key: ContentKey): [string, ContentField][] {
  return contentPage(key).groups.flatMap((g) => Object.entries(g.fields));
}

// ── Placeholders ────────────────────────────────────────────

/**
 * Written {{like_this}} in any text except the contact details themselves.
 * The contact ones keep the policies in step with the contact page; the tutor
 * ones keep the site from promising more questions than the app allows.
 */
export const PLACEHOLDERS = {
  email: "Contact email",
  whatsapp: "WhatsApp number",
  tutor_daily: "AI tutor questions a day for subscribers",
  tutor_trial: "AI tutor questions in the free trial",
} as const;

export type PlaceholderValues = Record<keyof typeof PLACEHOLDERS, string>;

export function placeholderValues(contact: {
  email: string;
  whatsapp: string;
}): PlaceholderValues {
  return {
    email: contact.email,
    whatsapp: contact.whatsapp,
    tutor_daily: String(TUTOR_DAILY_CAP),
    tutor_trial: String(TUTOR_TRIAL_ALLOWANCE),
  };
}

const PLACEHOLDER = /\{\{\s*([^{}]*?)\s*\}\}/g;

export function fillPlaceholders(
  text: string,
  values: PlaceholderValues
): string {
  return text.replace(PLACEHOLDER, (whole, name: string) =>
    Object.hasOwn(values, name)
      ? values[name as keyof PlaceholderValues]
      : whole
  );
}

/** Fill every string in a page's content. */
export function fillContent<T>(value: T, values: PlaceholderValues): T {
  if (typeof value === "string") return fillPlaceholders(value, values) as T;
  if (Array.isArray(value)) return value.map((v) => fillContent(v, values)) as T;
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, fillContent(v, values)])
    ) as T;
  }
  return value;
}

// ── Checking a save ─────────────────────────────────────────

/** Keyed by field, or `field.2` / `field.2.title` inside a list. */
export type ContentErrors = Record<string, string>;

const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]+$/;

function socialLinkIssue(value: string, name: string, hosts: string[]) {
  let url: URL | null = null;
  try {
    url = new URL(value);
  } catch {
    // Reported below.
  }
  const host = url?.hostname.replace(/^(www|m)\./, "");
  return url?.protocol === "https:" && host && hosts.includes(host)
    ? null
    : `Paste the full ${name} link, starting with https://`;
}

function stringIssue(
  field: StringField,
  value: string,
  allowPlaceholders: boolean
): string | null {
  if (value === "") return field.optional ? null : "This can't be empty.";
  if (value.length > field.max) {
    return `This is ${value.length} characters. The limit is ${field.max}.`;
  }
  switch (field.kind) {
    case "icon":
      return Object.hasOwn(CONTENT_ICONS, value) ? null : "Pick an icon.";
    case "email":
      return EMAIL.test(value) ? null : "Enter a valid email address.";
    case "phone": {
      const digits = value.replace(/\D/g, "").length;
      return /^\+[\d\s()-]+$/.test(value) && digits >= 8 && digits <= 15
        ? null
        : "Enter the number with + and the country code, like +592 600 0000.";
    }
    case "instagram":
      return socialLinkIssue(value, "Instagram", ["instagram.com"]);
    case "facebook":
      return socialLinkIssue(value, "Facebook", ["facebook.com", "fb.com"]);
  }
  if (!allowPlaceholders) return null;
  for (const [whole, name] of value.matchAll(PLACEHOLDER)) {
    if (!Object.hasOwn(PLACEHOLDERS, name)) {
      return `${whole} isn't a placeholder this site knows.`;
    }
  }
  return null;
}

function cleanString(field: StringField, raw: unknown): string {
  if (typeof raw !== "string") return "";
  const text = storableText(raw).replace(/\r\n?/g, "\n").trim();
  // A one-line box can still receive a pasted line break.
  return field.kind === "text" ? text.replace(/\s*\n\s*/g, " ") : text;
}

/**
 * Check one page's content as typed. The input is untrusted: anything that
 * isn't a known field is dropped, and a wrong type reads as empty.
 */
export function checkContent<K extends ContentKey>(
  key: K,
  raw: unknown
): { value: SiteContent[K]; errors: ContentErrors } {
  const input =
    raw !== null && typeof raw === "object"
      ? (raw as Record<string, unknown>)
      : {};
  const errors: ContentErrors = {};
  const value: LooseContent = {};
  // The contact details are what the placeholders are filled FROM.
  const allowPlaceholders = key !== "contact";

  const check = (field: StringField, item: unknown, path: string) => {
    const text = cleanString(field, item);
    const issue = stringIssue(field, text, allowPlaceholders);
    if (issue) errors[path] = issue;
    return text;
  };

  for (const [name, field] of pageFields(key)) {
    const given = input[name];
    if (field.kind !== "list" && field.kind !== "items") {
      value[name] = check(field, given, name);
      continue;
    }
    const all = Array.isArray(given) ? given : [];
    if (all.length < field.minItems || all.length > field.maxItems) {
      errors[name] =
        field.minItems === field.maxItems
          ? `There must be exactly ${field.minItems}.`
          : `There must be between ${field.minItems} and ${field.maxItems}.`;
    }
    const items = all.slice(0, field.maxItems);
    if (field.kind === "list") {
      value[name] = items.map((item, i) =>
        check({ kind: "text", label: "", max: field.max }, item, `${name}.${i}`)
      );
    } else {
      value[name] = items.map((item, i) => {
        const entry =
          item !== null && typeof item === "object"
            ? (item as Record<string, unknown>)
            : {};
        return Object.fromEntries(
          Object.entries(field.fields).map(([sub, f]) => [
            sub,
            check(f, entry[sub], `${name}.${i}.${sub}`),
          ])
        );
      });
    }
  }
  return { value: value as SiteContent[K], errors };
}

/**
 * A stored version, read back. A field that no longer passes (added or
 * tightened after it was saved) falls back to the built-in copy on its own,
 * so a code change can't blank a page or lose the rest of an edit.
 */
export function readContent<K extends ContentKey>(
  key: K,
  stored: unknown,
  defaults: SiteContent[K]
): SiteContent[K] {
  const { value, errors } = checkContent(key, stored);
  const broken = new Set(Object.keys(errors).map((path) => path.split(".")[0]));
  if (broken.size === 0) return value;
  return Object.fromEntries(
    Object.entries(value).map(([name, v]) => [
      name,
      broken.has(name) ? (defaults as LooseContent)[name] : v,
    ])
  ) as SiteContent[K];
}

/** Names of the fields that differ. */
export function changedFields(a: LooseContent, b: LooseContent): string[] {
  // Rebuilt in a fixed key order: jsonb does not keep the one it was given.
  const plain = (v: LooseValue | undefined) =>
    JSON.stringify(v, (_, x) =>
      x !== null && typeof x === "object" && !Array.isArray(x)
        ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => (p < q ? -1 : 1)))
        : x
    );
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(
    (name) => plain(a[name]) !== plain(b[name])
  );
}

// ── Contact details ─────────────────────────────────────────

export type Contact = SiteContent["contact"];

/** wa.me takes digits only: a leading + or a space gives an error page. */
export function whatsappHref(contact: Contact): string {
  return `https://wa.me/${contact.whatsapp.replace(/\D/g, "")}`;
}

/** The icon row. A profile with no link is left out. */
export function socialLinks(
  contact: Contact
): { platform: SocialPlatform; label: string; href: string }[] {
  const links = [
    { platform: "instagram", label: "Instagram", href: contact.instagram },
    { platform: "facebook", label: "Facebook", href: contact.facebook },
    { platform: "whatsapp", label: "WhatsApp", href: whatsappHref(contact) },
  ] as const;
  return links.filter((link) => link.href !== "");
}

// ── Policies ────────────────────────────────────────────────

/** Date of the built-in policies. A saved one uses the day it was saved. */
export const POLICY_DEFAULT_DATE = "2026-12-28T12:00:00Z";

export function policyDate(savedAt: string | null): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: SITE_TIME_ZONE,
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(savedAt ?? POLICY_DEFAULT_DATE));
}

/**
 * Stored with each sign-up as the terms that person agreed to. The number is
 * the site_content_versions number, because the terms can be saved twice in one day.
 */
export function termsVersion(version: number, savedAt: string | null): string {
  const date = policyDate(savedAt);
  return version === 0 ? date : `${date} (version ${version})`;
}
