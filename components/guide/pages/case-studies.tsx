import { SampleCase } from "@/components/guide/sample-case";
import {
  GuideSection,
  LIST,
  PageLink,
  STEPS,
  Screenshot,
} from "@/components/guide/guide-parts";

export function CaseStudies() {
  return (
    <>
      <GuideSection id="chart" title="The patient chart">
        <p>
          A case study is six questions about one patient. They share a{" "}
          <strong>patient chart</strong>, with details such as nurses&apos;
          notes, vital signs and lab results. As you move through the
          questions, new information can be added to the chart.
        </p>
        <Screenshot
          name="case-study"
          caption="Question 1 of 6. The chart stays beside the question, and a dashed box groups the six questions in the list."
        />
      </GuideSection>

      <GuideSection id="steps" title="Work through a case">
        <ol className={STEPS}>
          <li>
            Read the whole chart before you look at the choices. Note anything
            that isn&apos;t normal.
          </li>
          <li>Answer the question using what the chart says at that point.</li>
          <li>
            Select <strong>Next</strong> and check the chart again. A{" "}
            <strong>New</strong> label marks anything that was just added.
          </li>
          <li>
            Ask what has changed. Is the patient better, worse or the same?
          </li>
          <li>
            Answer all six. Each is scored by itself, so one mistake
            doesn&apos;t cost you the others.
          </li>
        </ol>
      </GuideSection>

      <GuideSection id="good-to-know" title="Good to know">
        <ul className={LIST}>
          <li>
            <strong>Getting a case study:</strong> choose tutor or exam mode and
            10 or more questions. One is included if your exam has one that
            matches your subjects and difficulty.
          </li>
          <li>
            <strong>Going back:</strong> you can return to an earlier question.
            The chart then shows only what was known at that point.
          </li>
          <li>
            <strong>On a phone or small screen:</strong> the chart is above the
            question. Tap <strong>Patient chart</strong> to open or close it.
          </li>
          <li>
            <strong>Question types:</strong> the six questions can be of any{" "}
            <PageLink href="/how-to/question-types">type</PageLink> except OSCE.
          </li>
        </ul>
      </GuideSection>

      <GuideSection id="sample" title="Try a short case">
        <p>
          This sample has three questions instead of six. Watch the chart when
          you reach question 3.
        </p>
        <SampleCase />
      </GuideSection>
    </>
  );
}
