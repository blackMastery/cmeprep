import {
  AdminScreenshot,
  GuideSection,
  LIST,
  PageLink,
  STEPS,
} from "@/components/guide/guide-parts";

export function QuestionsGuide() {
  return (
    <>
      <GuideSection id="write" title="Write a question">
        <AdminScreenshot name="question-editor" caption="The preview shows what students will see. Tick Show key to check the answer." />
        <ol className={STEPS}>
          <li>Go to <PageLink href="/admin/questions">Questions</PageLink> and select <strong>New question</strong>.</li>
          <li>Choose the exam, subject, type and difficulty.</li>
          <li>Write the question in <strong>Question stem</strong>.</li>
          <li>Add the answer options and mark which are correct.</li>
          <li>Write an explanation. Students see it after they answer in tutor mode, or after they submit in exam mode.</li>
          <li>Tick <strong>Published</strong> if it is ready, then select <strong>Create question</strong>. Leave it unticked to keep a draft.</li>
        </ol>
        <h3 className="font-display text-lg font-semibold">Types</h3>
        <ul className={LIST}>
          <li><strong>Single answer:</strong> exactly one correct option.</li>
          <li><strong>Multi answer:</strong> two or more correct options.</li>
          <li><strong>Image based:</strong> one correct option, and an image (PNG, JPEG or WebP, up to 5 MB).</li>
          <li><strong>OSCE (open answer):</strong> write a <strong>Model answer</strong> instead of options. The AI marks students against it, so include every finding, diagnosis and action you expect.</li>
          <li><strong>Interactive format:</strong> see <PageLink href="/admin/how-to/case-studies">Case studies and interactive questions</PageLink>.</li>
        </ul>
      </GuideSection>

      <GuideSection id="publish" title="Publish">
        <p>Students only ever see published questions. If a question can&apos;t be published, a message tells you what is missing.</p>
        <p>To publish or unpublish several, tick them in the list and use the buttons that appear. Questions with a problem are skipped.</p>
      </GuideSection>

      <GuideSection id="find" title="Find questions">
        <AdminScreenshot name="questions" caption="Filter the list by exam, subject, difficulty, type or status." />
        <p>Set the filters and select <strong>Filter</strong>. The search looks in question text and explanations. A label such as <strong>CS-01 · 3 of 6</strong> means the question belongs to a case study. Select the label to open the case.</p>
      </GuideSection>

      <GuideSection id="edit" title="Edit a question already in use">
        <p>You can change the wording at any time. Changing which answer is correct is different: tests already taken keep the scores they were given, so past reviews may no longer match them. You must tick a box to confirm.</p>
        <p>If students have reported the question, you can tick <strong>Resolve … as fixed when I save</strong>.</p>
      </GuideSection>

      <GuideSection id="delete" title="Delete and restore">
        <p>Deleted questions stop appearing in new tests, but stay in tests students have already taken. To bring one back, tick <strong>Deleted</strong> in the filters, select <strong>Filter</strong>, then <strong>Restore</strong>. It comes back as a draft.</p>
      </GuideSection>

      <GuideSection id="export" title="Export to Excel">
        <p>Set the filters, then select <strong>Export</strong>. The Excel file contains every question that matches. Case studies and interactive questions can&apos;t be exported. If any are left out, the <strong>Not exported</strong> sheet says how many.</p>
      </GuideSection>
    </>
  );
}
