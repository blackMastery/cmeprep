/**
 * Records the NCLEX walkthrough video. How to run it: README.md, beside this.
 *
 *   node scripts/walkthrough/record.mjs          record, then convert to MP4
 *   node scripts/walkthrough/record.mjs --fast   same steps, no video or pauses
 *   node scripts/walkthrough/record.mjs --clean  only remove leftover demo data
 */
import { execFile } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { chromium } from "playwright";
import {
  CALC_STEM, createDemoData, db, EXAM_NAME, removeDemoData, SATA_STEM, writeWorkbooks,
} from "./demo-data.mjs";

const BASE = process.env.WALKTHROUGH_URL ?? "http://localhost:3000";
const FAST = process.argv.includes("--fast");
const OUT = path.resolve("scripts/walkthrough/out");
const SIZE = { width: 1280, height: 800 };
const run = promisify(execFile);

const uploads = [];
const problems = [];

// ── The narrator: pacing, captions, chapter cards ───────────

const escape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

function narrator(page) {
  let caption = null;
  const wait = (ms) => (FAST ? Promise.resolve() : page.waitForTimeout(ms));
  const hide = async () => {
    await caption?.dispose();
    caption = null;
  };
  /** Bring it to the middle first: Playwright's own scroll is a jump cut. */
  const show = async (target) => {
    await target.waitFor();
    if (FAST) return;
    const moved = await target.evaluate((el) => {
      const r = el.getBoundingClientRect();
      // Clear of the sticky header, and of the caption at the bottom.
      if (r.top > 110 && r.bottom < innerHeight - 130) return false;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      return true;
    });
    if (moved) await wait(800);
  };
  return {
    wait,
    show,
    hide,
    async say(text) {
      await hide();
      if (FAST) return;
      caption = await page.screencast.showOverlay(
        `<div style="position:fixed;left:0;right:0;bottom:22px;display:flex;justify-content:center;pointer-events:none">
           <div style="max-width:820px;padding:12px 22px;border-radius:12px;background:rgba(24,18,20,.92);color:#fff;font:500 19px/1.4 system-ui,sans-serif;text-align:center;box-shadow:0 6px 24px rgba(0,0,0,.25)">${escape(text)}</div>
         </div>`
      );
      // About 200 words a minute, before the action it describes.
      await wait(Math.max(1400, text.split(" ").length * 230));
    },
    async chapter(title, description) {
      await hide();
      console.log(`  ${title}`);
      if (!FAST) await page.screencast.showChapter(title, { description, duration: 2600 });
    },
    async click(target) {
      await show(target);
      await target.click();
      await wait(450);
    },
    async type(target, text) {
      await show(target);
      await target.click();
      if (FAST) return target.fill(text);
      await target.pressSequentially(text, { delay: 32 });
      await wait(300);
    },
    async scrollTo(top) {
      if (FAST) return;
      await page.evaluate((y) => scrollTo({ top: y, behavior: "smooth" }), top);
      await wait(1100);
    },
  };
}

async function open(browser, storageState) {
  const context = await browser.newContext({ viewport: SIZE, storageState, reducedMotion: "no-preference" });
  const page = await context.newPage();
  page.setDefaultTimeout(FAST ? 6_000 : 20_000);
  page.on("pageerror", (e) => problems.push(`${page.url()}: ${e.message}`));
  page.on("response", (r) => {
    if (r.status() >= 500) problems.push(`${r.status()} ${r.url()}`);
  });
  page.on("request", (r) => {
    if (r.url().includes("/questions-import/preview")) uploads.push(r.postDataJSON().objectPath);
  });
  return page;
}

async function logIn(browser, { email, password }) {
  const page = await open(browser);
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  const state = await page.context().storageState();
  await page.context().close();
  return state;
}

/** Record one part as its own clip. The first page is loaded beforehand, so a
 * clip never opens on a blank or loading screen. */
async function clip(browser, name, storageState, firstUrl, steps) {
  const page = await open(browser, storageState);
  await page.goto(`${BASE}${firstUrl}`, { waitUntil: "networkidle" });
  const file = path.join(OUT, `${name}.webm`);
  try {
    if (!FAST) {
      await page.screencast.start({ path: file, size: SIZE, quality: 95 });
      await page.screencast.showActions({
        cursor: "pointer",
        duration: 350,
        style: {
          title: "display: none",
          point: "width: 26px; height: 26px; border-radius: 50%; background: rgba(190, 30, 60, .35)",
        },
      });
    }
    await steps(page, narrator(page));
    if (!FAST) await page.screencast.stop();
  } catch (error) {
    await page.screenshot({ path: path.join(OUT, `failed-${name}.png`) });
    throw error;
  }
  await page.context().close();
  return file;
}

// ── Part 1: admin ───────────────────────────────────────────

const adminPart = ({ examId, files }) => async (page, n) => {
  const button = (name) => page.getByRole("button", { name, exact: true });

  await n.chapter("What's new for NCLEX", "Case studies, interactive questions and partial credit");

  await n.chapter("Partial-credit scoring", "Admin");
  await n.say("Each exam now has its own scoring rule for select-all-that-apply.");
  const scoring = page.getByLabel("Select-all-that-apply scoring");
  await n.show(scoring);
  await scoring.selectOption("nclex");
  await n.wait(900);
  await n.click(button("Save scoring"));
  await n.say("Set it early: it locks once a student starts a test.");
  await n.wait(700);

  await page.goto(`${BASE}/admin/exams/${examId}/import`, { waitUntil: "networkidle" });
  await n.chapter("Import from Excel", "Admin");
  await n.say("Choose what you're uploading, so the right template and checks apply.");
  await n.click(page.getByRole("radio", { name: /Case studies and interactive/ }));
  const upload = page.locator('input[type="file"]');
  const dropZone = page.getByRole("button", { name: /Drop your|click to choose/ });
  const check = async (file) => {
    await n.show(dropZone);
    await upload.setInputFiles(file);
    await n.wait(900);
    await n.hide();
    await n.click(button("Check file"));
  };
  await check(files.draft);
  const mistake = page.getByText(/Closest:/);
  await n.show(mistake);
  await n.say("A wrong answer is never guessed. The error names the closest choice.");
  await n.wait(1500);
  await n.say("Fix the file and check it again.");
  await check(files.fixed);
  const importAll = page.getByRole("button", { name: /^Import \d+ drafts/ });
  await n.show(importAll);
  await n.wait(1200);
  await n.click(importAll);
  await page.getByRole("heading", { name: /^Imported 6 drafts/ }).waitFor();
  await n.say("Everything imports as a draft. Students see nothing yet.");
  await n.wait(500);

  const [study] = await db("GET", `case_studies?select=id&exam_id=eq.${examId}`);
  await n.hide();
  await page.goto(`${BASE}/admin/questions/cases/${study.id}`, { waitUntil: "networkidle" });
  await n.chapter("Review and publish a case", "Admin");
  await n.say("A case is six questions that share one patient chart.");
  await n.show(page.getByLabel("Panel 2 title"));
  await n.say("Each chart panel appears from the question you choose.");
  await n.click(button("Preview").nth(1));
  await n.wait(1400);
  await n.hide();
  await n.show(page.getByRole("heading", { name: "Questions", exact: true }));
  await n.say("Reorder or edit the six questions here.");
  await n.scrollTo(0);
  await n.say("All six go live together.");
  await n.click(button("Publish"));
  await button("Unpublish").waitFor();
  await n.wait(1500);

  await n.hide();
  await page.goto(`${BASE}/admin/questions/new`, { waitUntil: "networkidle" });
  await n.chapter("Write an interactive question", "Admin");
  await n.say("Pick “Interactive format”, then one of seven formats.");
  await page.getByLabel("Exam", { exact: true }).selectOption({ label: EXAM_NAME });
  await page.getByLabel("Subject", { exact: true }).selectOption({ label: "Adult health › Respiratory care" });
  await n.wait(500);
  await page.getByLabel("Type", { exact: true }).selectOption("ngn");
  await n.wait(700);
  await n.type(page.getByLabel("Question stem"), "Highlight the findings that need follow-up.");
  const format = page.getByLabel("Interactive format");
  await n.show(format);
  await format.selectOption("highlight");
  await n.wait(900);
  const passage = page.getByLabel("Passage");
  await n.show(passage);
  await n.say("Brackets mark what can be selected. A star marks a correct answer.");
  await n.type(passage, "Client is [[*restless]] and [[*hard to wake]]. Skin is [[warm and dry]].");
  await n.say("The preview updates as you type.");
  await n.wait(900);
  await n.hide();
  await n.type(page.getByLabel("Explanation"), "Restlessness and drowsiness can be early signs of low oxygen.");
  await n.click(page.getByLabel("Published"));
  await n.click(button("Create question"));
  await page.waitForURL((u) => !u.pathname.endsWith("/new"));
  await page.waitForLoadState("networkidle");
  await n.say("Published: it's ready for students.");
  await n.wait(900);
};

// ── Part 2: a student sits an exam ──────────────────────────

async function startTest(page, n, { mode, subject, count, start }) {
  // Demo data only: leave this database's other exams, all locked, off camera.
  await page.addStyleTag({ content: 'fieldset .border-dashed:has(a[href^="/checkout/"]) { display: none }' });
  const pick = (name) => page.getByRole("button", { name, exact: typeof name === "string" });
  await n.click(pick(mode));
  await n.hide();
  await n.click(pick("Continue"));
  await n.click(pick(new RegExp(EXAM_NAME)));
  await n.click(pick("Continue"));
  await n.click(pick(subject));
  await n.click(pick("Continue"));
  await n.click(pick(String(count)));
  await n.wait(600);
  await n.hide();
  await n.click(pick(start));
  await page.waitForURL(/\/tests\/[^/]+\/take/);
  await page.getByRole("heading", { level: 1 }).waitFor();
  return page.url().match(/tests\/([^/]+)/)[1];
}

const examPart = async (page, n) => {
  const button = (name) => page.getByRole("button", { name, exact: true });
  const nextQuestion = async () => {
    await n.hide();
    await n.click(button("Next").first());
    await n.scrollTo(0);
  };
  const place = async (choice, blank) => {
    await n.click(button(choice));
    await n.click(page.getByRole("button", { name: `Place in ${blank}` }));
  };

  await n.chapter("Start a test", "Student");
  await n.say("Nothing to switch on: the new questions are part of a normal test.");
  const testId = await startTest(page, n, { mode: /Exam mode/, subject: "Cardiac care", count: 10, start: "Start test" });
  // The paper is shuffled, so find where the case and the rest landed.
  const paper = await db("GET", `test_questions?select=position,questions(stem,case_id,type)&test_id=eq.${testId}&order=position`);
  const jump = async (match) => {
    const at = paper.findIndex((row) => match(row.questions));
    if (at === -1) throw new Error("The paper is missing an expected question.");
    await n.click(page.getByRole("button", { name: new RegExp(`^Question ${at + 1},`) }));
    await n.scrollTo(0);
  };

  await jump((q) => q.case_id);
  await n.chapter("A case study", "Student");
  await n.say("Six questions about one patient, with the chart beside them.");
  await n.say("Highlight: select the findings that matter.");
  await n.click(button("Sleeping on three pillows"));
  await n.click(button("Crackles in both lung bases"));
  await n.click(button("Gained 3 kg in five days"));
  await nextQuestion();

  await n.say("The chart grows as you go. “New” marks what was just added.");
  await n.wait(700);
  await n.say("Matrix: one answer in each row.");
  for (const [row, column] of [["Weight gain", 0], ["Falling SpO2", 0], ["Warm, dry skin", 1]]) {
    await n.click(page.getByRole("radiogroup", { name: row }).getByRole("radio").nth(column));
  }
  await nextQuestion();

  await n.say("Drop-down: choose the best option for each blank.");
  for (const [blank, label] of [["Blank 1", "fluid overload"], ["Blank 2", "crackles and weight gain"]]) {
    const select = page.getByLabel(blank, { exact: true });
    await n.show(select);
    await select.selectOption({ label });
    await n.wait(900);
  }
  await nextQuestion();

  await n.say("Drag and drop: drag an answer to its blank…");
  await button("furosemide").dragTo(page.getByRole("button", { name: "Blank 1, empty" }));
  await page.getByRole("button", { name: /^Blank 1: furosemide/ }).waitFor();
  await n.wait(700);
  await n.say("…or select the answer, then the blank.");
  await place("oxygen", "Blank 2");
  await nextQuestion();

  await n.say("Grouped choices: select all that apply in each group.");
  // One wrong pick, so the results have something partly correct to show.
  for (const choice of ["Daily weight", "Intake and output", "Limit sodium", "Drink extra fluids"]) {
    await n.click(page.locator("label").filter({ hasText: choice }));
  }
  await nextQuestion();

  await n.say("Bow-tie: two actions, one condition and two things to monitor.");
  await place("Give IV furosemide", "Action 1");
  await place("Raise the head of the bed", "Action 2");
  await place("Acute heart failure", "Condition");
  await place("Urine output", "Parameter 1");
  await place("Oxygen saturation", "Parameter 2");
  await n.wait(900);

  await n.hide();
  await jump((q) => q.stem === CALC_STEM);
  await n.chapter("Calculations and the calculator", "Student");
  await n.say("The calculator stays open while you read and answer.");
  await n.click(button("Calculator"));
  const calculator = page.getByRole("group", { name: "Calculator" });
  await calculator.focus();
  for (const key of ["1", "0", "0", "0", "/", "8", "Enter"]) {
    await page.keyboard.press(key);
    await n.wait(260);
  }
  await n.wait(900);
  await n.type(page.getByLabel("Your answer in mL/hr"), "125");
  await n.hide();
  await n.click(button("Close calculator"));

  await jump((q) => q.stem === SATA_STEM);
  await n.say("Select-all-that-apply now earns partial credit too.");
  await n.click(page.locator("label").filter({ hasText: "Canned soup" }));
  await n.click(page.locator("label").filter({ hasText: "Pickles" }));
  await n.hide();
  for (const answer of ["Apical", "Potassium"]) {
    await jump((q) => q.type === "mcq_single" && q.stem.includes(answer === "Apical" ? "digoxin" : "furosemide"));
    await n.click(page.locator("label").filter({ hasText: answer }));
  }
  await n.wait(1200); // autosave
  await n.click(button("Submit test").last());
  await n.wait(600);
  await n.click(page.getByRole("dialog").getByRole("button", { name: "Submit test" }));
  await page.waitForURL(/\/results/);
  await page.waitForLoadState("networkidle");

  await n.chapter("Results and review", "Student");
  await n.say("Results count partly correct answers separately.");
  await n.wait(900);
  await n.click(page.getByRole("link", { name: /^Review \d+ wrong/ }));
  await page.waitForURL(/\/review/);
  await page.waitForLoadState("networkidle");
  await n.say("Review opens on the questions where points were lost.");
  await n.wait(700);
  await n.hide();
  await n.click(page.getByRole("button", { name: /^All/ }));
  await n.show(page.getByRole("region", { name: "Patient chart" }));
  await n.say("The full chart is here, showing when each part was added.");
  await n.wait(800);
  await n.hide();
  const grouped = page.getByText("For each area, select what belongs in the plan of care.");
  await grouped.evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "start" }));
  await n.wait(900);
  await n.say("Each answer is marked, with an explanation below.");
  await page.evaluate(() => scrollBy({ top: 380, behavior: "smooth" }));
  await n.wait(2600);
};

// ── Part 3: tutor mode, then the guides ─────────────────────

const tutorPart = async (page, n) => {
  await n.chapter("Tutor mode", "Student");
  await n.say("Tutor mode checks each answer as you go.");
  const testId = await startTest(page, n, { mode: /Tutor mode/, subject: "Respiratory care", count: 5, start: "Start practising" });
  const paper = await db("GET", `test_questions?select=position,questions(type)&test_id=eq.${testId}&order=position`);
  const at = paper.findIndex((row) => row.questions.type === "ngn");
  await n.click(page.getByRole("button", { name: new RegExp(`^Question ${at + 1},`) }));
  await n.say("This is the question the admin just wrote.");
  await n.click(page.getByRole("button", { name: "restless", exact: true }));
  await n.wait(500);
  await n.click(page.getByRole("button", { name: "Check answer", exact: true }));
  const explanation = page.getByText("Restlessness and drowsiness can be early signs");
  await n.show(explanation);
  await n.say("The right answers and the explanation appear straight away.");
  await n.wait(1500);
};

const guidesPart = async (page, n) => {
  await n.chapter("How-to guides", "Student and admin");
  await n.say("Students get a guide with examples they can try.");
  await n.scrollTo(520);
  await n.wait(900);
  await n.hide();
  // The index only: the screenshots inside these guides show real case content.
  await page.goto(`${BASE}/admin/how-to`, { waitUntil: "networkidle" });
  await n.say("Admins have their own set, covering uploads and case studies.");
  await n.scrollTo(520);
  await n.wait(1600);
};

// ── Run ─────────────────────────────────────────────────────

async function toMp4(clips) {
  const list = path.join(OUT, "clips.txt");
  await writeFile(list, clips.map((c) => `file '${c}'`).join("\n"));
  const mp4 = path.join(OUT, "nclex-walkthrough.mp4");
  await run("ffmpeg", [
    "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list,
    "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-r", "25",
    "-movflags", "+faststart", mp4,
  ]);
  return mp4;
}

await mkdir(OUT, { recursive: true });
await removeDemoData(); // whatever a killed run left behind
if (process.argv.includes("--clean")) process.exit(0);

const browser = await chromium.launch();
try {
  const files = await writeWorkbooks(OUT);
  const demo = await createDemoData();
  const [admin, student] = [await logIn(browser, demo.admin), await logIn(browser, demo.student)];
  const context = { ...demo, files };

  // First: the student sits the very case and question the admin publishes.
  const first = await clip(browser, "1-admin", admin, `/admin/exams/${demo.examId}`, adminPart(context));
  const rest = await Promise.all([
    clip(browser, "2-exam", student, "/tests/new", examPart),
    clip(browser, "3-tutor", student, "/tests/new", tutorPart),
    clip(browser, "4-guides", admin, "/how-to/question-types", guidesPart),
  ]);
  if (!FAST) console.log(`Saved ${await toMp4([first, ...rest])}`);
} finally {
  await browser.close();
  console.log("Removed demo data:", await removeDemoData([...new Set(uploads)]));
}
if (problems.length) {
  console.error(`Page errors while recording:\n${problems.join("\n")}`);
  process.exitCode = 1;
}
