import type { ReactNode } from "react";
import {
  GuideSection,
  PageLink,
} from "@/components/guide/guide-parts";

export function CommonQuestions() {
  return (
    <>
      <GuideSection id="tests" title="Tests and questions">
        <dl className="space-y-5">
          <Answer question="Why didn't I get a case study?">
            Your test needs 10 or more questions, and your exam needs a case that
            matches the subjects and difficulty you chose. Try more subjects and{" "}
            <strong>Mixed</strong> difficulty.
          </Answer>
          <Answer question="Why can't I select Check answer?">
            Part of the question is still empty. Fill in every row, blank, group
            or place first.
          </Answer>
          <Answer question="What does “This answer isn't saved yet” mean?">
            A calculation answer has something other than a plain number in it.
            Remove any commas, letters or units.
          </Answer>
          <Answer question="Why is there no Translate button on some questions?">
            Case studies and interactive questions, such as matrix and bow-tie,
            can&apos;t be translated.
          </Answer>
          <Answer question="What does “Not scored” mean?">
            The question couldn&apos;t be read, so it doesn&apos;t affect your
            score.
          </Answer>
          <Answer question="Why is the chart missing from my bookmark?">
            A bookmarked case study question opens without its patient chart. To
            see the chart, open the test from <strong>History</strong>.
          </Answer>
        </dl>
      </GuideSection>

      <GuideSection id="your-account" title="Access and certificates">
        <dl className="space-y-5">
          <Answer question="Why is an exam locked?">
            Your access doesn&apos;t include it, or has ended. Check the dates in
            your <strong>Profile</strong>.
          </Answer>
          <Answer question="Why isn't my certificate there?">
            Finish every lesson and quiz in the course, and add your certificate
            name in your <strong>Profile</strong>. Then open the course again.
          </Answer>
        </dl>
      </GuideSection>

      <GuideSection id="contact" title="Get more help">
        <p>
          <PageLink href="/about#contact">Send us a message</PageLink>. If a question
          looks wrong, use <strong>Report a problem</strong> on the question itself.
        </p>
      </GuideSection>
    </>
  );
}

function Answer({
  question,
  children,
}: {
  question: string;
  children: ReactNode;
}) {
  return (
    <div>
      <dt className="font-semibold">{question}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}
