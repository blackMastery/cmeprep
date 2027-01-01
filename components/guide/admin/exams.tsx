import {
  AdminScreenshot,
  GuideSection,
  LIST,
  PageLink,
  STEPS,
  Warning,
} from "@/components/guide/guide-parts";

export function ExamsGuide() {
  return (
    <>
      <GuideSection id="structure" title="How content is organised">
        <p>Content has four levels: an <strong>exam</strong> contains <strong>specialties</strong>, a specialty contains <strong>subjects</strong>, and a subject contains <strong>questions</strong>. Students choose an exam and its subjects when they start a test.</p>
      </GuideSection>

      <GuideSection id="create" title="Create an exam">
        <AdminScreenshot name="exams" caption="The Exams page. Select Manage to open an exam." />
        <ol className={STEPS}>
          <li>Go to <PageLink href="/admin/exams">Exams</PageLink>. Enter a name and, if you like, a short code.</li>
          <li>Select <strong>Add exam</strong>, then <strong>Manage</strong>.</li>
          <li>Under <strong>Specialties</strong>, add at least one specialty.</li>
          <li>Select the number of subjects next to a specialty, then add its subjects.</li>
          <li>Add questions: <PageLink href="/admin/how-to/questions">write them</PageLink> or <PageLink href="/admin/how-to/import">import them from Excel</PageLink>. An import can create missing specialties and subjects for you.</li>
        </ol>
      </GuideSection>

      <GuideSection id="scoring" title="Choose the scoring">
        <p>On the exam&apos;s page, <strong>Select-all-that-apply scoring</strong> decides how those questions are marked:</p>
        <ul className={LIST}>
          <li><strong>All or nothing (standard):</strong> the student must choose exactly the right answers.</li>
          <li><strong>Partial credit (NCLEX):</strong> 1 point for each right choice, minus 1 for each wrong one, never below 0. This also adds the calculator to every question.</li>
        </ul>
        <Warning>Choose the scoring before anyone uses the exam. It locks as soon as someone starts a test, including you.</Warning>
      </GuideSection>

      <GuideSection id="guide" title="Write the exam guide">
        <p>A guide tells students how to apply, what the exam tests and how your questions help. Only students with paid access can read it. Everyone else sees that a guide is included.</p>
        <ol className={STEPS}>
          <li>On the exam&apos;s page, select <strong>Write guide</strong>. For a new exam, you can select <strong>Create and write guide</strong> instead of <strong>Add exam</strong>.</li>
          <li>Write or paste both sections. Headings and links come across from Word.</li>
          <li>Set <strong>Facts checked on</strong> to the day you checked the fees, dates and links.</li>
          <li>Select <strong>Save draft</strong> to keep it private, or <strong>Publish</strong> to show it to students.</li>
        </ol>
        <p>You can edit a published guide and save drafts without changing what students read. Use <strong>Earlier versions</strong> to bring back older text.</p>
        <p>After 90 days the exam shows <strong>Guide: check facts</strong>. Check the guide, change the date and publish. If a fee changes sooner, update it yourself.</p>
        <p>The note under every guide is in <PageLink href="/admin/settings/guideNotice">Settings</PageLink>.</p>
      </GuideSection>

      <GuideSection id="documents" title="Add documents">
        <p>Use <strong>Documents</strong> on the exam&apos;s page for a syllabus or other reference files. Upload a file, give it a title and select <strong>Add document</strong>. It can be a PDF, Word, PowerPoint, Excel or image file, up to 50 MB.</p>
        <p>A new document is visible straight away. Select <strong>Hide</strong> to take it off the student page. Only students with paid access can open documents. Trial users see how many there are.</p>
      </GuideSection>

      <GuideSection id="sale" title="Put it on sale or withdraw it">
        <p>Under <strong>Availability</strong>, select <strong>Offer at checkout</strong> to sell the exam, or <strong>Withdraw from sale</strong> to stop.</p>
        <p>An exam that is not for sale appears only in the admin area. You won&apos;t see it in <strong>New test</strong> or on other student pages either. People who already paid keep seeing it until their access ends.</p>
      </GuideSection>

      <GuideSection id="remove" title="Rename, reorder or delete">
        <ul className={LIST}>
          <li><strong>Rename:</strong> change the name and select <strong>Save</strong>.</li>
          <li><strong>Reorder:</strong> use the arrows on exams, specialties and subjects.</li>
          <li><strong>Delete an exam:</strong> first remove its specialties and documents. Its guide is deleted with it. You can&apos;t delete an exam that has been sold, so withdraw it from sale instead.</li>
          <li><strong>Delete a specialty or subject:</strong> it must be empty. A subject with deleted questions still counts as in use, because old tests need them.</li>
        </ul>
      </GuideSection>
    </>
  );
}
