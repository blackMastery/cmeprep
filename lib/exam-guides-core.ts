import { storableText } from "@/lib/storable-text";

/**
 * Exam guides: the rules. Client-safe. Loading is in lib/exam-guides.ts, and
 * who may read one is examDocumentAccessFor in lib/entitlements-core.ts.
 */

export type GuideState = "draft" | "published" | "withdrawn";

/** A guide as the form holds it. An unset date is "". */
export type GuideContent = {
  subtitle: string;
  /** Markdown. */
  about: string;
  /** Markdown. */
  questionsHelp: string;
  /** YYYY-MM-DD */
  checkedOn: string;
};

export const EMPTY_GUIDE: GuideContent = {
  subtitle: "",
  about: "",
  questionsHelp: "",
  checkedOn: "",
};

export const GUIDE_LIMITS = { subtitle: 140, section: 20_000 } as const;

/** The headings students see, and the labels in the editor. */
export const GUIDE_SECTIONS = {
  about: "About the exam",
  questionsHelp: "How prediction questions can help",
} as const;

export type GuideErrors = Partial<Record<keyof GuideContent, string>>;

const DAY_MS = 86_400_000;

export function isRealDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

/**
 * Check a guide as typed. The input is untrusted. A draft may have anything
 * missing; publishing needs both sections and the date.
 */
export function checkGuide(
  raw: unknown,
  intent: "draft" | "publish",
  now: Date
): { value: GuideContent; errors: GuideErrors } {
  const input =
    raw !== null && typeof raw === "object"
      ? (raw as Record<string, unknown>)
      : {};
  const text = (name: keyof GuideContent) => {
    const given = input[name];
    return typeof given === "string"
      ? storableText(given).replace(/\r\n?/g, "\n").trim()
      : "";
  };
  const value: GuideContent = {
    subtitle: text("subtitle").replace(/\s*\n\s*/g, " "),
    about: text("about"),
    questionsHelp: text("questionsHelp"),
    checkedOn: text("checkedOn"),
  };

  const errors: GuideErrors = {};
  const limit = (name: keyof GuideContent, max: number) => {
    if (value[name].length > max) {
      errors[name] = `This is ${value[name].length} characters. The limit is ${max}.`;
    }
  };
  limit("subtitle", GUIDE_LIMITS.subtitle);
  limit("about", GUIDE_LIMITS.section);
  limit("questionsHelp", GUIDE_LIMITS.section);

  if (value.checkedOn !== "") {
    if (!isRealDate(value.checkedOn)) {
      errors.checkedOn = "Enter a valid date.";
    } else if (
      // "Today" is the admin's own, which can be up to 14 hours ahead of UTC.
      Date.parse(`${value.checkedOn}T00:00:00Z`) >
      now.getTime() + 14 * 3_600_000
    ) {
      errors.checkedOn = "This date is in the future.";
    }
  }

  if (intent === "publish") {
    for (const name of ["about", "questionsHelp"] as const) {
      if (value[name] === "") errors[name] = "Write this section before you publish.";
    }
    if (value.checkedOn === "") {
      errors.checkedOn = "Enter the day you checked the fees and dates.";
    }
  }
  return { value, errors };
}

export function sameGuide(a: GuideContent, b: GuideContent): boolean {
  return (Object.keys(EMPTY_GUIDE) as (keyof GuideContent)[]).every(
    (name) => a[name] === b[name]
  );
}

/** One exam's row in the exam_guide_status view. */
export type GuideStatus = {
  latestVersion: number;
  latestState: GuideState;
  /** What students read now. Null when they see no guide. */
  live: { version: number; checkedOn: string } | null;
};

/** After this many days an admin is asked to check the facts again. */
export const GUIDE_STALE_DAYS = 90;

export function guideIsStale(checkedOn: string, now: Date): boolean {
  const days = Math.floor(
    (now.getTime() - Date.parse(`${checkedOn}T00:00:00Z`)) / DAY_MS
  );
  return days > GUIDE_STALE_DAYS;
}

export type GuideLabel =
  | "No guide"
  | "Draft"
  | "Published"
  | "Unpublished"
  | "Check facts";

/** The status in the admin lists. */
export function guideLabel(
  status: GuideStatus | undefined,
  now: Date
): GuideLabel {
  if (!status) return "No guide";
  if (status.live) {
    return guideIsStale(status.live.checkedOn, now) ? "Check facts" : "Published";
  }
  return status.latestState === "withdrawn" ? "Unpublished" : "Draft";
}

/** Whether an admin has saved work that students can't see yet. */
export function hasUnpublishedChanges(status: GuideStatus): boolean {
  return status.live !== null && status.latestVersion !== status.live.version;
}

/** "24 December 2026". A plain date, so it must not shift with the timezone. */
export function guideDate(checkedOn: string): string {
  return new Date(`${checkedOn}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function guidePath(examId: string): string {
  return `/resources/guides/${examId}`;
}
