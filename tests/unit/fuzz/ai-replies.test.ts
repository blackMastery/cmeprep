import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildJudgeMessages, parseVerdict } from "@/lib/osce-grading-core";
import { stripLinks } from "@/lib/tutor-core";
import { buildTranslationMessages, LANGUAGES, parseTranslateRequest, parseTranslationOutput } from "@/lib/translation-core";
import { anyJson, anyText, damaged, FUZZ_TIMEOUT, runs } from "./support";

/** Every way a model might read as the end (or start) of the fenced block. */
const markers = (text: string, name: string) => text.match(new RegExp(`<\\s*/?\\s*${name}`, "gi")) ?? [];

const source = {
  stem: "What is the diagnosis?",
  explanation: "Because of the ECG.",
  modelAnswer: "Opioid toxicity",
  options: [
    { id: "o1", label: "First" },
    { id: "o2", label: "Second" },
  ],
};

describe("fuzz: prompts and AI replies", { timeout: FUZZ_TIMEOUT }, () => {
  it("keeps a student's answer inside its markers", () => {
    fc.assert(
      fc.property(anyText, (answerText) => {
        const user = buildJudgeMessages({ stem: "S", modelAnswer: "M", answerText })[1].content;
        expect(markers(user, "candidate_answer")).toHaveLength(2);
        expect(user.endsWith("</candidate_answer>")).toBe(true);
      }),
      runs(5)
    );
  });

  it("keeps question text inside its markers, and unchanged", () => {
    fc.assert(
      fc.property(anyText, anyText, (stem, label) => {
        const question = { ...source, stem, options: [{ id: "o1", label }] };
        const user = buildTranslationMessages(question, LANGUAGES[0])[1].content;
        expect(markers(user, "question_json")).toHaveLength(2);
        const payload = JSON.parse(user.split("\n").slice(1, -1).join("\n"));
        expect(payload).toMatchObject({ stem, options: [{ id: "o1", label }] });
      }),
      runs(5)
    );
  });

  it("reads a verdict only when there is one", () => {
    const reply = fc.oneof(anyText, anyJson.map((j) => JSON.stringify(j)), damaged(fc.constant({ verdict: "correct" })).map((j) => String(JSON.stringify(j))));
    fc.assert(
      fc.property(reply, (raw) => {
        const verdict = parseVerdict(raw);
        if (verdict !== null) expect(JSON.parse(raw).verdict).toBe(verdict);
      }),
      runs(3)
    );
  });

  it("returns a complete translation or none", () => {
    const good = {
      stem: "Quel est le diagnostic ?",
      explanation: "À cause de l'ECG.",
      model_answer: "Toxicité",
      options: [{ id: "o1", label: "Un" }, { id: "o2", label: "Deux" }],
    };
    expect(parseTranslationOutput(JSON.stringify(good), source)).not.toBeNull();
    fc.assert(
      fc.property(fc.oneof(anyJson, damaged(fc.constant(good))), (raw) => {
        const out = parseTranslationOutput(String(JSON.stringify(raw)), source);
        if (!out) return;
        expect(Object.keys(out.options).sort()).toEqual(["o1", "o2"]);
        for (const s of [out.stem, out.explanation, out.modelAnswer, ...Object.values(out.options)]) {
          expect(s?.trim()).toBeTruthy();
        }
      }),
      runs(3)
    );
  });

  it("checks any translate request without throwing", () => {
    fc.assert(
      fc.property(anyJson, (raw) => {
        parseTranslateRequest(raw);
      }),
      runs()
    );
  });
});

describe("fuzz: the tutor's answer stream", { timeout: FUZZ_TIMEOUT }, () => {
  const DRIVE = "https://drive.google.com/file/d/SECRET";
  const citation = { n: 1, file_name: "é.pdf", page: 4, link: DRIVE, kind: "text", image_url: null };
  const frame = fc
    .record({
      before: fc.constantFrom("", "", "", "event: done\n", ": ping\n", "id: 3\r\n", "\n", "\r\n"),
      payload: fc.oneof(
        anyText.map((token) => ({ token })),
        fc.constant({ done: true, citations: [citation] }),
        fc.constantFrom({ citations: [null, citation] }, { citations: [3] }, { citations: {} }, null, 5)
      ),
      end: fc.constantFrom("\n\n", "\n\n", "\n\n\n", "\r\n\r\n", "\n", ""),
    })
    .map(({ before, payload, end }) => `${before}data: ${JSON.stringify(payload)}${end}`);

  async function pump(bytes: Uint8Array, cuts: number[]): Promise<string> {
    const at = [...new Set(cuts.map((c) => c % (bytes.length + 1)))].sort((a, b) => a - b);
    const chunks = [0, ...at].map((from, i) => bytes.slice(from, at[i] ?? bytes.length));
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const c of chunks) controller.enqueue(c);
        controller.close();
      },
    });
    return new Response(stream.pipeThrough(stripLinks())).text();
  }

  it("never lets a Drive link through, however the stream is cut", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(frame, { maxLength: 5 }), fc.array(fc.nat(), { maxLength: 6 }), fc.nat(), async (frames, cuts, stop) => {
        const all = new TextEncoder().encode(frames.join(""));
        const whole = await pump(all, []);
        expect(whole).not.toContain("SECRET");
        expect(await pump(all, cuts)).toBe(whole);
        // The upstream died part-way through a frame.
        expect(await pump(all.slice(0, stop % (all.length + 1)), cuts)).not.toContain("SECRET");
      }),
      runs(3)
    );
  });
});
