import { CHOICE_SAMPLES, NGN_SAMPLES } from "@/lib/guide-samples";
import { OSCE_MIN_ANSWER_CHARS } from "@/lib/osce-grading-core";
import {
  GuideSection,
  LIST,
  QuestionType,
} from "@/components/guide/guide-parts";

const PARTIAL = "1 point for each right answer. Wrong answers take nothing off.";
const PLUS_MINUS =
  "1 point for each right choice, minus 1 for each wrong one, never below 0.";

export function QuestionTypes() {
  return (
    <>
      <GuideSection id="types" title="Practise each type">
        <p>
          The types you see depend on your exam. Open a sample to practise
          answering each one: samples aren&apos;t saved or scored.
        </p>
        <QuestionType
          id="single"
          name="Multiple choice"
          how="Choose the one best answer."
          scoring="right or wrong."
          sample={CHOICE_SAMPLES.single}
        />
        <QuestionType
          id="multi"
          name="Select all that apply"
          how="Choose every correct answer. Select a choice again to clear it."
          scoring="in exams with NCLEX scoring, 1 point for each right choice, minus 1 for each wrong one. In other exams, you must choose exactly the right set."
          sample={CHOICE_SAMPLES.multi}
        />
        <QuestionType
          id="highlight"
          name="Highlight"
          how="Select the phrases in the text that answer the question. Select one again to clear it."
          scoring={PLUS_MINUS}
          sample={NGN_SAMPLES.highlight}
        />
        <QuestionType
          id="matrix"
          name="Matrix"
          how="Choose one answer in each row."
          scoring={PARTIAL}
          sample={NGN_SAMPLES.matrix}
        />
        <QuestionType
          id="dropdown"
          name="Drop-down"
          how="Open each list and choose the option that best completes the sentence."
          scoring={`${PARTIAL} In some “because of” sentences, you earn points only if the cause is right.`}
          sample={NGN_SAMPLES.dropdown}
        />
        <QuestionType
          id="dragdrop"
          name="Drag and drop"
          how="Drag an answer to its blank, or select the answer and then the blank. To remove an answer, select the blank it is in."
          scoring={`${PARTIAL} In some “because of” sentences, you earn points only if the cause is right.`}
          sample={NGN_SAMPLES.dragdrop}
        />
        <QuestionType
          id="grouped"
          name="Grouped choices"
          how="Select all that apply in each group. Every group has at least one correct answer."
          scoring={`${PLUS_MINUS} Each group is counted separately.`}
          sample={NGN_SAMPLES.grouped}
        />
        <QuestionType
          id="bowtie"
          name="Bow-tie"
          how="Decide what is most likely wrong, then place 2 actions to take, 1 condition and 2 things to monitor. Drag each answer, or select it and then its place."
          scoring={PARTIAL}
          sample={NGN_SAMPLES.bowtie}
        />
        <QuestionType
          id="numeric"
          name="Calculation"
          how="Type a number, using digits and one decimal point only. Leave out commas and the unit, and round as the question asks."
          scoring="right or wrong. An answer that isn't rounded as asked is usually marked wrong."
          sample={NGN_SAMPLES.numeric}
        />
        <article className="space-y-3 rounded-xl border border-border bg-card p-4 sm:p-5">
          <h3 className="font-display text-lg font-semibold">OSCE station</h3>
          <p>
            Read the scenario, type your answer in your own words (at least{" "}
            {OSCE_MIN_ANSWER_CHARS} characters) and select{" "}
            <strong>Check answer</strong>. You then see the result, a model
            answer and an explanation. These appear only in OSCE stations mode.
          </p>
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">Scoring:</span>{" "}
            correct or incorrect. AI can make mistakes, so select{" "}
            <strong>Report this grade</strong> if a result looks wrong.
          </p>
        </article>
      </GuideSection>

      <GuideSection id="scoring" title="How scoring works">
        <ul className={LIST}>
          <li>
            Every question counts equally towards your score, however many
            parts it has.
          </li>
          <li>
            Many question types give <strong>partial credit</strong>: you earn
            points for the parts you get right.
          </li>
          <li>
            In exam mode, blank questions count as incorrect. In tutor mode and
            OSCE stations, they don&apos;t count.
          </li>
        </ul>
        <div className="rounded-xl border-l-2 border-teal bg-teal/5 px-4 py-3.5">
          <p className="font-semibold">Example</p>
          <p>
            A highlight question has 3 correct phrases. You select 2 of them and
            1 wrong phrase. That is 2 − 1 = <strong>1 point out of 3</strong>.
            Where wrong choices take points off, don&apos;t select everything:
            choose only what you can support.
          </p>
        </div>
      </GuideSection>
    </>
  );
}
