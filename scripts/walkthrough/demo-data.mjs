/**
 * Demo data for the walkthrough video: one exam, one admin, one student and
 * invented questions, made over HTTP in the LOCAL Supabase stack and removed
 * afterwards. Nothing here is real patient, student or client content.
 */
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import ExcelJS from "exceljs";

for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file); // the first one set wins
}
const env = (name) => {
  if (!process.env[name]) throw new Error(`${name} is not set; see .env.example.`);
  return process.env[name];
};
const URL_BASE = env("NEXT_PUBLIC_SUPABASE_URL");
const KEY = env("SUPABASE_ADMIN_SECRET_KEY");
// This makes an admin account and deletes rows. Never point it at a real project.
if (!["127.0.0.1", "localhost"].includes(new URL(URL_BASE).hostname)) {
  throw new Error(`Refusing to run against ${new URL(URL_BASE).hostname}: local Supabase only.`);
}

/** Cleanup finds everything by these two, so nothing else may use them. */
export const EXAM_NAME = "NCLEX-RN Demo";
const EMAIL_DOMAIN = "@walkthrough-demo.test";

async function http(method, at, body) {
  const res = await fetch(`${URL_BASE}${at}`, {
    method,
    headers: {
      apikey: KEY,
      authorization: `Bearer ${KEY}`,
      "content-type": "application/json",
      prefer: "return=representation",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${at}: ${res.status} ${text}`);
  return text ? JSON.parse(text) : null;
}
export const db = (method, query, body) => http(method, `/rest/v1/${query}`, body);

async function person(name, role) {
  const email = `${name.toLowerCase().replace(" ", ".")}${EMAIL_DOMAIN}`;
  const password = `pw-${crypto.randomUUID()}`;
  const { id } = await http("POST", "/auth/v1/admin/users", { email, password, email_confirm: true });
  await db("PATCH", `profiles?id=eq.${id}`, { role, full_name: name });
  return { id, email, password };
}

async function question(subject_id, type, stem, explanation, options) {
  const [{ id }] = await db("POST", "questions", {
    subject_id, type, stem, explanation, difficulty: "medium", is_published: true,
  });
  if (options) {
    await db("POST", "question_options", options.map(([label, is_correct], position) => ({
      question_id: id, label, is_correct: !!is_correct, position,
    })));
  }
  return id;
}

export const CALC_STEM =
  "The provider orders 1 L of 0.9% sodium chloride IV over 8 hours. At how many mL per hour should the nurse set the pump?";
export const SATA_STEM = "Which foods should a client on a low-sodium diet limit?";

export async function createDemoData() {
  const [admin, student] = [await person("Demo Admin", "admin"), await person("Demo Student", "student")];
  // First in every exam list, so the demo exam is the one already selected.
  const [{ id: examId }] = await db("POST", "exams", { name: EXAM_NAME, position: -1 });
  const [{ id: specialty_id }] = await db("POST", "specialties", { exam_id: examId, name: "Adult health" });
  const [{ id: cardiac }] = await db("POST", "subjects", { specialty_id, name: "Cardiac care" });
  const [{ id: respiratory }] = await db("POST", "subjects", { specialty_id, name: "Respiratory care" });
  await db("POST", "subscriptions", {
    user_id: student.id, exam_id: examId, plan: "demo", status: "active",
    current_period_end: new Date(Date.now() + 86_400_000).toISOString(),
  });

  // Exactly four beside the case, so a 10-question paper always holds them all.
  const calc = await question(cardiac, "ngn", CALC_STEM, "1 L is 1000 mL, and 1000 mL ÷ 8 hours = 125 mL/hr.");
  await db("POST", "question_ngn", {
    question_id: calc, version: 1, format: "numeric", scoring_rule: "zero_one",
    content: { format: "numeric", unit: "mL/hr", roundTo: "whole" },
  });
  await db("POST", "question_ngn_keys", { question_id: calc, version: 1, answer_key: { value: ["125"] } });
  await question(cardiac, "mcq_multi", SATA_STEM, "Canned soup, deli meat and pickles are all high in sodium. Fresh fruit is naturally low.",
    [["Canned soup", 1], ["Deli meat", 1], ["Fresh fruit"], ["Pickles", 1]]);
  await question(cardiac, "mcq_single", "Which pulse should the nurse check before giving digoxin?", "The apical pulse is counted for a full minute before digoxin.",
    [["Apical", 1], ["Radial"], ["Pedal"], ["Carotid"]]);
  await question(cardiac, "mcq_single", "Which electrolyte needs closest monitoring in a client taking furosemide?", "Loop diuretics cause potassium loss.",
    [["Potassium", 1], ["Chloride"], ["Phosphate"], ["Iron"]]);

  for (const [stem, right, ...wrong] of [
    ["Which position best eases breathing in a client with COPD?", "Sitting up, leaning forward", "Flat on the back", "Left side-lying", "Legs raised"],
    ["Which device gives the most precise oxygen concentration?", "Venturi mask", "Nasal cannula", "Simple face mask", "Face tent"],
    ["When should a client use an incentive spirometer after surgery?", "Every hour while awake", "Once a day", "Only when short of breath", "At bedtime"],
    ["Which finding suggests a tracheostomy needs suctioning?", "Audible gurgling", "Dry dressing", "Pink stoma", "Clear speech"],
  ]) {
    await question(respiratory, "mcq_single", stem, `${right} is the best answer.`, [[right, 1], ...wrong.map((w) => [w])]);
  }
  return { admin, student, examId };
}

// ── The spreadsheets the admin uploads ──────────────────────

const HEADERS = [
  "Case ID", "Case title", "Specialty", "Subject", "Item #", "Item type",
  "Exhibit", "Stem", "Answer choices", "Correct answer(s)", "Rationale",
];
const NOTES = `Nurses' notes, 0800
The client is 72 and has heart failure. Sleeping on three pillows for the past week. Crackles in both lung bases. Gained 3 kg in five days. Skin is warm and dry. Ate half of breakfast.`;
const VITALS = `${NOTES}

Vital signs
Time | BP | HR | SpO2
0800 | 148/92 | 104 | 91%
0900 | 152/94 | 110 | 88%`;
const ORDERS = `${VITALS}

Provider orders, 0915
Furosemide 40 mg IV once
Oxygen to keep SpO2 at 92% or above
Daily weight, strict intake and output`;
const UPDATE = `${ORDERS}

Nurses' notes, 1100
Voided 900 mL since 0930. Says breathing is easier. SpO2 is 94% on 2 L/min.`;

const ITEMS = [
  ["Highlight", NOTES, "Highlight the findings that need follow-up.",
    "Findings: Sleeping on three pillows | Crackles in both lung bases | Gained 3 kg in five days | Skin is warm and dry | Ate half of breakfast",
    "Sleeping on three pillows; Crackles in both lung bases; Gained 3 kg in five days",
    "Needing extra pillows, crackles and rapid weight gain all point to fluid building up."],
  ["Matrix multiple choice", VITALS, "For each finding, say whether fluid overload explains it.",
    "Rows: Weight gain | Falling SpO2 | Warm, dry skin\nColumns: Explained | Not explained",
    "Weight gain – Explained; Falling SpO2 – Explained; Warm, dry skin – Not explained",
    "Retained fluid adds weight and fills the lungs, which lowers SpO2. Warm, dry skin is a normal finding."],
  ["Drop-down cloze", VITALS, "Complete the sentence.\nThe client most likely has [1], as shown by [2].",
    "[1]: fluid overload | dehydration | hypoglycemia\n[2]: crackles and weight gain | warm, dry skin | a reduced appetite",
    "[1] fluid overload; [2] crackles and weight gain",
    "Crackles with rapid weight gain are typical of fluid overload in heart failure."],
  ["Drag-and-drop (cloze)", ORDERS, "Drag a choice into each blank.\nThe nurse expects ____ to remove excess fluid and ____ to raise the SpO2.",
    "Word choices: furosemide | oxygen | metoprolol | an IV fluid bolus",
    "furosemide; oxygen",
    "Furosemide is a loop diuretic, and oxygen treats the low saturation directly."],
  ["Multiple response grouping", ORDERS, "For each area, select what belongs in the plan of care.",
    "Monitoring: Daily weight | Intake and output | Weekly blood pressure\nTeaching: Limit sodium | Report sudden weight gain | Drink extra fluids",
    "Monitoring: Daily weight; Intake and output. Teaching: Limit sodium; Report sudden weight gain",
    "Weight and fluid balance track the response. Extra fluids would make the overload worse."],
  ["Bowtie", UPDATE, "Complete the diagram for this client.",
    "Conditions: Acute heart failure | Pneumonia | Dehydration\nActions: Give IV furosemide | Raise the head of the bed | Lay the client flat | Encourage oral fluids\nParameters: Urine output | Oxygen saturation | Blood glucose | Bowel sounds",
    "Condition: Acute heart failure. Actions: Give IV furosemide; Raise the head of the bed. Parameters: Urine output; Oxygen saturation",
    "Diuresis and sitting upright relieve the congestion. Urine output and SpO2 show whether they are working."],
];

/** Two files: one with a wrong answer in row 4, and the corrected one. */
export async function writeWorkbooks(dir) {
  await mkdir(dir, { recursive: true });
  const files = {};
  for (const [name, broken] of [["draft", true], ["fixed", false]]) {
    const book = new ExcelJS.Workbook();
    const sheet = book.addWorksheet("Case studies");
    sheet.addRow(HEADERS);
    ITEMS.forEach(([type, exhibit, stem, choices, correct, rationale], i) => {
      const answer = broken && i === 2 ? correct.replace("weight gain", "weight increase") : correct;
      sheet.addRow(["CS-DEMO", "Heart failure with fluid overload", "Adult health", "Cardiac care", i + 1, type, exhibit, stem, choices, answer, rationale]);
    });
    files[name] = path.join(dir, `heart-failure-case-${name}.xlsx`);
    await book.xlsx.writeFile(files[name]);
  }
  return files;
}

// ── Cleanup ─────────────────────────────────────────────────

const inList = (rows) => `in.(${rows.map((r) => r.id).join(",")})`;

/** Removes only what carries the demo exam's name or the demo email domain.
 * Child first: papers and logs hold their users and questions, no cascade. */
export async function removeDemoData(uploads = []) {
  const { users: all } = await http("GET", "/auth/v1/admin/users?per_page=1000");
  const users = all.filter((u) => u.email?.endsWith(EMAIL_DOMAIN));
  const exams = await db("GET", `exams?select=id&name=eq.${encodeURIComponent(EXAM_NAME)}`);
  if (users.length) {
    for (const table of ["tests", "attempts", "subscriptions"]) {
      await db("DELETE", `${table}?user_id=${inList(users)}`);
    }
    await db("DELETE", `audit_logs?actor_id=${inList(users)}`);
  }
  if (exams.length) {
    const specialties = await db("GET", `specialties?select=id&exam_id=${inList(exams)}`);
    const subjects = specialties.length
      ? await db("GET", `subjects?select=id&specialty_id=${inList(specialties)}`)
      : [];
    if (subjects.length) await db("DELETE", `questions?subject_id=${inList(subjects)}`);
    await db("DELETE", `case_studies?exam_id=${inList(exams)}`);
    if (subjects.length) await db("DELETE", `subjects?id=${inList(subjects)}`);
    await db("DELETE", `exams?id=${inList(exams)}`);
  }
  for (const u of users) await http("DELETE", `/auth/v1/admin/users/${u.id}`);
  if (uploads.length) await http("DELETE", "/storage/v1/object/question-imports", { prefixes: uploads });
  return { users: users.length, exams: exams.length, uploads: uploads.length };
}
