import { spawn, type ChildProcess } from "node:child_process";
import { openSync, readFileSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import { createChunks } from "@supabase/ssr";
import fc from "fast-check";
import type { TestProject } from "vitest/node";
import { NGN_FORMATS } from "@/lib/ngn-core";
import { ngnItem } from "../unit/fuzz/support";
import { db, fixtureEmail, fixtureName, PUBLISHABLE_KEY, removeFixtures, supabase, SUPABASE_URL } from "./local-db";

/** Text a student must never see before an answer is locked in. */
export const SECRET = "SECRET-EXPLANATION";
export const SECRET_MODEL = "SECRET-MODEL-ANSWER";

export type Person = { id: string; cookie: string; token: string };
export type Fixtures = {
  baseUrl: string;
  /** Subscribed to the exam. */
  student: Person;
  /** On the free trial. */
  stranger: Person;
  admin: Person;
  examId: string;
  subjectId: string;
  questions: { id: string; type: string; options: string[]; correct: string[] }[];
};

declare module "vitest" {
  export interface ProvidedContext {
    fixtures: Fixtures;
  }
}

async function makePerson(name: string, role: string): Promise<Person> {
  const email = fixtureEmail(name);
  const password = `pw-${crypto.randomUUID()}`;
  const made = await supabase<{ id: string }>("POST", "/auth/v1/admin/users", { email, password, email_confirm: true });
  if (made.status >= 300) throw new Error(`Could not create ${name}: ${JSON.stringify(made.data)}`);
  await db("PATCH", `profiles?id=eq.${made.data.id}`, { role, full_name: `Fuzz ${name}` });
  const session = await supabase<{ access_token: string }>(
    "POST",
    "/auth/v1/token?grant_type=password",
    { email, password },
    { key: PUBLISHABLE_KEY }
  );
  if (session.status >= 300) throw new Error(`Could not sign in ${name}: ${JSON.stringify(session.data)}`);
  // The cookie @supabase/ssr writes in the browser.
  const value = `base64-${Buffer.from(JSON.stringify(session.data)).toString("base64url")}`;
  const cookie = createChunks(`sb-${new URL(SUPABASE_URL).hostname.split(".")[0]}-auth-token`, value)
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
  return { id: made.data.id, cookie, token: session.data.access_token };
}

async function makeQuestions(subjectId: string): Promise<Fixtures["questions"]> {
  const base = { subject_id: subjectId, difficulty: "medium", is_published: true };
  const wanted = [
    ...["mcq_single", "mcq_single", "mcq_multi", "mcq_multi"].map((type) => ({ type, item: null })),
    ...NGN_FORMATS.map((format) => ({
      type: "ngn",
      item: fc.sample(ngnItem.filter((i) => i.content.format === format), { seed: 7, numRuns: 1 })[0],
    })),
    ...["osce", "osce", "osce", "osce", "osce", "osce"].map((type) => ({ type, item: null })),
  ];
  const out: Fixtures["questions"] = [];
  for (const [i, { type, item }] of wanted.entries()) {
    const [{ id }] = await db("POST", "questions", {
      ...base,
      type,
      stem: `Fuzz question number ${i}`,
      explanation: `${SECRET} ${i}`,
    });
    let options: { id: string; is_correct: boolean }[] = [];
    if (item) {
      await db("POST", "question_ngn", {
        question_id: id,
        version: 1,
        format: item.content.format,
        scoring_rule: item.rule,
        cause_slot: item.causeSlot,
        content: item.content,
      });
      await db("POST", "question_ngn_keys", { question_id: id, version: 1, answer_key: item.key });
    } else if (type === "osce") {
      await db("POST", "question_model_answers", { question_id: id, model_answer: `${SECRET_MODEL} ${i}` });
    } else {
      options = await db("POST", "question_options", ["A", "B", "C", "D"].map((label, position) => ({
        question_id: id,
        label: `Choice ${label}`,
        position,
        is_correct: position < (type === "mcq_multi" ? 2 : 1),
      })));
    }
    out.push({ id, type, options: options.map((o) => o.id), correct: options.filter((o) => o.is_correct).map((o) => o.id) });
  }
  return out;
}

const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const probe = net.createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as net.AddressInfo;
      probe.close(() => resolve(port));
    });
  });

const LOG = path.resolve(".next/fuzz-api-server.log");

async function startServer(port: number): Promise<ChildProcess> {
  const log = openSync(LOG, "w");
  const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-H", "127.0.0.1", "-p", String(port)], {
    detached: true, // its own group, so the workers it starts stop with it
    stdio: ["ignore", log, log],
    env: {
      ...process.env,
      NODE_ENV: "development",
      NODE_OPTIONS: `--require ${JSON.stringify(path.resolve("tests/api/no-network.cjs"))}`,
      // Set here, so a real credential in .env is never loaded.
      OPENAI_API_KEY: "fuzz",
      EMAIL_TRANSPORT: "log",
      RESEND_API_KEY: "",
      PAYPAL_CLIENT_ID: "",
      PAYPAL_CLIENT_SECRET: "",
      PAYPAL_WEBHOOK_ID: "",
      TUTOR_API_URL: "",
      CRON_SECRET: "",
      // The translation function runs in Supabase's container, where the guard
      // can't stop it from calling OpenAI for real. Without this it isn't called.
      SUPABASE_SECRET_KEY: "",
    },
  });
  for (let i = 0; i < 240; i++) {
    if (child.exitCode !== null) break;
    const up = await fetch(`http://127.0.0.1:${port}/api/tutor/state`).then((r) => r.status === 401, () => false);
    if (up) return child;
    await new Promise((r) => setTimeout(r, 500));
  }
  stop(child);
  throw new Error(`The server did not start (is another "next dev" running here?):\n${readFileSync(LOG, "utf8").slice(-2000)}`);
}

function stop(child: ChildProcess | undefined) {
  if (!child?.pid || child.exitCode !== null) return;
  try {
    process.kill(-child.pid, "SIGTERM");
  } catch {}
}

export default async function setup(project: TestProject) {
  await removeFixtures();
  let server: ChildProcess | undefined;
  const teardown = async () => {
    // Mail about reviews and reports is queued after the response is sent.
    await new Promise((r) => setTimeout(r, 1500));
    stop(server);
    await removeFixtures();
  };
  try {
    const [student, stranger, admin] = await Promise.all([
      makePerson("student", "student"),
      makePerson("stranger", "trial"),
      makePerson("admin", "admin"),
    ]);
    const [{ id: examId }] = await db("POST", "exams", { name: fixtureName("exam"), is_active: false, scoring_profile: "nclex" });
    const [{ id: specialtyId }] = await db("POST", "specialties", { exam_id: examId, name: "Fuzz" });
    const [{ id: subjectId }] = await db("POST", "subjects", { specialty_id: specialtyId, name: "Fuzz" });
    await db("POST", "subscriptions", {
      user_id: student.id,
      exam_id: examId,
      plan: "fuzz",
      status: "active",
      current_period_end: new Date(Date.now() + 86_400_000).toISOString(),
    });
    const questions = await makeQuestions(subjectId);
    const port = await freePort();
    server = await startServer(port);
    project.provide("fixtures", {
      baseUrl: `http://127.0.0.1:${port}`, student, stranger, admin, examId, subjectId, questions,
    });
  } catch (error) {
    await teardown();
    throw error;
  }
  return teardown;
}
