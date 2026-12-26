import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { ZodType } from "zod";
import * as v from "@/lib/validation";
import { OSCE_MAX_ANSWER_CHARS } from "@/lib/osce-grading-core";
import { translationFiltersFromSearchParams } from "@/lib/admin/translation-filters-core";
import { anyJson, anyText, damaged, FUZZ_TIMEOUT, isStorable, nasty, runs, stringsIn } from "./support";

const ID = "11111111-1111-1111-1111-111111111111";
const options = [
  { label: "First choice", isCorrect: true },
  { label: "Second choice", isCorrect: false },
];
const text = "Some ordinary text of a fair length";

/** One accepted value for each schema that reads outside input. */
const SAMPLES: Record<string, [ZodType, unknown]> = {
  createTest: [v.createTestSchema, { examId: ID, subjectIds: [ID], numQuestions: 10, durationMin: 30, language: null }],
  translateQuestion: [v.translateQuestionSchema, { questionId: ID, language: "fr" }],
  revealOptions: [v.revealAnswerSchema, { questionId: ID, selectedOptionIds: [ID], timeSpentSec: 3 }],
  revealResponse: [v.revealAnswerSchema, { questionId: ID, response: { s1: ["a"] } }],
  saveAnswers: [v.saveAnswersSchema, { answers: [{ questionId: ID, selectedOptionIds: [], answerText: text, flagged: true }] }],
  gradeAnswer: [v.gradeAnswerSchema, { questionId: ID, answerText: text }],
  reportGrade: [v.reportGradeSchema, { questionId: ID, note: text }],
  questionReport: [v.questionReportSchema, { questionId: ID, testId: ID, note: text }],
  resolveReports: [v.resolveQuestionReportsSchema, { questionId: ID, resolution: "fixed", note: text }],
  siteReview: [v.siteReviewSchema, { rating: 5, body: `${text}. ${text}. ${text}.`, consent: true }],
  question: [v.questionSchema, { subjectId: ID, type: "mcq_single", difficulty: "easy", stem: text, explanation: text, options }],
  exam: [v.examSchema, { name: text, code: "ABC" }],
  examDocument: [v.examDocumentSchema, { examId: ID, title: text, description: text, path: "p", fileName: "a.pdf", fileSize: 3, contentType: "application/pdf" }],
  specialty: [v.specialtySchema, { examId: ID, name: text }],
  subject: [v.subjectSchema, { specialtyId: ID, name: text }],
  createCase: [v.createCaseSchema, { examId: ID, ref: "CS-01", title: text }],
  saveCase: [v.saveCaseSchema, { caseId: ID, expectedUpdatedAt: "x", title: text, panels: [{ visibleFrom: 1, title: text, bodyMd: text }], order: [ID] }],
  plan: [v.planSchema, { name: "Annual", priceDollars: "144.00", period: "per year", description: text, durationMonths: 12, features: [text] }],
  subscription: [v.subscriptionSchema, { plan: "Annual", planId: null, examId: ID, status: "active", currentPeriodEnd: "2027-01-31" }],
  contact: [v.contactSchema, { name: "Jane Doe", email: "jane@example.com", subject: "Other", body: text }],
  orgName: [v.orgNameSchema, text],
  orgDepartment: [v.orgDepartmentNameSchema, text],
  orgAssignment: [v.orgAssignmentSchema, { title: text, description: text, examId: ID, subjectIds: [ID], numQuestions: 10, durationMin: 30, dueDate: "2027-01-31", audience: "all" }],
  courseMeta: [v.courseMetaSchema, { title: text, description: text }],
  courseModule: [v.courseModuleTitleSchema, text],
  courseLesson: [v.courseLessonSchema, { title: text, kind: "text", bodyMd: text, passPct: null, filePath: null, fileSize: null }],
  courseQuestion: [v.courseQuestionSchema, { promptMd: text, explanationMd: text, options }],
  quizSubmit: [v.courseQuizSubmitSchema, { lessonId: ID, answers: [{ questionId: ID, optionId: ID }] }],
  fullName: [v.fullNameSchema, "Jane Doe"],
  credentialName: [v.credentialNameSchema, "Dr Jane Doe"],
  planGoals: [v.planGoalsDocSchema, { v: 1, goals: [{ id: "mock", type: "mock", diagnostic: false, numQuestions: 20, durationMin: 30 }] }],
  tutorAsk: [v.tutorAskSchema, { question: text }],
  tutorFeedback: [v.tutorFeedbackSchema, { messageId: ID, rating: "up", note: text }],
};

/** Codes and paths, never free text: written nowhere, or checked again by the
 * action or route. A junk one can only fail the request that sent it. */
const NOT_FREE_TEXT = new Set(["response", "path", "filePath", "imagePath", "contentType", "expectedUpdatedAt", "id"]);
const freeText = (value: unknown): string[] =>
  value !== null && typeof value === "object"
    ? Object.entries(value).flatMap(([k, x]) => (NOT_FREE_TEXT.has(k) ? [] : freeText(x)))
    : stringsIn(value);

const isRealDay = (d: string) => {
  const t = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d;
};
const pad = (n: number) => String(n).padStart(2, "0");
const dayLike = fc
  .tuple(fc.integer({ min: 2020, max: 2030 }), fc.integer({ min: 0, max: 13 }), fc.integer({ min: 0, max: 32 }))
  .map(([y, m, d]) => `${y}-${pad(m)}-${pad(d)}`);

describe("fuzz: request schemas", { timeout: FUZZ_TIMEOUT }, () => {
  it.each(Object.entries(SAMPLES))("%s", (_, [schema, sample]) => {
    expect(schema.safeParse(sample).error).toBeUndefined();
    fc.assert(
      fc.property(fc.oneof({ weight: 1, arbitrary: anyJson }, { weight: 5, arbitrary: damaged(fc.constant(sample)) }), (raw) => {
        const parsed = schema.safeParse(raw);
        if (!parsed.success) return;
        // Postgres refuses the whole statement over one unstorable character.
        expect(freeText(parsed.data).filter((s) => !isStorable(s))).toEqual([]);
        expect(schema.safeParse(parsed.data).data).toEqual(parsed.data);
      }),
      runs()
    );
  });

  it("holds each limit exactly", () => {
    const id = { questionId: ID };
    const limits: [ZodType, (n: number) => unknown, number, number][] = [
      [v.gradeAnswerSchema, (n) => ({ ...id, answerText: "x".repeat(n) }), 1, OSCE_MAX_ANSWER_CHARS],
      [v.saveAnswersSchema, (n) => ({ answers: Array(n).fill({ ...id, selectedOptionIds: [] }) }), 1, 100],
      [v.saveAnswerSchema, (n) => ({ ...id, selectedOptionIds: Array(n).fill(ID) }), 0, 10],
      [v.saveAnswerSchema, (n) => ({ ...id, selectedOptionIds: [], timeSpentSec: n }), 0, 86_400],
      [v.createTestSchema, (n) => ({ examId: ID, subjectIds: [ID], numQuestions: n, durationMin: 30 }), 5, 100],
      [v.createTestSchema, (n) => ({ examId: ID, subjectIds: [ID], numQuestions: 5, durationMin: n }), 5, 240],
      [v.fullNameSchema, (n) => "x".repeat(n), 2, 120],
      [v.credentialNameSchema, (n) => "x".repeat(n), 2, 80],
      [v.trialsLimitSchema, (n) => n, 0, 1000],
    ];
    for (const [schema, make, min, max] of limits) {
      const ok = (n: number) => schema.safeParse(make(n)).success;
      expect([ok(min), ok(max), ok(max + 1)]).toEqual([true, true, false]);
      if (min > 0 || typeof make(0) === "number") expect(ok(min === 0 ? -1 : min - 1)).toBe(false);
    }
  });

  it("never redirects off the site", () => {
    const next = fc
      .array(fc.oneof(fc.constantFrom("/", "\\", "\t", "\n", "\r", " ", "evil.com", "https:", "@", "..", "?", "#"), nasty), { maxLength: 7 })
      .map((p) => `/${p.join("")}`);
    fc.assert(
      fc.property(fc.oneof(next, anyText, anyJson), (raw) => {
        const url = new URL(v.safeRedirectPath(raw), "https://site.test");
        expect(url.origin).toBe("https://site.test");
      }),
      runs(10)
    );
  });

  it("accepts only days that exist", () => {
    const [subscription, sub] = SAMPLES.subscription;
    const [assignment, asg] = SAMPLES.orgAssignment;
    fc.assert(
      fc.property(dayLike, (day) => {
        const accepted = [
          subscription.safeParse({ ...(sub as object), currentPeriodEnd: day }).success,
          assignment.safeParse({ ...(asg as object), dueDate: day }).success,
          translationFiltersFromSearchParams({ from: day }).from !== undefined,
        ];
        expect(accepted).toEqual(Array(3).fill(isRealDay(day)));
      }),
      runs(3)
    );
  });

  it("sorts every pasted invite address into valid or invalid, once", () => {
    const pasted = fc
      .array(fc.oneof(fc.constantFrom("jane@x.org", "JANE@X.ORG", "bob@y.co", "@", "a@b", ",", ";", "\n", " "), anyText), { maxLength: 12 })
      .map((p) => p.join(" "));
    fc.assert(
      fc.property(pasted, (raw) => {
        const { emails, invalid } = v.parseInviteEmails(raw);
        expect(new Set(emails).size).toBe(emails.length);
        expect(emails.every((e) => v.emailSchema.safeParse(e).data === e)).toBe(true);
        expect(emails.length + invalid.length).toBeLessThanOrEqual(raw.split(/[\s,;]+/).filter(Boolean).length);
      }),
      runs()
    );
  });
});
