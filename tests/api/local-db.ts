import { existsSync } from "node:fs";
import path from "node:path";

/** Everything the suite creates carries this, and cleanup removes only that. */
const MARK = "fuzz-api";
const EMAIL_DOMAIN = "@fuzz-api.test";
/** Import uploads are named by uuid, so theirs start with this. */
export const UPLOAD_PREFIX = "f022f022";

if (existsSync(path.resolve(".env"))) process.loadEnvFile(path.resolve(".env"));
if (existsSync(path.resolve(".env.local"))) process.loadEnvFile(path.resolve(".env.local"));

const env = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set; the API fuzz tests need the local Supabase keys.`);
  return value;
};
export const SUPABASE_URL = env("NEXT_PUBLIC_SUPABASE_URL");
export const PUBLISHABLE_KEY = env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
const ADMIN_KEY = env("SUPABASE_ADMIN_SECRET_KEY");

// This creates users and hammers every route. Never point it at a real project.
if (!["127.0.0.1", "localhost"].includes(new URL(SUPABASE_URL).hostname)) {
  throw new Error(`Refusing to fuzz ${new URL(SUPABASE_URL).hostname}: only a local Supabase is allowed.`);
}

/** Plain HTTP: supabase-js can't be constructed on Node 20 outside Next. */
export async function supabase<T = unknown>(
  method: string,
  at: string,
  body?: unknown,
  { key = ADMIN_KEY, token, type = "application/json" }: { key?: string; token?: string; type?: string } = {}
): Promise<{ status: number; data: T }> {
  const res = await fetch(`${SUPABASE_URL}${at}`, {
    method,
    headers: { apikey: key, authorization: `Bearer ${token ?? key}`, "content-type": type, prefer: "return=representation" },
    body: body === undefined ? undefined : body instanceof Uint8Array ? (body as BodyInit) : JSON.stringify(body),
  });
  const text = await res.text();
  let data: unknown = text;
  try {
    data = JSON.parse(text);
  } catch {}
  return { status: res.status, data: data as T };
}

/** As the service role; throws rather than let a fixture be half made. */
export async function db<T = { id: string }[]>(method: string, query: string, body?: unknown): Promise<T> {
  const { status, data } = await supabase<T>(method, `/rest/v1/${query}`, body);
  if (status >= 300) throw new Error(`${method} ${query}: ${status} ${JSON.stringify(data)}`);
  return data;
}

export const fixtureEmail = (name: string) => `${name}-${Date.now()}${EMAIL_DOMAIN}`;
export const fixtureName = (name: string) => `${MARK} ${name} ${Date.now()}`;

const inList = (rows: { id: string }[]) => `in.(${rows.map((r) => r.id).join(",")})`;

/**
 * Remove every fixture, this run's or a killed one's. Found by their mark
 * rather than by remembered ids, and deleted child first: papers and logs hold
 * their users and questions with no cascade.
 */
export async function removeFixtures(): Promise<void> {
  const listed = await supabase<{ users: { id: string; email: string }[] }>("GET", "/auth/v1/admin/users?per_page=1000");
  const users = listed.data.users.filter((u) => u.email?.endsWith(EMAIL_DOMAIN));
  const exams = await db("GET", `exams?select=id&name=like.${encodeURIComponent(`${MARK} *`)}`);

  // Admins are mailed about a report, and the report itself may be gone by now.
  await db("DELETE", `email_outbox?payload->>examName=like.${encodeURIComponent(`${MARK} *`)}`);

  if (users.length > 0) {
    const mine = `user_id=${inList(users)}`;
    // Admins are mailed about reviews and reports; those rows name them by id.
    const about = [
      ...(await db("GET", `site_reviews?select=id&${mine}`)),
      ...(await db("GET", `question_reports?select=id&${mine}`)),
    ];
    for (const { id } of about) await db("DELETE", `email_outbox?dedupe_key=like.*${id}*`);
    for (const table of ["osce_grading_events", "translation_events", "site_reviews", "question_reports", "tests", "attempts", "subscriptions"]) {
      await db("DELETE", `${table}?${mine}`);
    }
    await db("DELETE", `audit_logs?actor_id=${inList(users)}`);
  }
  if (exams.length > 0) {
    const specialties = await db("GET", `specialties?select=id&exam_id=${inList(exams)}`);
    const subjects = specialties.length ? await db("GET", `subjects?select=id&specialty_id=${inList(specialties)}`) : [];
    if (subjects.length) {
      await db("DELETE", `questions?subject_id=${inList(subjects)}`);
      await db("DELETE", `subjects?id=${inList(subjects)}`);
    }
    await db("DELETE", `exams?id=${inList(exams)}`);
  }
  for (const u of users) {
    const { status, data } = await supabase("DELETE", `/auth/v1/admin/users/${u.id}`);
    if (status >= 300) throw new Error(`Could not remove ${u.email}: ${JSON.stringify(data)}`);
  }
  const uploads = await supabase<{ name: string }[]>("POST", "/storage/v1/object/list/question-imports", {
    prefix: "imports",
    limit: 1000,
    search: UPLOAD_PREFIX,
  });
  const names = Array.isArray(uploads.data) ? uploads.data.filter((o) => o.name.startsWith(UPLOAD_PREFIX)) : [];
  if (names.length > 0) {
    await supabase("DELETE", "/storage/v1/object/question-imports", { prefixes: names.map((o) => `imports/${o.name}`) });
  }
}
