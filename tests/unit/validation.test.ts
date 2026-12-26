import { describe, expect, it } from "vitest";
import {
  createPaypalOrderSchema,
  createTestSchema,
  emailSchema,
  fullNameSchema,
  oauthProviderSchema,
  orgAssignmentSchema,
  orgDepartmentNameSchema,
  orgExamDateSchema,
  sittingDateSchema,
  parseFeatureLines,
  parseInviteEmails,
  passwordSchema,
  planSchema,
  safeRedirectPath,
  saveAnswersSchema,
  siteReviewSchema,
  subscriptionSchema,
  trialsLimitSchema,
  userRoleSchema,
  revealAnswerSchema,
} from "@/lib/validation";

// Matches the fixed-value ids used in supabase/seed.sql. These are valid
// Postgres uuids but are NOT RFC-compliant v4 values, which is exactly the
// case that must keep working.
const SEED_SUBJECT = "11111111-1111-1111-1111-111111111111";
const SEED_EXAM = "e0000000-0000-0000-0000-000000000001";
const V4 = "9f1c2b3e-7a4d-4c8b-9e2f-1a2b3c4d5e6f";

describe("createTestSchema", () => {
  const valid = {
    examId: "e0000000-0000-0000-0000-000000000001",
    subjectIds: [SEED_SUBJECT],
    difficulty: "mixed",
    numQuestions: 10,
    durationMin: 15,
  };

  it("requires an exam id", () => {
    expect(
      createTestSchema.safeParse({ ...valid, examId: undefined }).success
    ).toBe(false);
  });

  it("accepts seed-style uuids that are not RFC v4", () => {
    expect(createTestSchema.safeParse(valid).success).toBe(true);
  });

  it("accepts standard v4 uuids", () => {
    expect(
      createTestSchema.safeParse({ ...valid, subjectIds: [V4] }).success
    ).toBe(true);
  });

  it("rejects a non-uuid string", () => {
    expect(
      createTestSchema.safeParse({ ...valid, subjectIds: ["not-a-uuid"] })
        .success
    ).toBe(false);
  });

  it("requires at least one subject", () => {
    expect(
      createTestSchema.safeParse({ ...valid, subjectIds: [] }).success
    ).toBe(false);
  });

  it("rejects out-of-range question counts", () => {
    expect(
      createTestSchema.safeParse({ ...valid, numQuestions: 1 }).success
    ).toBe(false);
    expect(
      createTestSchema.safeParse({ ...valid, numQuestions: 500 }).success
    ).toBe(false);
  });

  it("rejects an unreasonable duration", () => {
    expect(
      createTestSchema.safeParse({ ...valid, durationMin: 1000 }).success
    ).toBe(false);
  });

  it("defaults mode to exam", () => {
    const result = createTestSchema.safeParse(valid);
    expect(result.success && result.data.mode).toBe("exam");
  });

  it("requires a duration for exam mode", () => {
    expect(
      createTestSchema.safeParse({ ...valid, durationMin: undefined }).success
    ).toBe(false);
    expect(
      createTestSchema.safeParse({
        ...valid,
        mode: "exam",
        durationMin: undefined,
      }).success
    ).toBe(false);
  });

  it("accepts tutor mode without a duration (untimed)", () => {
    expect(
      createTestSchema.safeParse({
        ...valid,
        mode: "tutor",
        durationMin: undefined,
      }).success
    ).toBe(true);
  });

  it("tolerates a stray duration on a tutor request", () => {
    // Ignored server-side; older clients must not be locked out for sending it.
    expect(
      createTestSchema.safeParse({ ...valid, mode: "tutor" }).success
    ).toBe(true);
  });

  it("rejects an unknown mode", () => {
    expect(
      createTestSchema.safeParse({ ...valid, mode: "practice" }).success
    ).toBe(false);
  });
});

describe("saveAnswersSchema", () => {
  it("accepts a batch of answers", () => {
    const result = saveAnswersSchema.safeParse({
      answers: [
        { questionId: SEED_SUBJECT, selectedOptionIds: [V4], flagged: true },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("accepts an empty selection (a cleared answer)", () => {
    expect(
      saveAnswersSchema.safeParse({
        answers: [{ questionId: V4, selectedOptionIds: [] }],
      }).success
    ).toBe(true);
  });

  it("rejects an empty batch", () => {
    expect(saveAnswersSchema.safeParse({ answers: [] }).success).toBe(false);
  });
});

describe("admin user & subscription schemas", () => {
  it("userRoleSchema accepts known roles and rejects unknown", () => {
    expect(userRoleSchema.safeParse("student").success).toBe(true);
    expect(userRoleSchema.safeParse("superadmin").success).toBe(false);
  });

  it("trialsLimitSchema coerces strings and enforces 0-1000 integers", () => {
    expect(trialsLimitSchema.safeParse("0").success).toBe(true);
    expect(trialsLimitSchema.safeParse("1000").success).toBe(true);
    expect(trialsLimitSchema.safeParse("1001").success).toBe(false);
    expect(trialsLimitSchema.safeParse("-1").success).toBe(false);
    expect(trialsLimitSchema.safeParse("2.5").success).toBe(false);
    // The documented footgun: "" coerces to 0 — actions must reject empty
    // input BEFORE parsing. This pins the behavior the guard exists for.
    expect(trialsLimitSchema.safeParse("").success).toBe(true);
  });

  it("subscriptionSchema accepts preset and custom plans with a valid date", () => {
    const base = {
      planId: null,
      examId: SEED_EXAM,
      status: "active",
      currentPeriodEnd: "2026-08-21",
    };
    expect(
      subscriptionSchema.safeParse({ plan: "1 month", ...base }).success
    ).toBe(true);
    expect(
      subscriptionSchema.safeParse({ plan: "Scholarship 6 months", ...base })
        .success
    ).toBe(true);
  });

  it("subscriptionSchema treats a null exam as the all-access grant", () => {
    const base = { plan: "1 month", planId: null, status: "active" as const };
    expect(
      subscriptionSchema.safeParse({
        ...base,
        examId: null,
        currentPeriodEnd: "2026-08-21",
      }).success
    ).toBe(true);

    // "" must be mapped to null by the action BEFORE parsing — if it ever
    // reaches the schema that is a bug, so it has to fail loudly.
    expect(
      subscriptionSchema.safeParse({
        ...base,
        examId: "",
        currentPeriodEnd: "2026-08-21",
      }).success
    ).toBe(false);
  });

  it("subscriptionSchema rejects short plans, bad statuses and bad dates", () => {
    const base = {
      planId: null,
      examId: SEED_EXAM,
      status: "active",
      currentPeriodEnd: "2026-08-21",
    };
    expect(subscriptionSchema.safeParse({ plan: "x", ...base }).success).toBe(
      false
    );
    expect(
      subscriptionSchema.safeParse({
        ...base,
        plan: "1 month",
        status: "paused",
      }).success
    ).toBe(false);
    expect(
      subscriptionSchema.safeParse({
        ...base,
        plan: "1 month",
        currentPeriodEnd: "2026-13-40",
      }).success
    ).toBe(false);
    expect(
      subscriptionSchema.safeParse({
        ...base,
        plan: "1 month",
        currentPeriodEnd: "next tuesday",
      }).success
    ).toBe(false);
  });
});

describe("createPaypalOrderSchema", () => {
  it("requires both a plan and an exam", () => {
    expect(
      createPaypalOrderSchema.safeParse({ planId: V4, examId: SEED_EXAM })
        .success
    ).toBe(true);
    // All-access is no longer purchasable — the exam is mandatory.
    expect(createPaypalOrderSchema.safeParse({ planId: V4 }).success).toBe(
      false
    );
    expect(
      createPaypalOrderSchema.safeParse({ planId: V4, examId: null }).success
    ).toBe(false);
  });

  it("accepts the seed exam id, which is not RFC v4", () => {
    // Guards the z.guid() vs z.uuid() choice: z.uuid() rejects this id.
    expect(
      createPaypalOrderSchema.safeParse({ planId: V4, examId: SEED_EXAM })
        .success
    ).toBe(true);
  });

  it("rejects a non-uuid exam id", () => {
    expect(
      createPaypalOrderSchema.safeParse({ planId: V4, examId: "camc" }).success
    ).toBe(false);
  });
});

describe("planSchema", () => {
  const valid = {
    name: "6 months",
    priceDollars: "360",
    period: "six months access",
    description: "The long run-up.",
    durationMonths: "6",
    features: ["Everything in 3 months", "Half a year of access"],
  };

  it("accepts a full plan and coerces dollar strings", () => {
    const parsed = planSchema.safeParse(valid);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.priceDollars).toBe(360);
      expect(parsed.data.durationMonths).toBe(6);
    }
  });

  it("accepts a free tier (price 0, null duration, empty description)", () => {
    expect(
      planSchema.safeParse({
        ...valid,
        priceDollars: "0",
        durationMonths: null,
        description: "",
      }).success
    ).toBe(true);
  });

  it("rejects short names, negative prices and out-of-range durations", () => {
    expect(planSchema.safeParse({ ...valid, name: "x" }).success).toBe(false);
    expect(
      planSchema.safeParse({ ...valid, priceDollars: "-1" }).success
    ).toBe(false);
    expect(
      planSchema.safeParse({ ...valid, durationMonths: "0" }).success
    ).toBe(false);
    expect(
      planSchema.safeParse({ ...valid, durationMonths: "37" }).success
    ).toBe(false);
  });

  it("caps features at eight lines of eighty characters", () => {
    expect(
      planSchema.safeParse({
        ...valid,
        features: Array.from({ length: 9 }, (_, i) => `Feature ${i}`),
      }).success
    ).toBe(false);
    expect(
      planSchema.safeParse({ ...valid, features: ["y".repeat(81)] }).success
    ).toBe(false);
  });
});

describe("parseFeatureLines", () => {
  it("splits lines, trims, and drops empties", () => {
    expect(parseFeatureLines("  One \n\n Two\r\n   \nThree  ")).toEqual([
      "One",
      "Two",
      "Three",
    ]);
    expect(parseFeatureLines("")).toEqual([]);
  });
});

describe("emailSchema", () => {
  it("trims and lower-cases so logins are case-insensitive", () => {
    expect(emailSchema.parse("  Doctor.Test@Example.COM  ")).toBe(
      "doctor.test@example.com"
    );
  });

  it("rejects malformed addresses", () => {
    for (const bad of ["", "not-an-email", "nope@", "@example.com", "a b@c.com"]) {
      expect(emailSchema.safeParse(bad).success).toBe(false);
    }
  });
});

describe("passwordSchema", () => {
  it("requires eight characters", () => {
    expect(passwordSchema.safeParse("1234567").success).toBe(false);
    expect(passwordSchema.safeParse("12345678").success).toBe(true);
  });

  it("does not trim — leading and trailing spaces are part of the secret", () => {
    expect(passwordSchema.parse("  spaced  ")).toBe("  spaced  ");
  });
});

describe("fullNameSchema", () => {
  it("trims and enforces a sane length", () => {
    expect(fullNameSchema.parse("  Dr. Anita Persaud  ")).toBe(
      "Dr. Anita Persaud"
    );
    expect(fullNameSchema.safeParse("A").success).toBe(false);
    expect(fullNameSchema.safeParse("x".repeat(121)).success).toBe(false);
  });
});

describe("oauthProviderSchema", () => {
  it("accepts the enabled providers", () => {
    expect(oauthProviderSchema.parse("google")).toBe("google");
  });

  it("rejects anything else — the action trusts this whitelist", () => {
    // linkedin_oidc belongs here while LinkedIn is disabled in config.toml:
    // accepting a provider the project does not have enabled just moves the
    // failure from this schema to an opaque redirect error at Supabase.
    for (const bad of ["github", "linkedin", "linkedin_oidc", "", null, undefined]) {
      expect(oauthProviderSchema.safeParse(bad).success).toBe(false);
    }
  });
});

describe("safeRedirectPath", () => {
  it("keeps ordinary in-app destinations", () => {
    expect(safeRedirectPath("/checkout/abc?exam=1")).toBe("/checkout/abc?exam=1");
    expect(safeRedirectPath("/dashboard")).toBe("/dashboard");
  });

  it("rejects protocol-relative targets that walk off the site", () => {
    // The whole point: these all pass a bare startsWith("/") check.
    expect(safeRedirectPath("//evil.com")).toBe("/dashboard");
    expect(safeRedirectPath("//evil.com/path")).toBe("/dashboard");
    expect(safeRedirectPath("/\\evil.com")).toBe("/dashboard");
  });

  it("rejects absolute urls and junk", () => {
    expect(safeRedirectPath("https://evil.com")).toBe("/dashboard");
    expect(safeRedirectPath("javascript:alert(1)")).toBe("/dashboard");
    expect(safeRedirectPath("dashboard")).toBe("/dashboard");
    expect(safeRedirectPath("")).toBe("/dashboard");
    expect(safeRedirectPath(null)).toBe("/dashboard");
    expect(safeRedirectPath(undefined)).toBe("/dashboard");
  });

  it("honours a custom fallback", () => {
    expect(safeRedirectPath("//evil.com", "/login")).toBe("/login");
  });
});

describe("orgDepartmentNameSchema", () => {
  it("trims and enforces the 2–80 bounds of the check constraint", () => {
    expect(orgDepartmentNameSchema.parse("  ER  ")).toBe("ER");
    expect(orgDepartmentNameSchema.safeParse("E").success).toBe(false);
    expect(orgDepartmentNameSchema.safeParse("x".repeat(81)).success).toBe(false);
    expect(orgDepartmentNameSchema.safeParse("x".repeat(80)).success).toBe(true);
  });
});

describe("orgAssignmentSchema audiences", () => {
  const base = {
    title: "Weekly ER drill",
    examId: SEED_EXAM,
    subjectIds: [SEED_SUBJECT],
    numQuestions: 10,
    durationMin: 20,
    dueDate: "2026-09-01",
  };

  it("accepts a department audience with and without an id", () => {
    // The department-requires-id rule lives in the action, not the schema.
    expect(
      orgAssignmentSchema.safeParse({ ...base, audience: "department" }).success
    ).toBe(true);
    const parsed = orgAssignmentSchema.safeParse({
      ...base,
      audience: "department",
      departmentId: V4,
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.departmentId).toBe(V4);
  });

  it("rejects a malformed department id and unknown audiences", () => {
    expect(
      orgAssignmentSchema.safeParse({
        ...base,
        audience: "department",
        departmentId: "not-a-uuid",
      }).success
    ).toBe(false);
    expect(
      orgAssignmentSchema.safeParse({ ...base, audience: "team" }).success
    ).toBe(false);
  });

  it("defaults mode to exam and requires its duration", () => {
    const parsed = orgAssignmentSchema.safeParse({ ...base, audience: "all" });
    expect(parsed.success && parsed.data.mode).toBe("exam");
    expect(
      orgAssignmentSchema.safeParse({
        ...base,
        audience: "all",
        durationMin: undefined,
      }).success
    ).toBe(false);
  });

  it("accepts a tutor prescription without a duration", () => {
    expect(
      orgAssignmentSchema.safeParse({
        ...base,
        audience: "all",
        mode: "tutor",
        durationMin: undefined,
      }).success
    ).toBe(true);
  });
});

describe("sitting date schemas", () => {
  it("accepts an ISO date and rejects other formats", () => {
    expect(sittingDateSchema.safeParse("2027-03-01").success).toBe(true);
    expect(sittingDateSchema.safeParse("03/01/2027").success).toBe(false);
    expect(sittingDateSchema.safeParse("2027-3-1").success).toBe(false);
    expect(sittingDateSchema.safeParse("").success).toBe(false);
  });

  it("rejects far-future and ancient dates", () => {
    expect(sittingDateSchema.safeParse("2099-01-01").success).toBe(false);
    expect(sittingDateSchema.safeParse("2019-12-31").success).toBe(false);
  });

  it("orgExamDateSchema allows null to clear the date", () => {
    const parsed = orgExamDateSchema.safeParse({
      examId: SEED_EXAM,
      sittingOn: null,
    });
    expect(parsed.success && parsed.data.sittingOn).toBeNull();
    expect(
      orgExamDateSchema.safeParse({ examId: "nope", sittingOn: null }).success
    ).toBe(false);
  });
});

describe("parseInviteEmails", () => {
  it("splits on newlines, commas, semicolons and spaces", () => {
    expect(
      parseInviteEmails("a@x.org, b@x.org;c@x.org\nd@x.org e@x.org").emails
    ).toEqual(["a@x.org", "b@x.org", "c@x.org", "d@x.org", "e@x.org"]);
  });

  it("dedupes case-insensitively — the column is citext", () => {
    const { emails } = parseInviteEmails("Jane@X.org jane@x.org");
    expect(emails).toEqual(["jane@x.org"]);
  });

  it("reports invalid tokens instead of dropping them silently", () => {
    const { emails, invalid } = parseInviteEmails("a@x.org not-an-email");
    expect(emails).toEqual(["a@x.org"]);
    expect(invalid).toEqual(["not-an-email"]);
  });

  it("returns nothing for an empty paste", () => {
    expect(parseInviteEmails("  \n ")).toEqual({ emails: [], invalid: [] });
  });
});

describe("siteReviewSchema", () => {
  const body = "x".repeat(60);

  it("accepts a well-formed review", () => {
    const parsed = siteReviewSchema.safeParse({ rating: 5, body, consent: true });
    expect(parsed.success).toBe(true);
  });

  it("bounds the rating to the five stars the form offers", () => {
    for (const rating of [0, 6, 2.5, -1]) {
      expect(
        siteReviewSchema.safeParse({ rating, body, consent: true }).success
      ).toBe(false);
    }
    for (const rating of [1, 5]) {
      expect(
        siteReviewSchema.safeParse({ rating, body, consent: true }).success
      ).toBe(true);
    }
  });

  it("treats a missing or unticked licence as not a review", () => {
    // z.literal(true), not z.boolean(): the route never has to remember to
    // check consent, because an unticked box cannot parse.
    expect(siteReviewSchema.safeParse({ rating: 5, body }).success).toBe(false);
    expect(
      siteReviewSchema.safeParse({ rating: 5, body, consent: false }).success
    ).toBe(false);
  });

  it("enforces the body length through reviewBodyIssue", () => {
    expect(
      siteReviewSchema.safeParse({
        rating: 5,
        body: "x".repeat(39),
        consent: true,
      }).success
    ).toBe(false);
    expect(
      siteReviewSchema.safeParse({
        rating: 5,
        body: "x".repeat(1001),
        consent: true,
      }).success
    ).toBe(false);
  });

  it("measures the body after trimming, so padding cannot buy length", () => {
    const padded = `${" ".repeat(50)}too short${" ".repeat(50)}`;
    expect(
      siteReviewSchema.safeParse({ rating: 5, body: padded, consent: true })
        .success
    ).toBe(false);
  });
});

describe("NGN responses", () => {
  const questionId = "11111111-1111-1111-1111-111111111111";
  const optionId = "22222222-2222-2222-2222-222222222222";

  it("reveal takes exactly one of a response or a selection", () => {
    const ok = (body: object) => revealAnswerSchema.safeParse({ questionId, ...body }).success;
    expect(ok({ response: { r1: ["c1"] } })).toBe(true);
    expect(ok({ selectedOptionIds: [optionId] })).toBe(true);
    expect(ok({})).toBe(false);
    expect(ok({ response: { r1: ["c1"] }, selectedOptionIds: [optionId] })).toBe(false);
  });

  it("reveal refuses a blank response, which autosave accepts", () => {
    expect(revealAnswerSchema.safeParse({ questionId, response: { r1: [] } }).success).toBe(false);
    for (const response of [{}, { r1: [] }, null]) {
      expect(
        saveAnswersSchema.safeParse({
          answers: [{ questionId, selectedOptionIds: [], response }],
        }).success
      ).toBe(true);
    }
  });

  it("caps slots at 20 and picks at 30", () => {
    const ok = (response: object) =>
      saveAnswersSchema.safeParse({
        answers: [{ questionId, selectedOptionIds: [], response }],
      }).success;
    const slots = (n: number) =>
      Object.fromEntries(Array.from({ length: n }, (_, i) => [`s${i}`, ["c1"]]));
    expect(ok(slots(20))).toBe(true);
    expect(ok(slots(21))).toBe(false);
    expect(ok({ s1: Array(30).fill("c1") })).toBe(true);
    expect(ok({ s1: Array(31).fill("c1") })).toBe(false);
  });
});

describe("safeRedirectPath and characters browsers drop", () => {
  it.each(["/\t/evil.com", "/\n/evil.com", "/\r\\evil.com", "/\n\n/"])("refuses %j", (next) => {
    expect(safeRedirectPath(next)).toBe("/dashboard");
  });
});

describe("text the database can't store", () => {
  const questionId = "11111111-1111-1111-1111-111111111111";

  it("is removed, so one answer can't fail the whole autosave batch", () => {
    const parsed = saveAnswersSchema.parse({
      answers: [{ questionId, selectedOptionIds: [], answerText: "Naloxone\u0000 IV\ud800 😀" }],
    });
    expect(parsed.answers[0].answerText).toBe("Naloxone IV 😀");
  });

  it("doesn't count towards the minimum length", () => {
    expect(fullNameSchema.safeParse("J\u0000").success).toBe(false);
  });

  it("never alters a password", () => {
    expect(passwordSchema.parse("secret\u0000pw")).toBe("secret\u0000pw");
  });
});

describe("days that don't exist", () => {
  it("are refused as an end date", () => {
    const end = (currentPeriodEnd: string) =>
      subscriptionSchema.safeParse({
        plan: "Annual", planId: null, examId: null, status: "active", currentPeriodEnd,
      }).success;
    expect(end("2027-02-30")).toBe(false);
    expect(end("2028-02-29")).toBe(true);
  });
});
