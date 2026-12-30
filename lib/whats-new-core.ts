/**
 * What the "What's new" card and the menu's "New" badges announce. To announce
 * something, add an entry; to stop, delete it. Never reuse a key: anyone who
 * saw the old feature would not be told about the new one.
 */
export type Feature = {
  key: string;
  title: string;
  description: string;
  /** Opening this page, or one under it, counts as seeing the feature. */
  href: string;
  /** Accounts made after this never see it: to them the whole app is new. */
  releasedAt: string;
};

const RELEASED = "2026-12-31T00:00:00Z";

export const FEATURES = [
  {
    key: "case-studies",
    title: "Case studies",
    description: "Six linked questions about one patient. Try a short one.",
    href: "/how-to/case-studies",
    releasedAt: RELEASED,
  },
  {
    key: "question-types",
    title: "New question types",
    description: "Interactive questions and dosage calculations. Practise each type.",
    href: "/how-to/question-types",
    releasedAt: RELEASED,
  },
  {
    key: "exam-guides",
    title: "Exam guides",
    description: "How to apply, what is tested and how to prepare. Included with paid access.",
    href: "/resources",
    releasedAt: RELEASED,
  },
  {
    key: "free-guides",
    title: "Free guides",
    description: "Help with choosing, applying for and preparing for an exam.",
    href: "/guides",
    releasedAt: RELEASED,
  },
  {
    key: "how-to",
    title: "How-to guides",
    description: "Step-by-step help with using cmeqbank.com.",
    href: "/how-to",
    releasedAt: RELEASED,
  },
] as const satisfies readonly Feature[];

export type FeatureKey = (typeof FEATURES)[number]["key"];

export const FEATURE_KEYS = FEATURES.map((f) => f.key);

/** Features newer than the account, before asking what it has seen. */
export function featuresSince(accountCreatedAt: string): FeatureKey[] {
  const created = Date.parse(accountCreatedAt);
  return FEATURES.filter((f) => created < Date.parse(f.releasedAt)).map(
    (f) => f.key
  );
}

/** The features that opening `pathname` counts as seeing. */
export function featuresAt(pathname: string): FeatureKey[] {
  return FEATURES.filter(
    (f) => pathname === f.href || pathname.startsWith(`${f.href}/`)
  ).map((f) => f.key);
}
