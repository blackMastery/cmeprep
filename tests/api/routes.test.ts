import { writeSync } from "node:fs";
import ExcelJS from "exceljs";
import fc from "fast-check";
import { afterAll, describe, expect, inject, it } from "vitest";
import { responseIssue, slotSpecs, type NgnContent, type SlotMap } from "@/lib/ngn-core";
import { storableText } from "@/lib/storable-text";
import { anyJson, anyText, damaged, hostileText, nasty, runs } from "../unit/fuzz/support";
import { db, PUBLISHABLE_KEY, supabase, UPLOAD_PREFIX } from "./local-db";
import { SECRET, SECRET_MODEL, type Person } from "./setup";

const { baseUrl, student, stranger, admin, examId, subjectId, questions } = inject("fixtures");
const osce = questions.filter((q) => q.type === "osce");
const NOWHERE = "00000000-0000-4000-8000-000000000000";

type Reply = { status: number; text: string; json: Record<string, unknown> | null; location: string | null };

/** These sessions are valid for the whole run, so if one is refused (a 401, or
 * a page sending it to the login screen) the local auth service has failed: it
 * opens several database connections per lookup and can run out of ports for a
 * minute. The route never ran, and "not a 500" would pass without testing
 * anything, so wait and send it again. */
const SIGNED_IN = new Set([student, stranger, admin].map((p) => p.cookie));
const OUTAGE_WAIT_MS = 5_000;
const OUTAGE_TRIES = 24;
let outageRetries = 0;

async function send(who: Person | null, method: string, path: string, body?: unknown): Promise<Reply> {
  const refused = (r: Reply) =>
    who !== null && SIGNED_IN.has(who.cookie) && (r.status === 401 || /^(https?:\/\/[^/]+)?\/login\b/.test(r.location ?? ""));
  let reply = await sendOnce(who, method, path, body);
  for (let i = 0; i < OUTAGE_TRIES && refused(reply); i++) {
    outageRetries++;
    await new Promise((done) => setTimeout(done, OUTAGE_WAIT_MS));
    reply = await sendOnce(who, method, path, body);
  }
  if (refused(reply)) {
    throw new Error(`${method} ${path}: a valid session was refused for ${(OUTAGE_TRIES * OUTAGE_WAIT_MS) / 1000}s`);
  }
  return reply;
}

// Straight to stderr: vitest can hide console output when everything passes.
afterAll(() => {
  if (outageRetries) writeSync(2, `Re-sent ${outageRetries} times after a valid session was refused (local auth overloaded?)\n`);
});

/** A default run goes at full speed. A long search is held to 24 requests a
 * second, about what the auth container's ports can sustain.
 * They leave in groups, so requests meant to race still go out together. */
const PACED = Number(process.env.FUZZ_RUNS ?? 0) > 200;
const GROUP = 6;
const GROUP_MS = 250;
let nextGroup = 0;
let left = 0;
async function turn() {
  if (!PACED) return;
  if (left === 0) {
    nextGroup = Math.max(Date.now(), nextGroup + GROUP_MS);
    left = GROUP;
  }
  left--;
  const wait = nextGroup - Date.now();
  if (wait > 0) await new Promise((done) => setTimeout(done, wait));
}

async function sendOnce(who: Person | null, method: string, path: string, body?: unknown): Promise<Reply> {
  await turn();
  const raw = body instanceof Uint8Array || typeof body === "string";
  const res = await fetch(baseUrl + path, {
    method,
    redirect: "manual",
    headers: { "content-type": "application/json", ...(who ? { cookie: who.cookie } : {}) },
    body: body === undefined ? undefined : raw ? (body as BodyInit) : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {}
  return { status: res.status, text, json, location: res.headers.get("location") };
}

async function newTest(mode: "exam" | "tutor" | "osce"): Promise<string> {
  const { status, json, text } = await send(student, "POST", "/api/tests", {
    examId, subjectIds: [subjectId], numQuestions: 100, mode, durationMin: 60,
  });
  if (status !== 201) throw new Error(`could not start a ${mode} test: ${status} ${text.slice(0, 300)}`);
  return json!.id as string;
}

/** A refusal is fine; a crash or a non-JSON answer is not. */
function expectHandled(r: Reply, allowed: number[] = []) {
  if (!allowed.includes(r.status)) expect(r.status, r.text.slice(0, 300)).toBeLessThan(500);
  expect(r.json, r.text.slice(0, 300)).not.toBeNull();
}
const expectNoAnswers = (r: Reply) => {
  expect(r.text).not.toContain(SECRET);
  expect(r.text).not.toContain(SECRET_MODEL);
  expect(r.text).not.toMatch(/"(isCorrect|is_correct|correctOptionIds|answerKey|answer_key)"/);
};

/** Anything at all as a request body: broken JSON, bytes, or a valid request
 * with a few fields damaged. */
const bodyLike = (sample: unknown) =>
  fc.oneof(
    { weight: 6, arbitrary: damaged(fc.constant(sample)).map((v) => JSON.stringify(v) ?? "") },
    { weight: 1, arbitrary: anyJson.map((v) => JSON.stringify(v)) },
    { weight: 1, arbitrary: fc.nat(60).map((n) => JSON.stringify(sample).slice(0, n)) },
    { weight: 1, arbitrary: fc.uint8Array({ maxLength: 60 }) },
    { weight: 1, arbitrary: anyText }
  );

const text = "Some ordinary text of a fair length";
/** Every route that reads a body, with a request it would accept. `:test` is a
 * live paper of the matching kind. */
const ROUTES: [method: string, path: string, who: Person, kind: "exam" | "tutor" | "osce", sample: unknown, allowed?: number[]][] = [
  ["POST", "/api/tests", student, "exam", { examId, subjectIds: [subjectId], numQuestions: 5, durationMin: 30, mode: "exam", language: null }],
  ["PATCH", "/api/tests/:test/answers", student, "exam", { answers: [{ questionId: questions[0].id, selectedOptionIds: [questions[0].options[0]], response: null, flagged: true, timeSpentSec: 3 }] }],
  ["POST", "/api/tests/:test/answers", student, "exam", { answers: [{ questionId: questions[0].id, selectedOptionIds: [questions[0].options[0]] }] }],
  ["PATCH", "/api/tests/:test/answers", student, "osce", { answers: [{ questionId: osce[0].id, selectedOptionIds: [], answerText: text }] }],
  ["POST", "/api/tests/:test/reveal", student, "tutor", { questionId: questions[0].id, selectedOptionIds: [questions[0].options[0]], timeSpentSec: 3 }],
  // 502 is this route's own "try again" when the judge's reply is unusable.
  ["POST", "/api/tests/:test/grade", student, "osce", { questionId: osce[0].id, answerText: text }, [502]],
  ["POST", "/api/tests/:test/report-grade", student, "osce", { questionId: osce[0].id, note: text }],
  // 503: translation is switched off for these tests.
  ["POST", "/api/tests/:test/translate", student, "exam", { questionId: questions[0].id, language: "fr" }, [503]],
  ["POST", "/api/question-reports", student, "exam", { questionId: questions[0].id, testId: ":test", category: "wrong_answer", note: text }],
  ["DELETE", "/api/question-reports", student, "exam", { questionId: questions[0].id, testId: ":test" }],
  ["POST", "/api/reviews", student, "exam", { rating: 5, body: `${text}. ${text}. ${text}.`, consent: true }],
  // 503: the tutor service is switched off for these tests.
  ["POST", "/api/tutor/chat", student, "exam", { question: text }, [503]],
  ["POST", "/api/whats-new/seen", student, "exam", { features: [text] }],
  ["POST", "/api/tutor/feedback", student, "exam", { messageId: NOWHERE, rating: "up", note: text }],
  ["POST", "/api/paypal/orders", student, "exam", { planId: NOWHERE, examId }],
  ["POST", "/api/admin/questions-import/preview", admin, "exam", { examId, objectPath: `imports/${NOWHERE}.xlsx`, kind: "standard", autoCreate: true }],
  ["POST", "/api/admin/questions-import/commit", admin, "exam", { examId, objectPath: `imports/${NOWHERE}.xlsx`, fileSha256: "a".repeat(64), fileName: "x.xlsx", kind: "ngn", autoCreate: true }],
];

const papers = new Map<string, Promise<string>>();
const paper = (kind: "exam" | "tutor" | "osce") => {
  if (!papers.has(kind)) papers.set(kind, newTest(kind));
  return papers.get(kind)!;
};

describe("fuzz: request bodies", () => {
  it.each(ROUTES)("%s %s", async (method, path, who, kind, sample, allowed) => {
    const id = await paper(kind);
    const at = path.replace(":test", id);
    const filled = JSON.parse(JSON.stringify(sample).replaceAll(":test", id));
    await fc.assert(
      fc.asyncProperty(bodyLike(filled), async (body) => {
        const reply = await send(who, method, at, body);
        expectHandled(reply, allowed);
        if (kind === "exam") expectNoAnswers(reply);
      }),
      runs(0.2)
    );
  });
});

describe("fuzz: who may call", () => {
  const all = [
    ...ROUTES.map(([method, path, , kind, sample]) => ({ method, path, kind, sample })),
    { method: "POST", path: "/api/tests/:test/submit", kind: "exam" as const, sample: undefined },
  ];

  it("nobody signed out gets past any route", async () => {
    for (const { method, path, kind, sample } of all) {
      const reply = await send(null, method, path.replace(":test", await paper(kind)), sample);
      expect([method, path, reply.status]).toEqual([method, path, 401]);
    }
  });

  it("a damaged session cookie is signed out, not an error", async () => {
    await fc.assert(
      fc.asyncProperty(fc.nat(), fc.constantFrom("", "x", "base64-", "%", "{}"), async (at, junk) => {
        const cut = at % student.cookie.length;
        const cookie = student.cookie.slice(0, cut) + junk;
        const reply = await send({ ...student, cookie }, "GET", "/api/tutor/state");
        expect(reply.status).toBe(401);
      }),
      runs(0.1)
    );
  });

  it("nobody else can touch a student's paper", async () => {
    for (const { method, path, kind, sample } of all.filter((r) => r.path.includes(":test"))) {
      for (const who of [stranger, admin]) {
        const reply = await send(who, method, path.replace(":test", await paper(kind)), sample);
        expect([path, reply.status]).toEqual([path, 404]);
      }
    }
  });

  it("a student can't use the importer or the export", async () => {
    for (const { method, path, sample } of all.filter((r) => r.path.includes("/admin/"))) {
      expect((await send(student, method, path, sample)).status).toBe(403);
    }
    expect((await send(student, "GET", "/api/admin/questions/export")).status).toBe(403);
  });
});

describe("fuzz: ids and query strings", () => {
  const id = fc.oneof(
    fc.constantFrom("..", "%00", "%2e%2e%2f", "null", "1", NOWHERE, NOWHERE.toUpperCase(), `${NOWHERE}'`),
    nasty.map(encodeURIComponentSafely),
    hostileText.map(encodeURIComponentSafely).filter((s) => s !== "")
  );

  it("any id in a path is answered", async () => {
    const paths = fc.constantFrom<[Person, string, string]>(
      [student, "PATCH", "/api/tests/:id/answers"],
      [student, "POST", "/api/tests/:id/answers"],
      [student, "POST", "/api/tests/:id/submit"],
      [student, "GET", "/api/exams/documents/:id"],
      [student, "GET", "/api/cme/certificates/:id"],
      [student, "GET", "/api/guide/images/:id"],
      [admin, "GET", "/api/admin/guide/images/:id"]
    );
    await fc.assert(
      fc.asyncProperty(paths, id, async ([who, method, path], value) => {
        const reply = await send(who, method, path.replace(":id", value), method === "PATCH" ? ROUTES[1][4] : undefined);
        expect(reply.status, reply.text.slice(0, 200)).toBeLessThan(500);
        expect(reply.status).not.toBe(200);
      }),
      runs(0.5)
    );
  });

  it("any export filter is answered", async () => {
    const value = fc.oneof(nasty, hostileText, fc.constantFrom("mcq_single", "easy", "true", NOWHERE, "a,b", "(x)", '"', "%", "\\"));
    const filters = fc.record(
      { q: value, exam: value, specialty: value, subject: value, difficulty: value, type: value, published: value, page: value },
      { requiredKeys: [] }
    );
    await fc.assert(
      fc.asyncProperty(filters, async (f) => {
        // Searches for a word only the fixtures have when no subject narrows
        // it, so a run never exports the whole local bank.
        const query = new URLSearchParams(Object.entries({ q: "fuzz", ...f, ...(f.q ? { subject: subjectId } : {}) }));
        const reply = await send(admin, "GET", `/api/admin/questions/export?${query}`);
        expect(reply.status, reply.text.slice(-300)).toBeLessThan(500);
      }),
      runs(0.3)
    );
  });

  it("any unsubscribe link is answered, and stays on the site", async () => {
    const part = fc.oneof(anyText, fc.constantFrom(NOWHERE, "weekly_digest", "assignments"));
    await fc.assert(
      fc.asyncProperty(part, part, fc.constantFrom("GET", "POST"), async (token, category, method) => {
        const reply = await send(null, method, `/api/unsubscribe?${new URLSearchParams({ token, category })}`);
        expect(reply.status).toBeLessThan(500);
        if (reply.location) expect(["localhost", "127.0.0.1"]).toContain(new URL(reply.location, baseUrl).hostname);
      }),
      runs(0.3)
    );
  });
});

describe("fuzz: sitting a test", () => {
  type Stored = { question_id: string; selected_option_ids: string[]; response: SlotMap | null; answer_text: string | null; flagged: boolean };
  const stored = async (testId: string) =>
    new Map((await db<Stored[]>("GET", `test_answers?select=*&test_id=eq.${testId}`)).map((r) => [r.question_id, r]));

  it("autosave stores every OSCE answer in the batch, whatever was typed", async () => {
    const id = await newTest("osce");
    const linked = await db<{ question_id: string }[]>("GET", `test_questions?select=question_id&test_id=eq.${id}`);
    const answers = fc.tuple(...linked.map(() => anyText.filter((s) => s.length <= 3000)));
    await fc.assert(
      fc.asyncProperty(answers, async (typed) => {
        const batch = linked.map((l, i) => ({ questionId: l.question_id, selectedOptionIds: [], answerText: typed[i] }));
        const reply = await send(student, "PATCH", `/api/tests/${id}/answers`, { answers: batch });
        expect(reply.status, reply.text).toBe(200);
        const rows = await stored(id);
        for (const [i, l] of linked.entries()) {
          expect(rows.get(l.question_id)?.answer_text).toBe(storableText(typed[i]));
        }
      }),
      runs(0.3)
    );
  });

  it("autosave takes the last of two answers to one question", async () => {
    const id = await newTest("exam");
    const [{ id: questionId, options }] = questions;
    const answers = [options[0], options[1]].map((o) => ({ questionId, selectedOptionIds: [o] }));
    expect((await send(student, "PATCH", `/api/tests/${id}/answers`, { answers })).status).toBe(200);
    expect((await stored(id)).get(questionId)?.selected_option_ids).toEqual([options[1]]);
  });

  it("autosave keeps the good answers beside a refused one, and gives nothing away", async () => {
    const id = await newTest("exam");
    const contents = new Map(
      (await db<{ question_id: string; content: NgnContent }[]>("GET", `question_ngn?select=question_id,content&question_id=in.(${questions.map((q) => q.id).join(",")})`))
        .map((r) => [r.question_id, r.content])
    );
    const mcq = questions[0];
    const cases = fc.constantFrom(...contents.keys()).chain((questionId) => {
      const specs = slotSpecs(contents.get(questionId)!);
      const pick = fc.constantFrom(...specs.flatMap((s) => s.choiceIds), "12.5", "1,5", "nope");
      return fc
        .array(fc.tuple(fc.constantFrom(...specs.map((s) => s.id), "constructor"), fc.array(pick, { maxLength: 4 })), { maxLength: 5 })
        .map((slots) => ({ questionId, response: Object.fromEntries(slots) as SlotMap }));
    });
    await fc.assert(
      fc.asyncProperty(cases, fc.subarray(mcq.options), fc.boolean(), async (ngn, selected, flagged) => {
        const before = (await stored(id)).get(ngn.questionId)?.response ?? null;
        const reply = await send(student, "PATCH", `/api/tests/${id}/answers`, {
          answers: [
            { questionId: ngn.questionId, selectedOptionIds: [], response: ngn.response },
            { questionId: mcq.id, selectedOptionIds: selected, flagged },
          ],
        });
        const legal = responseIssue(contents.get(ngn.questionId)!, ngn.response) === null;
        expect(reply.status).toBe(legal ? 200 : 400);
        expectNoAnswers(reply);
        const rows = await stored(id);
        expect(rows.get(mcq.id)).toMatchObject({ selected_option_ids: selected, flagged });
        expect(rows.get(ngn.questionId)?.response ?? null).toEqual(legal ? ngn.response : before);
      }),
      runs(0.4)
    );

    const page = await send(student, "GET", `/tests/${id}/take`);
    expect(page.status).toBe(200);
    expect(page.text).toContain("Fuzz question number");
    expect(page.text).not.toContain(SECRET);

    // Submitting twice at once must give one score, in range.
    const [a, b] = await Promise.all([1, 2].map(() => send(student, "POST", `/api/tests/${id}/submit`)));
    expect([a.status, b.status]).toEqual([200, 200]);
    const [test] = await db<{ score: number; total_questions: number }[]>("GET", `tests?select=score,total_questions&id=eq.${id}`);
    expect(test.score).toBeGreaterThanOrEqual(0);
    expect(test.score).toBeLessThanOrEqual(100);
    const attempts = await db<{ question_id: string }[]>("GET", `attempts?select=question_id&test_id=eq.${id}`);
    expect(new Set(attempts.map((r) => r.question_id)).size).toBe(attempts.length);
    expect((await send(student, "GET", `/tests/${id}/results`)).status).toBe(200);
    expect((await send(student, "PATCH", `/api/tests/${id}/answers`, { answers: [{ questionId: mcq.id, selectedOptionIds: [] }] })).status).toBe(409);
  });

  it("a tutor answer is locked once, even when two arrive together", async () => {
    const mcqs = questions.filter((q) => q.options.length > 0);
    await fc.assert(
      fc.asyncProperty(fc.constantFrom(...mcqs), fc.nat(3), fc.nat(3), async (q, first, second) => {
        const id = await newTest("tutor");
        const [a, b] = await Promise.all(
          [first, second].map((n) =>
            send(student, "POST", `/api/tests/${id}/reveal`, { questionId: q.id, selectedOptionIds: [q.options[n]] })
          )
        );
        expect([a.status, b.status]).toEqual([200, 200]);
        expect([a.json!.alreadyRevealed, b.json!.alreadyRevealed].sort()).toEqual([false, true]);
        expect(b.json!.selectedOptionIds).toEqual(a.json!.selectedOptionIds);
        expect(b.json!.isCorrect).toBe(a.json!.isCorrect);
        // Changing the answer afterwards must not change the stored one.
        await send(student, "PATCH", `/api/tests/${id}/answers`, { answers: [{ questionId: q.id, selectedOptionIds: q.correct }] });
        expect((await stored(id)).get(q.id)?.selected_option_ids).toEqual(a.json!.selectedOptionIds);
      }),
      runs(0.1)
    );
  });

  it("an OSCE answer is graded, or kept for another try", async () => {
    const id = await newTest("osce");
    const linked = await db<{ question_id: string }[]>("GET", `test_questions?select=question_id&test_id=eq.${id}`);
    const typed = ["Give naloxone\u0000 and support breathing", "I would wait and see how it goes", "GARBLED reply from the judge please"];
    const replies = [];
    for (const [i, answerText] of typed.entries()) {
      replies.push(await send(student, "POST", `/api/tests/${id}/grade`, { questionId: linked[i].question_id, answerText }));
    }
    expect(replies.map((r) => [r.status, r.json?.isCorrect])).toEqual([[200, true], [200, false], [502, undefined]]);
    expect(replies[2].text).not.toContain(SECRET_MODEL);
    expect((await stored(id)).get(linked[2].question_id)?.answer_text).toBe(typed[2]);
  });
});

describe("fuzz: the database's own API", () => {
  /** What a student could ask Supabase for directly, skipping the app. */
  const HIDDEN = [
    "questions?select=explanation",
    "questions?select=*",
    "question_options?select=*",
    "question_options_public?select=is_correct",
    "question_ngn?select=*",
    "question_ngn_keys?select=*",
    "question_model_answers?select=*",
    "case_exhibits?select=*",
    "exam_documents?select=*",
    "exam_guide_versions?select=*",
    "exam_guide_status?select=*",
    "feature_views?select=*",
    "free_guides?select=*",
    "free_guide_versions?select=*",
    "free_guide_status?select=*",
    "question_reports?select=*",
    "site_reviews?select=*",
    "email_outbox?select=*",
    "user_emails?select=*",
  ];

  it.each(HIDDEN)("refuses %s", async (path) => {
    for (const token of [student.token, PUBLISHABLE_KEY]) {
      const { status, data } = await supabase("GET", `/rest/v1/${path}`, undefined, { key: PUBLISHABLE_KEY, token });
      const nothing = status >= 400 || (Array.isArray(data) && data.length === 0);
      expect(nothing, `${status} ${JSON.stringify(data).slice(0, 200)}`).toBe(true);
    }
  });

  it("hides an exam that is not for sale from everyone who doesn't hold it", async () => {
    // The fixture exam is not for sale; only the student has a subscription.
    const paths = [`exams?select=id&id=eq.${examId}`, `subjects?select=id&id=eq.${subjectId}`, `questions?select=id&subject_id=eq.${subjectId}`];
    for (const path of paths) {
      const as = (who: Person) => supabase("GET", `/rest/v1/${path}`, undefined, { key: PUBLISHABLE_KEY, token: who.token });
      expect((await as(stranger)).data, path).toEqual([]);
      expect((await as(student)).data, path).not.toEqual([]);
    }
  });

  it("shows nobody else's papers, and lets nobody change their own", async () => {
    const id = await paper("exam");
    const as = (who: Person, method: string, path: string, body?: unknown) =>
      supabase(method, `/rest/v1/${path}`, body, { key: PUBLISHABLE_KEY, token: who.token });
    for (const table of ["tests?id", "test_answers?test_id", "test_questions?test_id", "attempts?test_id"]) {
      const { data } = await as(stranger, "GET", `${table}=eq.${id}`);
      expect(Array.isArray(data) ? data : []).toEqual([]);
    }
    await as(student, "PATCH", `tests?id=eq.${id}`, { score: 100, status: "submitted" });
    await as(stranger, "PATCH", `profiles?id=eq.${stranger.id}`, { role: "admin" });
    await as(stranger, "PATCH", `profiles?id=eq.${stranger.id}`, { trials_limit: 999 });
    const [test] = await db<{ status: string; score: number | null }[]>("GET", `tests?select=status,score&id=eq.${id}`);
    expect(test).toEqual({ status: "in_progress", score: null });
    const [profile] = await db<{ role: string; trials_limit: number }[]>("GET", `profiles?select=role,trials_limit&id=eq.${stranger.id}`);
    expect(profile.role).toBe("trial");
    expect(profile.trials_limit).toBeLessThan(999);
  });
});

describe("fuzz: importing a workbook", () => {
  it("imports text that Excel encodes as unstorable characters", async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Questions");
    ws.addRow(["Specialty", "Subject", "Stem", "Explanation", "Option A", "Option B", "Correct"]);
    ws.addRow(["Fuzz", "Fuzz", "Imported_x0000_ fuzz question stem", "Long enough_xD800_ explanation", "First", "Second", "A"]);
    const bytes = new Uint8Array((await wb.xlsx.writeBuffer()) as unknown as Uint8Array);
    const objectPath = `imports/${UPLOAD_PREFIX}-0000-4000-8000-000000000001.xlsx`;
    const type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    const up = await supabase("POST", `/storage/v1/object/question-imports/${objectPath}`, bytes, { type });
    expect(up.status, JSON.stringify(up.data)).toBe(200);

    const request = { examId, objectPath, kind: "standard", autoCreate: false };
    const preview = await send(admin, "POST", "/api/admin/questions-import/preview", request);
    expect(preview.status, preview.text).toBe(200);
    const fileSha256 = /"fileSha256":"([a-f0-9]{64})"/.exec(preview.text)?.[1];
    const commit = await send(admin, "POST", "/api/admin/questions-import/commit", { ...request, fileSha256, fileName: "fuzz.xlsx" });
    expect(commit.status, commit.text).toBe(200);
    const rows = await db<{ stem: string }[]>("GET", `questions?select=stem&subject_id=eq.${subjectId}&stem=like.Imported*`);
    expect(rows.map((r) => r.stem)).toEqual(["Imported fuzz question stem"]);
  });
});

/** encodeURIComponent throws on half a surrogate pair. */
function encodeURIComponentSafely(s: string): string {
  return encodeURIComponent(s.toWellFormed());
}
