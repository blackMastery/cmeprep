import { MOCK_MIN_QUESTIONS, PLAN_INTENSITY_TARGETS } from "@/lib/plan-core";
import { TUTOR_DAILY_CAP, TUTOR_TRIAL_ALLOWANCE } from "@/lib/tutor-core";
import {
  GuideSection,
  LIST,
  PageLink,
  Screenshot,
} from "@/components/guide/guide-parts";

export function StudyTools() {
  return (
    <>
      <GuideSection id="study-plan" title="Study plan">
        <p>
          Your <PageLink href="/plan">study plan</PageLink> sets new goals every
          Monday for each exam you have access to. It looks at your recent results
          and picks the subjects that need work.
        </p>
        <Screenshot name="study-plan" caption="This week's goals. Finished goals are ticked and crossed out." />
        <ul className={LIST}>
          <li>
            <strong>Answer questions:</strong> any practice in that exam counts.
          </li>
          <li>
            <strong>Focus session:</strong> a tutor-mode test on one subject.
            Select <strong>Start</strong> to begin.
          </li>
          <li>
            <strong>Timed mock exam:</strong> an exam-mode test. One you set up
            yourself usually counts too, if it has at least {MOCK_MIN_QUESTIONS}{" "}
            questions.
          </li>
          <li>
            <strong>Diagnostic mock exam:</strong> new students may see this
            first. It finds your starting level. You can select{" "}
            <strong>Skip for now</strong>.
          </li>
        </ul>
        <h3 className="font-display text-lg font-semibold">Change your plan</h3>
        <p>
          Under <strong>Plan settings</strong>, choose how much to do each week:{" "}
          <strong>Light</strong> (about {PLAN_INTENSITY_TARGETS.light.questions}{" "}
          questions), <strong>Standard</strong> (about{" "}
          {PLAN_INTENSITY_TARGETS.standard.questions}) or{" "}
          <strong>Intense</strong> (about{" "}
          {PLAN_INTENSITY_TARGETS.intense.questions}). Add your exam date and the
          plan builds up as it gets closer. Changes start the following week.
        </p>
      </GuideSection>

      <GuideSection id="ai-tutor" title="AI tutor">
        <p>
          Ask the <PageLink href="/tutor">AI tutor</PageLink>{" "}
          to explain a topic
          in your study materials. It answers only from those materials and shows
          which ones it used. If a topic isn&apos;t covered, it should tell you.
        </p>
        <Screenshot name="ai-tutor" caption="Type a question, or select one of the examples." />
        <ul className={LIST}>
          <li>
            Open it from the menu, or with the <strong>AI Tutor</strong> button in
            the corner of the page. The button is hidden during exam-mode tests.
          </li>
          <li>
            Ask follow-up questions in the same chat. For a new topic, select{" "}
            <strong>New conversation</strong>.
          </li>
          <li>
            You can ask {TUTOR_DAILY_CAP} questions a day. A free trial includes{" "}
            {TUTOR_TRIAL_ALLOWANCE} in total.
          </li>
          <li>
            Rate an answer with the thumbs-up or thumbs-down button to help us
            improve it.
          </li>
        </ul>
        <p className="rounded-xl border-l-2 border-sun bg-sun/10 px-4 py-3.5">
          The tutor is for studying only and can make mistakes. Check anything
          important, and never use it to make decisions about a patient.
        </p>
      </GuideSection>

      <GuideSection id="resources" title="Resources">
        <p>
          <PageLink href="/resources">Resources</PageLink>{" "}
          has your exam&apos;s guide, which explains how to apply, what is tested and
          how to prepare. It also has syllabus and reference documents. Select a
          document to download it. You need paid access to the exam: a free trial
          shows what is included, but you can&apos;t open it.
        </p>
      </GuideSection>
    </>
  );
}
