import {
  GuideSection,
  PageLink,
  STEPS,
} from "@/components/guide/guide-parts";

export function Cme() {
  return (
    <>
      <GuideSection id="course" title="Take a course">
        <p>
          <PageLink href="/cme">CME</PageLink> courses are free with your account.
          Each has modules made up of lessons and quizzes.
        </p>
        <ol className={STEPS}>
          <li>
            Open a course and select <strong>Start course</strong>. Later, select{" "}
            <strong>Continue</strong> to carry on.
          </li>
          <li>
            Read or watch each lesson, then select <strong>Mark complete</strong>.
          </li>
          <li>
            Pass the quiz to unlock the next module. The pass mark is shown on the
            quiz. You can retake it as often as you like, and a retake can&apos;t
            undo a pass.
          </li>
          <li>
            Finish every lesson to get your certificate. Download it from the
            course or from{" "}
            <PageLink href="/cme/certificates">Certificates</PageLink>.
          </li>
        </ol>
      </GuideSection>

      <GuideSection id="certificates" title="Certificates">
        <p>
          We ask for the name to print on your certificate. You can correct it
          later in your profile, and your certificates are updated. Each one has a
          code that anyone can use to check it is real. Certificates show that you
          finished a course; they don&apos;t give CME credit.
        </p>
      </GuideSection>
    </>
  );
}
