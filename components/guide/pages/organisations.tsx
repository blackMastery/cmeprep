import {
  GuideSection,
  LIST,
} from "@/components/guide/guide-parts";

export function Organisations() {
  return (
    <>
      <GuideSection id="join" title="Join an organisation">
        <p>
          Your school or hospital may invite you to join its organisation. Sign in
          with the email address that was invited, then accept the invitation from
          the email or your dashboard. You can belong to one organisation at a
          time.
        </p>
      </GuideSection>

      <GuideSection id="assignments" title="Do an assignment">
        <p>
          Tests set for you are in{" "}
          <strong>Assignments</strong>, with the date they are due.
        </p>
        <ul className={LIST}>
          <li>
            Select <strong>Start</strong>. The questions and length are already
            chosen.
          </li>
          <li>
            You can switch between tutor and exam mode. Both count, but your
            organisation can see which one you used.
          </li>
          <li>
            You can still do an overdue assignment. Select{" "}
            <strong>Start late</strong>.
          </li>
          <li>
            You can retake an assignment. Your latest submitted score is the one
            that counts.
          </li>
        </ul>
      </GuideSection>

      <GuideSection id="sharing" title="What your organisation sees">
        <p>
          Your organisation&apos;s administrators can see your practice results
          and your <strong>Exam readiness</strong>: a score out of 100 with advice
          on what to do next. You may see it on your dashboard too.
        </p>
      </GuideSection>
    </>
  );
}
