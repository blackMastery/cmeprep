import {
  AdminScreenshot,
  GuideSection,
  LIST,
  PageLink,
  STEPS,
  Warning,
} from "@/components/guide/guide-parts";

export function CaseStudiesGuide() {
  return (
    <>
      <GuideSection id="case" title="Write a case study">
        <p>A case study is six questions about one patient. They share a <strong>patient chart</strong> and are published together.</p>
        <AdminScreenshot name="case-editor" caption="Each chart panel appears from the question you choose, and then stays." />
        <ol className={STEPS}>
          <li>Go to <PageLink href="/admin/questions">Questions</PageLink>, then <strong>Case studies</strong>, then <strong>New case study</strong>.</li>
          <li>Choose the exam, and enter a Case ID and a title. Students never see the ID. They see the title only in review.</li>
          <li>Select <strong>Create case study</strong>.</li>
          <li>Select <strong>Add panel</strong> for each part of the chart. In <strong>Shows from</strong>, choose the question where it first appears. At least one panel must show from question 1.</li>
          <li>Select <strong>Save changes</strong>.</li>
          <li>Select <strong>Add question</strong> and write each of the six questions.</li>
          <li>Use the arrows to put them in order, then save.</li>
          <li>Select <strong>Publish</strong>. If you can&apos;t, the page says what is missing.</li>
        </ol>
        <Warning>Never write an answer in a chart panel. Later panels are hidden on screen, but a student could still find them in their browser.</Warning>
      </GuideSection>

      <GuideSection id="single" title="Write one interactive question">
        <ol className={STEPS}>
          <li>Go to <PageLink href="/admin/questions">Questions</PageLink> and select <strong>New question</strong>.</li>
          <li>Set <strong>Type</strong> to <strong>Interactive format</strong>, then choose the format.</li>
          <li>Fill in the fields. The note that starts with <strong>Still to do</strong> shows what is missing.</li>
          <li>Add a patient chart if the question needs one, and an explanation.</li>
          <li>Tick <strong>Published</strong> when it is ready, then select <strong>Create question</strong>.</li>
        </ol>
        <h3 className="font-display text-lg font-semibold">Tips</h3>
        <ul className={LIST}>
          <li><strong>Highlight:</strong> put <code>{"[[ ]]"}</code> around phrases students can select, and <code>{"[[* ]]"}</code> around the correct ones. For example: <code>{"Client is [[*restless]]. Skin is [[warm and dry]]."}</code></li>
          <li><strong>Drop-down and drag and drop:</strong> for &ldquo;X because of Y&rdquo; sentences, turn on <strong>Cause and effect scoring</strong> and choose which blank is the cause.</li>
          <li><strong>Calculation:</strong> only the exact answer is right, unless you fill in <strong>Accept from</strong> and <strong>Accept to</strong>.</li>
        </ul>
      </GuideSection>

      <GuideSection id="changes" title="Change one already in use">
        <p>This is what happens to tests students have already started or taken:</p>
        <ul className={LIST}>
          <li><strong>Change an interactive question&apos;s choices or answers:</strong> those tests keep the old version.</li>
          <li><strong>Change or remove a chart panel:</strong> those tests change too.</li>
          <li><strong>Reorder the questions in a case:</strong> those tests keep their order.</li>
          <li><strong>Unpublish or delete a case:</strong> those tests keep it. New tests don&apos;t use it.</li>
        </ul>
        <p>If a save fails and a question becomes a draft, new tests stop using the whole case. Open the question and save it again.</p>
      </GuideSection>
    </>
  );
}
