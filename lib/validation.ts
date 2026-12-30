import { z } from "zod";

import { hasResponse, slotMapSchema } from "@/lib/ngn-core";
import { OSCE_MAX_ANSWER_CHARS } from "@/lib/osce-grading-core";
import { TUTOR_MAX_QUESTION_CHARS } from "@/lib/tutor-core";
import {
  REPORT_CATEGORIES,
  REPORT_NOTE_MAX,
  REPORT_RESOLUTIONS,
} from "@/lib/question-reports-core";
import { storableText } from "@/lib/storable-text";
import { isLanguageCode } from "@/lib/translation-core";
import { FEATURE_KEYS } from "@/lib/whats-new-core";
import {
  REVIEW_RATING_MAX,
  REVIEW_RATING_MIN,
  reviewBodyIssue,
} from "@/lib/site-reviews-core";

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;

// Use z.guid(), not z.uuid(). Zod's z.uuid() enforces the RFC 9562 version
// and variant bits, but Postgres's `uuid` type accepts any 8-4-4-4-12 hex
// value — so strict validation would reject IDs the database happily stores
// (fixed-value seed ids, UUIDv7, etc). Match the database's definition.
export const uuid = () => z.guid();

/** Free text bound for the database. Use it instead of z.string(), except for
 * passwords, which must never be altered. */
const text = () => z.string().overwrite(storableText);

/** A code from the translation registry (lib/translation-core LANGUAGES). */
export const languageCodeSchema = z
  .string()
  .trim()
  .refine(isLanguageCode, "Unknown language");

/** Profile setting: "" clears it (the select's "English only" option). */
export const preferredLanguageSchema = z
  .string()
  .trim()
  .refine((v) => v === "" || isLanguageCode(v), "Unknown language");

/**
 * POST /api/tests/[id]/translate — one question in the paper's language.
 * `language` is only honoured when the paper has none yet (the first-click
 * picker); the route freezes it onto the test.
 */
export const translateQuestionSchema = z.object({
  questionId: uuid(),
  language: languageCodeSchema.optional(),
});

export const TEST_MODES = ["exam", "tutor", "osce"] as const;
export const testModeSchema = z.enum(TEST_MODES);

/** Assignments prescribe MCQ tests only — an org can't launch a member into
 * an AI-graded OSCE session (per-answer OpenAI cost, no assignment UI for it). */
export const ASSIGNMENT_MODES = ["exam", "tutor"] as const;
export const assignmentModeSchema = z.enum(ASSIGNMENT_MODES);

export const createTestSchema = z
  .object({
    examId: uuid(),
    subjectIds: z.array(uuid()).min(1, "Choose at least one subject"),
    difficulty: z.enum([...DIFFICULTIES, "mixed"]).default("mixed"),
    numQuestions: z.number().int().min(5).max(100),
    mode: testModeSchema.default("exam"),
    // Required for exam mode (superRefine); tutor sessions are untimed —
    // a stray durationMin on a tutor request is accepted and ignored, so an
    // older client can't be locked out by sending it.
    durationMin: z.number().int().min(5).max(240).optional(),
    // Translation language for the paper: a registry code, `null` for an
    // explicit "English only" (which must beat a profile default), or absent
    // for no choice. Whether a code is ENABLED is the route's check — the
    // registry is static, the toggles are not.
    language: languageCodeSchema.nullable().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.mode === "exam" && v.durationMin === undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["durationMin"],
        message: "Pick a time limit",
      });
    }
  });

export type CreateTestInput = z.infer<typeof createTestSchema>;

/**
 * POST /api/tests/[id]/reveal — tutor mode's "commit this answer" call.
 * Carries the selection itself so grading never depends on the autosave
 * PATCH having landed first.
 */
export const revealAnswerSchema = z
  .object({
    questionId: uuid(),
    selectedOptionIds: z.array(uuid()).min(1, "Select an answer").max(10).optional(),
    /** NGN items answer with this instead: slot id → choice ids. */
    response: slotMapSchema.refine(hasResponse, "Select an answer").optional(),
    timeSpentSec: z.number().int().min(0).max(86_400).optional(),
  })
  .refine(
    (v) => (v.selectedOptionIds === undefined) !== (v.response === undefined),
    "Send either the selected options or a response"
  );

export const saveAnswerSchema = z.object({
  questionId: uuid(),
  selectedOptionIds: z.array(uuid()).max(10),
  /** OSCE staging only; MCQ runners never send it. */
  answerText: text().max(OSCE_MAX_ANSWER_CHARS).optional(),
  /** NGN items only. Whether the item allows it is the route's check. */
  response: slotMapSchema.nullable().optional(),
  flagged: z.boolean().optional(),
  timeSpentSec: z.number().int().min(0).max(86_400).optional(),
});

/** Batch shape used by the beacon on page unload. */
export const saveAnswersSchema = z.object({
  answers: z.array(saveAnswerSchema).min(1).max(100),
});

/**
 * POST /api/tests/[id]/grade — OSCE's "commit this answer" call. Like the
 * tutor reveal, it carries the answer itself so grading never depends on the
 * autosave PATCH having landed first. The minimum-length rule lives in
 * validateAnswerText (osce-grading-core) so route and UI share one message.
 */
export const gradeAnswerSchema = z.object({
  questionId: uuid(),
  answerText: text().min(1, "Type an answer").max(OSCE_MAX_ANSWER_CHARS),
  timeSpentSec: z.number().int().min(0).max(86_400).optional(),
});

/** POST /api/tests/[id]/report-grade — "this AI grade looks wrong". */
export const reportGradeSchema = z.object({
  questionId: uuid(),
  note: text().trim().max(1000, "Keep the note under 1000 characters").optional(),
});

/**
 * POST /api/question-reports — "this question is broken". `testId` is where
 * the student met it (omitted from /bookmarks); category is optional here
 * because the route decides whether it was required (mid-test it is not).
 */
export const questionReportSchema = z.object({
  questionId: uuid(),
  testId: uuid().optional(),
  category: z.enum(REPORT_CATEGORIES).optional(),
  /** The translation on screen when filed — what a 'translation' report is about. */
  language: languageCodeSchema.optional(),
  note: text()
    .trim()
    .max(REPORT_NOTE_MAX, `Keep the note under ${REPORT_NOTE_MAX} characters`)
    .optional(),
});

/** DELETE /api/question-reports — the mid-test undo. */
export const withdrawQuestionReportSchema = z.object({
  questionId: uuid(),
  testId: uuid(),
});

/**
 * POST /api/reviews — one person's review of the PRODUCT, once ever.
 *
 * No userId field: it comes from the session, and the route spreads it BEFORE
 * ...parsed.data so a body field could never win. `consent` is
 * z.literal(true) rather than a boolean — an unticked publication licence is
 * not a review, and the route must not have to remember to check it. The
 * length rule delegates to reviewBodyIssue() so the form's live validation
 * and this schema state it exactly once.
 */
export const siteReviewSchema = z.object({
  rating: z.number().int().min(REVIEW_RATING_MIN).max(REVIEW_RATING_MAX),
  body: text().superRefine((value, ctx) => {
    const issue = reviewBodyIssue(value);
    if (issue) ctx.addIssue({ code: "custom", message: issue });
  }),
  consent: z.literal(true),
});

/** Admin/org resolution of every open report on one question. */
export const resolveQuestionReportsSchema = z.object({
  questionId: uuid(),
  resolution: z.enum(REPORT_RESOLUTIONS),
  note: text()
    .trim()
    .max(REPORT_NOTE_MAX, `Keep the note under ${REPORT_NOTE_MAX} characters`)
    .optional(),
});

// ── Admin content schemas ───────────────────────────────────

export const QUESTION_TYPES = [
  "mcq_single",
  "mcq_multi",
  "image_based",
  "osce",
  "ngn",
] as const;

export const questionOptionSchema = z.object({
  /** Absent on newly added rows; present when editing an existing option. */
  id: uuid().optional(),
  label: text().trim().min(1, "Every option needs text").max(500),
  isCorrect: z.boolean(),
});

export const questionSchema = z
  .object({
    subjectId: uuid(),
    type: z.enum(QUESTION_TYPES),
    difficulty: z.enum(DIFFICULTIES),
    stem: text().trim().min(10, "Write the question stem"),
    explanation: text().trim().min(10, "Explain the answer"),
    imagePath: z.string().trim().min(1).max(3000).nullable().default(null),
    isPublished: z.boolean().default(false),
    // The two-option floor is per-type (superRefine): OSCE questions carry
    // NO options at all — their answer key is modelAnswer.
    options: z
      .array(questionOptionSchema)
      .max(8, "Eight options is the maximum"),
    /** OSCE only: the answer key the AI judge grades against. */
    modelAnswer: text()
      .trim()
      .max(10_000, "Keep the model answer under 10,000 characters")
      .default(""),
  })
  .superRefine((v, ctx) => {
    const correct = v.options.filter((o) => o.isCorrect).length;

    if (v.type === "osce") {
      if (v.options.length > 0) {
        ctx.addIssue({
          code: "custom",
          path: ["options"],
          message: "OSCE questions take a model answer, not options",
        });
      }
      if (v.modelAnswer.length < 10) {
        ctx.addIssue({
          code: "custom",
          path: ["modelAnswer"],
          message: "Write the model answer",
        });
      }
    } else if (v.type === "ngn") {
      // The item and its key are checked by checkAuthoredItem; this schema
      // only covers the fields every type shares.
      if (v.options.length > 0 || v.modelAnswer.length > 0) {
        ctx.addIssue({
          code: "custom",
          path: ["options"],
          message: "NGN questions don't take answer options",
        });
      }
    } else if (v.modelAnswer.length > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["modelAnswer"],
        message: "Only OSCE questions take a model answer",
      });
    } else if (v.options.length < 2) {
      ctx.addIssue({
        code: "custom",
        path: ["options"],
        message: "Add at least two options",
      });
    } else if (v.type === "mcq_multi") {
      // `image_based` is a single-answer question that happens to carry an
      // image — the renderer keys "multi" off `type === "mcq_multi"` only.
      if (correct < 2) {
        ctx.addIssue({
          code: "custom",
          path: ["options"],
          message: "Multi-answer questions need at least two correct options",
        });
      }
    } else if (correct !== 1) {
      ctx.addIssue({
        code: "custom",
        path: ["options"],
        message: "Choose exactly one correct option",
      });
    }

    if (v.type === "image_based" && !v.imagePath) {
      ctx.addIssue({
        code: "custom",
        path: ["imagePath"],
        message: "Image questions need an uploaded image",
      });
    }

    const seen = new Set<string>();
    v.options.forEach((o, i) => {
      const key = o.label.trim().toLowerCase();
      if (seen.has(key)) {
        ctx.addIssue({
          code: "custom",
          path: ["options", i, "label"],
          message: "Duplicate option text",
        });
      }
      seen.add(key);
    });
  });

export type QuestionInput = z.infer<typeof questionSchema>;

/**
 * Ids for a bulk action on the questions list.
 *
 * Deliberately uncapped: selection is page-scoped and the page size is
 * admin-selectable (lib/admin/question-filters-core.ts PAGE_SIZE_OPTIONS), so
 * a fixed cap here silently broke "select all" on larger pages. The actions
 * run one `.in("id", ids)` query per step and write one audit row, so size
 * does not change their cost; deletes are soft, so a large one is reversible.
 */
export const bulkQuestionIdsSchema = z
  .array(uuid())
  .min(1, "Select at least one question");

export const examSchema = z.object({
  name: text().trim().min(2, "Exam name is too short").max(80),
  code: text().trim().max(20, "Code is too long").optional(),
});

export const scoringProfileSchema = z.enum(["standard", "nclex"]);

/**
 * A document row, as the confirm action receives it. The upload has already
 * happened by then, so `path`/`fileName`/`fileSize`/`contentType` describe an
 * object that exists — the action still re-checks the path SHAPE
 * (isExamDocumentPath) and the mime/size (examDocumentUploadProblem), because
 * every one of these fields arrives from the browser.
 */
export const examDocumentSchema = z.object({
  examId: uuid(),
  title: text().trim().min(2, "Give the document a title").max(140),
  description: text().trim().max(500, "Description is too long").default(""),
  path: z.string().min(1, "The upload didn't finish"),
  fileName: text().trim().min(1).max(255),
  fileSize: z.coerce.number().int().positive(),
  contentType: z.string().min(1),
});

export const examDocumentEditSchema = z.object({
  id: uuid(),
  title: text().trim().min(2, "Give the document a title").max(140),
  description: text().trim().max(500, "Description is too long").default(""),
});

export const specialtySchema = z.object({
  examId: uuid(),
  name: text().trim().min(2, "Specialty name is too short").max(80),
});

export const subjectSchema = z.object({
  specialtyId: uuid(),
  name: text().trim().min(2, "Subject name is too short").max(80),
});

/**
 * FormData → plain object, kept pure so it can be unit-tested.
 *
 * Option rows travel as one JSON blob rather than indexed field names
 * (`option-0-label`): add/remove/reorder already requires JS, so there is no
 * progressive-enhancement left to protect, and JSON round-trips exactly.
 */
// ── Case studies ────────────────────────────────────────────

const caseTitle = text().trim().min(3, "Give the case study a title").max(200);

export const createCaseSchema = z.object({
  examId: uuid(),
  ref: text()
    .trim()
    .min(1, "Give the case study an ID, like CS-01")
    .max(40, "Keep the ID under 40 characters"),
  title: caseTitle,
});

export const saveCaseSchema = z.object({
  caseId: uuid(),
  /** What the editor loaded: a save over someone else's change is refused. */
  expectedUpdatedAt: z.string().min(1),
  title: caseTitle,
  panels: z
    .array(
      z.object({
        /** Absent on a new panel. */
        id: uuid().optional(),
        visibleFrom: z.number().int().min(1).max(6),
        title: text().trim().min(1, "Every chart panel needs a title").max(200),
        bodyMd: text().trim().min(1, "Every chart panel needs some text").max(20_000),
      })
    )
    .max(20, "Twenty chart panels is the maximum"),
  /** The case's questions, in their new order. */
  order: z.array(uuid()).max(6),
});

export function parseQuestionForm(fd: FormData): unknown {
  let options: unknown = [];
  const raw = fd.get("options");
  if (typeof raw === "string" && raw.length > 0) {
    try {
      options = JSON.parse(raw);
    } catch {
      options = [];
    }
  }

  const imagePath = String(fd.get("imagePath") ?? "").trim();

  return {
    subjectId: String(fd.get("subjectId") ?? ""),
    type: String(fd.get("type") ?? ""),
    difficulty: String(fd.get("difficulty") ?? ""),
    stem: String(fd.get("stem") ?? ""),
    explanation: String(fd.get("explanation") ?? ""),
    imagePath: imagePath.length > 0 ? imagePath : null,
    isPublished: fd.get("isPublished") === "on" || fd.get("isPublished") === "true",
    options,
    modelAnswer: String(fd.get("modelAnswer") ?? ""),
  };
}

/* ── Admin: users & subscriptions ──────────────────────────────── */

export const USER_ROLES = ["trial", "student", "admin"] as const;
export const userRoleSchema = z.enum(USER_ROLES);

/**
 * NOTE: z.coerce turns "" into 0 — actions must reject empty input BEFORE
 * parsing, or an empty field silently zeroes the limit.
 */
export const trialsLimitSchema = z.coerce
  .number()
  .int("Whole numbers only")
  .min(0, "Cannot be negative")
  .max(1000, "That's more than anyone needs");

export const SUB_STATUSES = ["active", "expired", "cancelled"] as const;

/** Textarea → feature list: one per line, trimmed, empties dropped. */
export function parseFeatureLines(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

export const planSchema = z.object({
  name: text().trim().min(2, "Plan name is too short").max(40),
  // Dollars in the form, cents in the database.
  priceDollars: z.coerce
    .number()
    .min(0, "Price cannot be negative")
    .max(10000, "That price looks wrong"),
  period: text().trim().min(2, "Add a billing period line").max(60),
  description: text().trim().max(200, "Keep the description short"),
  // Optional; actions convert "" to null BEFORE parsing (coerce footgun).
  durationMonths: z.coerce
    .number()
    .int("Whole months only")
    .min(1, "At least one month")
    .max(36, "That's too long")
    .nullable(),
  features: z
    .array(text().trim().min(1).max(80, "Feature lines are capped at 80 characters"))
    .max(8, "Eight feature lines at most"),
});

export const subscriptionSchema = z.object({
  plan: text()
    .trim()
    .min(2, "Plan name is too short")
    .max(40, "Plan name is too long"),
  /** Soft link to plans; null for bespoke grants. Actions map "" → null. */
  planId: uuid().nullable(),
  /**
   * null = ALL-ACCESS. Only an admin can grant that, and only deliberately —
   * actions map "" → null BEFORE parsing, per the coerce convention above.
   */
  examId: uuid().nullable(),
  status: z.enum(SUB_STATUSES),
  // <input type="date"> value; the action converts to `${d}T23:59:59Z` —
  // end-of-day UTC so the chosen date is the last day WITH access.
  // iso.date, not Date.parse: that accepts 30 February, which Postgres refuses.
  currentPeriodEnd: z.iso.date("Pick an end date"),
});

/** POST /api/paypal/orders — the amount comes from the DB, never the body. */
export const createPaypalOrderSchema = z.object({
  planId: uuid(),
  // Required: self-serve checkout always buys exactly one exam. All-access is
  // no longer purchasable — only an admin can grant it.
  examId: uuid(),
});

/* ── Account / auth ─────────────────────────────────────────────── */

/**
 * Sanitise a user-supplied post-login destination.
 *
 * A bare `startsWith("/")` check is not enough: "//evil.com" passes it, and
 * browsers resolve a protocol-relative Location straight off the site. Also
 * rejects "/\evil.com", which some browsers normalise to the same thing.
 * Browsers also drop tabs and newlines, so "/<tab>/evil.com" is "//evil.com"
 * once followed: the last check asks the URL parser where it really leads.
 */
export function safeRedirectPath(next: unknown, fallback = "/dashboard"): string {
  if (typeof next !== "string" || next === "") return fallback;
  if (!next.startsWith("/")) return fallback;
  if (next.startsWith("//") || next.startsWith("/\\")) return fallback;
  const site = "https://site.invalid";
  if (!URL.canParse(next, site) || new URL(next, site).origin !== site) return fallback;
  return next;
}

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address");

/** Social sign-in providers enabled in Supabase. Adding one here is not
 *  enough — it must also be enabled in config.toml AND in the hosted
 *  project, or the redirect fails at Supabase rather than in this schema.
 *  (LinkedIn was removed pending developer-app approval; if it returns it
 *  must be the `linkedin_oidc` variant — Supabase dropped the legacy
 *  `linkedin` provider in Jan 2024.) */
export const OAUTH_PROVIDERS = ["google"] as const;
export const oauthProviderSchema = z.enum(OAUTH_PROVIDERS);

/**
 * Carries the post-login destination across the OAuth round-trip. Supabase
 * matches `redirect_to` against its allow-list INCLUDING the query string,
 * and `next` is dynamic (/checkout/<uuid>, …), so it can't ride the callback
 * URL — an unlisted target silently falls back to site_url, stranding the
 * auth code on the homepage.
 */
export const OAUTH_NEXT_COOKIE = "oauth_next";

/* ── Contact form ───────────────────────────────────────────────── */

export const CONTACT_SUBJECTS = [
  "General enquiry",
  "Billing or payment",
  "Technical problem",
  "Question or content feedback",
  "Teams & enterprise",
  "Other",
] as const;

/**
 * Public, unauthenticated input — the only schema in this file that anyone on
 * the internet can reach, so the length caps are the real defence rather than
 * a UX nicety.
 */
export const contactSchema = z.object({
  name: text()
    .trim()
    .min(2, "Enter your name")
    .max(120, "That name is too long"),
  email: emailSchema,
  subject: z.enum(CONTACT_SUBJECTS, { message: "Pick a subject" }),
  body: text()
    .trim()
    .min(20, "Tell us a little more — 20 characters at least")
    .max(4000, "Keep it under 4000 characters"),
});

export type ContactInput = z.infer<typeof contactSchema>;

/** The sign-up tick box. An unticked box is missing from the form data. */
export const signUpAgreementSchema = z.literal("on", {
  error: "Confirm that you are 18 or over and agree to the terms of use",
});

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters");

/* ── Orgs ───────────────────────────────────────────────────────── */

export const ORG_MEMBER_ROLES = ["member", "admin"] as const;
export const orgMemberRoleSchema = z.enum(ORG_MEMBER_ROLES);

export const orgNameSchema = text()
  .trim()
  .min(2, "Enter your organisation's name")
  .max(120, "Keep the name under 120 characters");

/** Bounds mirror the org_departments name check constraint (2–80). */
export const orgDepartmentNameSchema = text()
  .trim()
  .min(2, "Give the department a name")
  .max(80, "Keep the name under 80 characters");

/**
 * Org checkout: like the personal schema, the exam is MANDATORY — an org
 * buys one public exam per checkout; all-access grants are admin-only.
 */
export const createOrgPaypalOrderSchema = z.object({
  planId: uuid(),
  orgId: uuid(),
  examId: uuid(),
});

/**
 * An assignment prescribes a full test config (same bounds as
 * createTestSchema) plus a title, a due date and an audience.
 */
export const orgAssignmentSchema = z
  .object({
    title: text()
      .trim()
      .min(2, "Give the assignment a title")
      .max(140, "Keep the title under 140 characters"),
    description: text().trim().max(2000, "Too long").default(""),
    examId: uuid(),
    subjectIds: z.array(uuid()).min(1, "Choose at least one subject"),
    difficulty: z.enum([...DIFFICULTIES, "mixed"]).default("mixed"),
    numQuestions: z.coerce.number().int().min(5).max(100),
    mode: assignmentModeSchema.default("exam"),
    // Required for exam mode, absent for tutor (untimed). NOTE z.coerce turns
    // "" into 0 — the action must map "" → undefined BEFORE parsing, per the
    // trialsLimitSchema convention above.
    durationMin: z.coerce.number().int().min(5).max(240).optional(),
    dueDate: z.iso.date("Pick a due date"),
    audience: z.enum(["all", "selected", "department"]),
    targetIds: z.array(uuid()).default([]),
    // Required exactly when audience='department' — that rule lives in the
    // action, like the selected-requires-targets check.
    departmentId: uuid().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.mode === "exam" && v.durationMin === undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["durationMin"],
        message: "Pick a time limit",
      });
    }
  });

/**
 * The invite textarea: addresses separated by whitespace, commas or
 * semicolons (people paste straight from Outlook). Dedupes case-insensitively
 * — the column is citext, so "Jane@x" and "jane@x" are the same invite.
 */
export function parseInviteEmails(raw: string): {
  emails: string[];
  invalid: string[];
} {
  const seen = new Set<string>();
  const emails: string[] = [];
  const invalid: string[] = [];

  for (const token of raw.split(/[\s,;]+/)) {
    if (token === "") continue;
    const parsed = emailSchema.safeParse(token);
    if (!parsed.success) {
      invalid.push(token);
      continue;
    }
    if (seen.has(parsed.data)) continue;
    seen.add(parsed.data);
    emails.push(parsed.data);
  }

  return { emails, invalid };
}

/* ── Courses ────────────────────────────────────────────────────── */

export const COURSE_LESSON_KINDS = [
  "video",
  "image",
  "text",
  "pdf",
  "quiz",
] as const;

export const courseMetaSchema = z.object({
  title: text()
    .trim()
    .min(2, "Give the course a title")
    .max(140, "Keep the title under 140 characters"),
  description: text().trim().max(2000, "Keep the description under 2000 characters"),
});

export const courseModuleTitleSchema = text()
  .trim()
  .min(2, "Give the module a title")
  .max(140, "Keep the title under 140 characters");

/**
 * One lesson save. passPct arrives only for quiz lessons; filePath only for
 * file-backed kinds — the action pairs this with the kind checks that the
 * course_lessons CHECK constraints restate in SQL.
 */
export const courseLessonSchema = z.object({
  title: text()
    .trim()
    .min(2, "Give the lesson a title")
    .max(140, "Keep the title under 140 characters"),
  kind: z.enum(COURSE_LESSON_KINDS),
  bodyMd: text().max(40_000, "Lesson text is capped at 40,000 characters"),
  /** Actions map "" → null BEFORE parsing (z.coerce turns "" into 0). */
  passPct: z.coerce
    .number()
    .int("Whole percentages only")
    .min(1, "At least 1%")
    .max(100, "At most 100%")
    .nullable(),
  filePath: z.string().trim().min(1).max(3000).nullable(),
  fileSize: z.coerce.number().int().min(0).max(1_000_000_000).nullable(),
});

export const courseQuestionSchema = z
  .object({
    promptMd: text()
      .trim()
      .min(3, "Write the question")
      .max(4000, "Keep the question under 4000 characters"),
    explanationMd: text()
      .trim()
      .max(4000, "Keep the explanation under 4000 characters"),
    options: z
      .array(
        z.object({
          /** Absent on newly added rows; present when editing existing. */
          id: uuid().optional(),
          label: text().trim().min(1, "Every option needs text").max(500),
          isCorrect: z.boolean(),
        })
      )
      .min(2, "Add at least two options")
      .max(8, "Eight options is the maximum"),
  })
  .superRefine((v, ctx) => {
    // Single-best-answer v1 — mirrors the exam bank's mcq_single rule.
    if (v.options.filter((o) => o.isCorrect).length !== 1) {
      ctx.addIssue({
        code: "custom",
        path: ["options"],
        message: "Choose exactly one correct option",
      });
    }
    const seen = new Set<string>();
    v.options.forEach((o, i) => {
      const key = o.label.trim().toLowerCase();
      if (seen.has(key)) {
        ctx.addIssue({
          code: "custom",
          path: ["options", i, "label"],
          message: "Duplicate option text",
        });
      }
      seen.add(key);
    });
  });

/** A quiz submission: at most one pick per question; grading treats missing
 * questions as wrong, so partial submissions are legal input. */
export const courseQuizSubmitSchema = z.object({
  lessonId: uuid(),
  answers: z
    .array(z.object({ questionId: uuid(), optionId: uuid() }))
    .max(200),
});

export const fullNameSchema = text()
  .trim()
  .min(2, "Enter your full name")
  .max(120, "That name is too long");

/**
 * The name printed on CME certificates. Separate from fullNameSchema because
 * it is a different thing: full_name feeds greetings (lib/names.ts strips the
 * honorific for "Hi, Jane"), while this is the professional name a learner
 * wants on a credential — honorifics and post-nominals included. Capped at 80
 * to match the column CHECK; the certificate shrinks type to fit, but a name
 * longer than this cannot be set at all.
 */
export const credentialNameSchema = text()
  .trim()
  .min(2, "Enter the name for your certificate")
  .max(80, "That name is too long for a certificate");

/**
 * An org's exam sitting date (<input type="date"> value). Bounded to three
 * years out — a typo'd year would otherwise frame readiness against a
 * sitting a decade away.
 */
export const sittingDateSchema = z.iso
  .date("Pick a valid date")
  .refine((d) => {
    const t = Date.parse(`${d}T00:00:00Z`);
    const max = Date.now() + 3 * 365 * 86_400_000;
    return t >= Date.parse("2020-01-01") && t <= max;
  }, "That date looks wrong — sittings can be at most 3 years out");

/** null = clear the sitting date. Actions map "" → null BEFORE parsing. */
export const orgExamDateSchema = z.object({
  examId: uuid(),
  sittingOn: sittingDateSchema.nullable(),
});

/* ── Study plans ────────────────────────────────────────────────── */

export const PLAN_INTENSITIES = ["light", "standard", "intense"] as const;
export const planIntensitySchema = z.enum(PLAN_INTENSITIES);

/** Personal sitting date — same bounds as the org's (sittingDateSchema);
 * null = clear it and fall back to the org date. Actions map "" → null. */
export const planSittingSchema = z.object({
  examId: uuid(),
  sittingOn: sittingDateSchema.nullable(),
});

export const planIntensityUpdateSchema = z.object({
  examId: uuid(),
  intensity: planIntensitySchema,
});

/** POST /api/tests plan-goal launch: the server supplies the whole config
 * from the frozen week row, like an assignment launch — the client sends
 * only these ids. Goal ids are deterministic short strings ("mock",
 * "focus:<subjectId>"), not uuids. */
export const startPlanGoalSchema = z.object({
  planWeekId: uuid(),
  goalId: z.string().min(1).max(80),
});

/**
 * study_plan_weeks.goals — the versioned frozen-goals doc. The ONE parser
 * for that jsonb everywhere (lib/plan.ts, the launch route): a week whose
 * doc fails this parse renders as a generic history entry and is excluded
 * from adherence entirely, never a crash and never a fake 0%.
 */
export const planGoalSchema = z.discriminatedUnion("type", [
  z.object({
    id: z.string().min(1).max(80),
    type: z.literal("total_questions"),
    target: z.number().int().min(1),
  }),
  z.object({
    id: z.string().min(1).max(80),
    type: z.literal("focus_sessions"),
    subjectId: uuid(),
    /** Snapshotted so history renders correctly after subject renames. */
    subjectName: text().min(1).max(80),
    reason: z.enum(["coverage_gap", "weak_subject"]),
    sessions: z.number().int().min(1).max(10),
    questionsPerSession: z.number().int().min(5).max(100),
  }),
  z.object({
    id: z.string().min(1).max(80),
    type: z.literal("mock"),
    diagnostic: z.boolean(),
    numQuestions: z.number().int().min(5).max(100),
    durationMin: z.number().int().min(5).max(240),
  }),
]);

export const planGoalsDocSchema = z.object({
  v: z.literal(1),
  goals: z.array(planGoalSchema).min(1).max(12),
});

export type PlanGoal = z.infer<typeof planGoalSchema>;
export type PlanGoalsDoc = z.infer<typeof planGoalsDocSchema>;

/* ── Admin analytics dashboard ──────────────────────────────────── */

/** Preset range tabs — must stay in sync with RANGE_PRESETS in
 * lib/analytics-core.ts (imported here would drag core types into every
 * validation consumer, so the tuple is restated and pinned by a test). */
export const ANALYTICS_RANGES = ["7d", "30d", "90d", "12mo", "all"] as const;
export const analyticsRangeSchema = z.enum(ANALYTICS_RANGES);

/** Manual rollup trigger body (app/api/admin/analytics/rollup). */
export const adminRollupSchema = z.object({
  mode: z.enum(["nightly", "backfill"]).default("nightly"),
});

/** A rollup civil day (YYYY-MM-DD) from a query param. */
export const analyticsDaySchema = z.iso.date();

/** AI tutor — one question to the study chat. The length ceiling matches the
 * tutor service's own ChatRequest, so an over-long question is a 400 here
 * rather than a 422 from a service the student never sees. */
export const tutorAskSchema = z.object({
  question: text().min(1).max(TUTOR_MAX_QUESTION_CHARS),
});

export const TUTOR_RATINGS = ["up", "down"] as const;

/** Rating on one tutor answer. messageId is the chat_messages row the tutor
 * service persisted and returned on the done frame. The note is optional —
 * the rating alone is the signal worth having, and demanding an explanation
 * is how you get no ratings at all. */
export const tutorFeedbackSchema = z.object({
  messageId: uuid(),
  rating: z.enum(TUTOR_RATINGS),
  // Empty string means "no note": the dialog can be submitted untouched, and
  // that must not overwrite a note left on an earlier pass with "".
  note: text().trim().max(1000).optional(),
});

/** POST /api/whats-new/seen */
export const featuresSeenSchema = z.object({
  features: z.array(z.enum(FEATURE_KEYS)).min(1).max(FEATURE_KEYS.length),
});
