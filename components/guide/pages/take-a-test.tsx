import type { ReactNode } from "react";
import { TRIAL_MAX_QUESTIONS } from "@/lib/entitlements-core";
import {
  GuideSection,
  LIST,
  PageLink,
  STEPS,
  Screenshot,
} from "@/components/guide/guide-parts";

export function TakeATest() {
  return (
    <>
      <GuideSection id="start" title="Start a test">
        <ol className={STEPS}>
          <li>
            Select <strong>New test</strong> in the menu.
          </li>
          <li>
            Choose a mode, then select <strong>Continue</strong>.
          </li>
          <li>
            Choose your exam. If only one exam is available, this step
            doesn&apos;t appear.
          </li>
          <li>
            Choose one or more subjects, or <strong>Select all</strong>.
          </li>
          <li>
            Choose the number of questions and the difficulty. In exam mode,
            choose a time limit too.
          </li>
          <li>
            Select <strong>Start test</strong>. In exam mode, the clock starts
            straight away.
          </li>
        </ol>
        <Screenshot name="setup-mode" caption="Step 1: choose how you want to practise." />
        <Screenshot name="setup-subjects" caption="Choose the subjects to include." />
        <Screenshot
          name="setup-format"
          caption="Set the length, difficulty and time limit. You only see a translation language if translation is available."
        />
        <p>
          Trial tests have up to {TRIAL_MAX_QUESTIONS} questions. If you are on
          a trial, the menu shows how many tests you have used.
        </p>
      </GuideSection>

      <GuideSection id="modes" title="Choose a mode">
        <div className="grid gap-4 sm:grid-cols-3">
          <Mode name="Tutor mode" use="Best for learning">
            No time limit. You see the answer and explanation after each
            question. Stop and come back whenever you like.
          </Mode>
          <Mode name="Exam mode" use="Best for exam practice">
            Timed. You see no answers until you submit, and you can change
            your answers until then.
          </Mode>
          <Mode name="OSCE stations" use="Paid plans only">
            No time limit. You type a written answer, which AI marks against a
            model answer.
          </Mode>
        </div>
        <p>
          See <PageLink href="/how-to/question-types#scoring">how scoring works</PageLink>{" "}
          for what counts in each mode.
        </p>
      </GuideSection>

      <GuideSection id="taking" title="Answer the questions">
        <Screenshot name="exam-screen" caption="A question in exam mode." />
        <ul className={LIST}>
          <li>
            <strong>Answer:</strong> select your choice. Answers save by
            themselves; look for <strong>Saved</strong> at the top.
          </li>
          <li>
            <strong>Move around:</strong> use <strong>Next</strong> and{" "}
            <strong>Previous</strong>, or select a number in the question list.
            On a phone or small screen, open the list with the grid button at
            the top.
          </li>
          <li>
            <strong>Flag:</strong> mark a question you want to come back to. A
            small flag appears on its number.
          </li>
          <li>
            <strong>Report a problem:</strong> tell us if a question looks
            wrong. In tutor mode, you can do this after you check your answer.
          </li>
          <li>
            <strong>Translate:</strong> if it is available, this shows the
            question in the language you chose.
          </li>
        </ul>
      </GuideSection>

      <GuideSection id="exam-mode" title="In exam mode">
        <ul className={LIST}>
          <li>
            The timer turns red for the last 5 minutes. When it reaches zero,
            your test is submitted for you.
          </li>
          <li>
            The clock keeps running if you close the page. To go back to the
            test, select <strong>History</strong>, then <strong>Resume</strong>.
          </li>
          <li>
            Answer every question if you can. Blank answers count as incorrect.
          </li>
          <li>
            Select <strong>Submit test</strong> when you finish. You can&apos;t
            change your answers after that.
          </li>
        </ul>
        <Screenshot
          name="submit"
          narrow
          caption="You are told about unanswered questions before you submit."
        />
      </GuideSection>

      <GuideSection id="tutor-mode" title="In tutor mode">
        <ul className={LIST}>
          <li>
            With one correct answer, your answer is checked as soon as you
            select it. For other types, complete your answer and select{" "}
            <strong>Check answer</strong>.
          </li>
          <li>You can&apos;t change an answer once it is checked.</li>
          <li>
            Select <strong>Save &amp; exit</strong> to continue later, or{" "}
            <strong>Finish session</strong>{" "}
            to see your score. Questions you
            didn&apos;t check don&apos;t count.
          </li>
        </ul>
      </GuideSection>

      <GuideSection id="shortcuts" title="Keyboard shortcuts">
        <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2">
          <Shortcut keys={["←", "→"]}>Previous or next question</Shortcut>
          <Shortcut keys={["A", "B", "C"]}>
            Choose an option in a multiple-choice question
          </Shortcut>
          <Shortcut keys={["Enter"]}>
            Check your answer (tutor mode, multiple choice)
          </Shortcut>
          <Shortcut keys={["F"]}>Flag the question</Shortcut>
          <Shortcut keys={["T"]}>
            Switch between English and a translation you have opened
          </Shortcut>
        </dl>
      </GuideSection>

      <GuideSection id="calculator" title="Calculator">
        <p>
          Select the calculator button at the top of the test. It appears on
          every question in exams with NCLEX scoring, and on calculation
          questions in any exam.
        </p>
        <Screenshot
          name="calculator"
          caption="You can keep reading and answering while the calculator is open."
        />
        <ul className={LIST}>
          <li>On a computer, drag it by the dots at its top left.</li>
          <li>
            You can type on your keyboard after you select the calculator. Press{" "}
            <Key>Esc</Key> to close it.
          </li>
          <li>
            It works from left to right: 2 + 3 × 4 gives <strong>20</strong>,
            not 14. Do the steps in the order you need them.
          </li>
        </ul>
      </GuideSection>
    </>
  );
}

function Mode({
  name,
  use,
  children,
}: {
  name: string;
  use: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <h3 className="font-display font-semibold">{name}</h3>
      <p className="mb-2 text-sm font-medium text-primary">{use}</p>
      <p className="text-sm">{children}</p>
    </div>
  );
}

function Key({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded-md border border-border bg-card px-2 py-0.5 font-sans text-sm font-medium">
      {children}
    </kbd>
  );
}

function Shortcut({
  keys,
  children,
}: {
  keys: string[];
  children: ReactNode;
}) {
  return (
    <>
      <dt className="flex gap-1">
        {keys.map((key) => (
          <Key key={key}>{key}</Key>
        ))}
      </dt>
      <dd>{children}</dd>
    </>
  );
}
