import { guideDate, isRealDate, type GuideState } from "@/lib/exam-guides-core";
import { storableText } from "@/lib/storable-text";
import {
  examDocumentExtensionForType,
  GUIDE_FILE_RULES,
  parseGuideFilePath,
  parseGuideImageSrc,
} from "@/lib/storage";

/**
 * Free guides: the rules. Client-safe. Anyone signed in may read a published
 * one, so there is no access rule here; the paid guides are a separate feature
 * (lib/exam-guides-core.ts). Loading is in lib/free-guides.ts.
 */

export type { GuideState };

export type GuideFile = { path: string; name: string; size: number; type: string };

/** A guide as the form holds it. "" means no exam, or no date. */
export type FreeGuideContent = {
  title: string;
  summary: string;
  /** Markdown. */
  body: string;
  examId: string;
  /** YYYY-MM-DD */
  checkedOn: string;
  files: GuideFile[];
};

export const FREE_GUIDE_LIMITS = {
  title: 120,
  summary: 240,
  body: 40_000,
  slug: 80,
  files: 10,
  fileName: 150,
  alt: 200,
} as const;

export type FreeGuideErrors = Partial<
  Record<keyof FreeGuideContent | "slug", string>
>;

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

/** Images in Markdown, as the editor writes them. */
const IMAGES = /(?<!\\)!\[((?:\\.|[^\]\\])*)\]\(\s*<?([^\s)>]*)/g;

/** What is wrong with a guide's images, or null. */
export function imageProblem(body: string, guideId: string): string | null {
  for (const [, alt, src] of body.matchAll(IMAGES)) {
    if (!parseGuideImageSrc(src, guideId)) {
      return "One of the images isn't stored with this guide. Remove it, then add it with the image button.";
    }
    if (alt.trim() === "") {
      return "An image has no description. Remove it, then add it again with one.";
    }
  }
  return null;
}

/** Text that is safe inside the brackets of a Markdown image. */
export function cleanAlt(text: string): string {
  return oneLine(storableText(text).replace(/[[\]\\]/g, " ")).slice(
    0,
    FREE_GUIDE_LIMITS.alt
  );
}

function readFiles(raw: unknown, guideId: string): GuideFile[] | null {
  if (!Array.isArray(raw)) return null;
  const files: GuideFile[] = [];
  for (const item of raw as Partial<GuideFile>[]) {
    if (item === null || typeof item !== "object") return null;
    const { path, name, size, type } = item;
    const parsed = typeof path === "string" ? parseGuideFilePath(path) : null;
    if (
      !parsed ||
      parsed.guideId !== guideId ||
      typeof type !== "string" ||
      examDocumentExtensionForType(type) !== parsed.ext ||
      typeof name !== "string" ||
      typeof size !== "number" ||
      guideFileProblem(type, size) ||
      files.some((file) => file.path === path)
    ) {
      return null;
    }
    const cleaned = oneLine(storableText(name)).slice(0, FREE_GUIDE_LIMITS.fileName);
    files.push({ path: path!, name: cleaned || `file.${parsed.ext}`, size, type });
  }
  return files;
}

export function guideFileProblem(type: string, size: number): string | null {
  if (!GUIDE_FILE_RULES.mimes.includes(type)) {
    return `That file type isn't supported. Use ${GUIDE_FILE_RULES.label}.`;
  }
  // A failed File.size read is NaN, which passes a bare comparison.
  if (!Number.isFinite(size) || size <= 0) return "That file looks empty.";
  if (size > GUIDE_FILE_RULES.maxBytes) return "That file is over 25 MB.";
  return null;
}

/**
 * Check a guide as typed. The input is untrusted. A draft needs only a title;
 * publishing also needs the summary and the text. Whether the exam may be
 * linked is checked against the database by the caller.
 */
export function checkFreeGuide(
  raw: unknown,
  guideId: string,
  intent: "draft" | "publish",
  now: Date
): { value: FreeGuideContent; errors: FreeGuideErrors } {
  const input =
    raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const text = (name: string) => {
    const given = input[name];
    return typeof given === "string" ? storableText(given) : "";
  };
  const files = readFiles(input.files, guideId);
  const value: FreeGuideContent = {
    title: oneLine(text("title")),
    summary: oneLine(text("summary")),
    body: text("body").replace(/\r\n?/g, "\n").trim(),
    examId: text("examId").trim(),
    checkedOn: text("checkedOn").trim(),
    files: files ?? [],
  };

  const errors: FreeGuideErrors = {};
  if (value.title === "") errors.title = "Enter a title.";
  if (intent === "publish") {
    if (value.summary === "") errors.summary = "Write a summary before you publish.";
    if (value.body === "") errors.body = "Write the guide before you publish.";
  }
  for (const name of ["title", "summary", "body"] as const) {
    const max = FREE_GUIDE_LIMITS[name];
    if (value[name].length > max) {
      errors[name] = `This is ${value[name].length} characters. The limit is ${max}.`;
    }
  }
  const image = imageProblem(value.body, guideId);
  if (image) errors.body ??= image;

  if (value.checkedOn !== "") {
    if (!isRealDate(value.checkedOn)) errors.checkedOn = "Enter a valid date.";
    else if (
      // "Today" is the admin's own, which can be up to 14 hours ahead of UTC.
      Date.parse(`${value.checkedOn}T00:00:00Z`) > now.getTime() + 14 * 3_600_000
    ) {
      errors.checkedOn = "This date is in the future.";
    }
  }
  if (!files) errors.files = "One of the files can't be used. Remove it and upload it again.";
  else if (files.length > FREE_GUIDE_LIMITS.files) {
    errors.files = `A guide can have ${FREE_GUIDE_LIMITS.files} files.`;
  }
  return { value, errors };
}

export function sameFreeGuide(a: FreeGuideContent, b: FreeGuideContent): boolean {
  return (
    a.title === b.title &&
    a.summary === b.summary &&
    a.body === b.body &&
    a.examId === b.examId &&
    a.checkedOn === b.checkedOn &&
    a.files.length === b.files.length &&
    a.files.every((f, i) => f.path === b.files[i].path && f.name === b.files[i].name)
  );
}

// ── Address ─────────────────────────────────────────────────

/** "Étude: PLAB 1 & 2" → "etude-plab-1-2". */
export function slugFrom(text: string): string {
  const slug = text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, FREE_GUIDE_LIMITS.slug)
    .replace(/^-+|-+$/g, "");
  return slug || "guide";
}

export function isSlug(text: string): boolean {
  return (
    text.length <= FREE_GUIDE_LIMITS.slug && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(text)
  );
}

export const freeGuidePath = (slug: string) => `/guides/${slug}`;

export function guideFileHref(guideId: string, path: string): string {
  return `/api/guides/${guideId}/files/${parseGuideFilePath(path)?.fileId}`;
}

// ── What readers see ────────────────────────────────────────

/** Newest first by FIRST publish, so a small correction doesn't move an old
 * guide back to the top. */
export function byFirstPublished(
  a: { firstPublishedAt: string; id: string },
  b: { firstPublishedAt: string; id: string }
): number {
  return (
    Date.parse(b.firstPublishedAt) - Date.parse(a.firstPublishedAt) ||
    a.id.localeCompare(b.id)
  );
}

/** "Facts checked on …" when the guide has that date, else "Updated on …". */
export function guideDateLine(checkedOn: string, updatedAt: string): string {
  return checkedOn
    ? `Facts checked on ${guideDate(checkedOn)}`
    : `Updated on ${guideDate(updatedAt.slice(0, 10))}`;
}

/** The button that ends a guide linked to an exam. */
export function guideEnding(
  exam: { isActive: boolean } | null,
  hasPaidAccess: boolean,
  hasPlan: boolean
): "practice" | "buy" | null {
  if (!exam) return null;
  if (hasPaidAccess) return "practice";
  // Nothing to offer on an exam that is no longer sold.
  return exam.isActive && hasPlan ? "buy" : null;
}

// ── The "new guide" email ───────────────────────────────────

/** Time to unpublish before anyone is emailed. */
export const ANNOUNCE_DELAY_MS = 30 * 60_000;

export type GuideReader = {
  id: string;
  role: string;
  banned: boolean;
  /** Has, or once had, access to the guide's exam. */
  hadExam: boolean;
};

/** Who hears about a guide, out of the people who asked for these emails. */
export function guideAudience(
  readers: readonly GuideReader[],
  examId: string | null
): string[] {
  return readers
    .filter(
      (r) =>
        !r.banned &&
        (examId === null || r.hadExam || r.role === "trial" || r.role === "admin")
    )
    .map((r) => r.id);
}
