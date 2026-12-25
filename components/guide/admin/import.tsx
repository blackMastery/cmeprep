import { IMPORT_IMAGE_CAP, IMPORT_ROW_CAP } from "@/lib/admin/import-core";
import {
  AdminScreenshot,
  GuideSection,
  LIST,
  PageLink,
  STEPS,
  Warning,
} from "@/components/guide/guide-parts";

export function ImportGuide() {
  return (
    <>
      <GuideSection id="steps" title="Import a file">
        <AdminScreenshot name="import" caption="Choose what you are uploading before you download the template." />
        <ol className={STEPS}>
          <li>Go to <PageLink href="/admin/exams">Exams</PageLink>, select <strong>Manage</strong> on the exam, then <strong>Import questions</strong>.</li>
          <li>Choose what you are uploading.</li>
          <li>Select <strong>Download template</strong> and fill it in, with one question on each row.</li>
          <li>Upload the file and select <strong>Check file</strong>. Nothing is saved yet.</li>
          <li>Read the messages. Correct the file and upload it again if you need to.</li>
          <li>Select <strong>Import … drafts</strong>.</li>
          <li>Select <strong>Review drafts</strong> or <strong>Review case studies</strong>, check them and publish.</li>
        </ol>
        <p>A file can be up to 25 MB. Leave <strong>Create missing specialties and subjects</strong> ticked to add new names for you. Untick it if you want spelling mistakes to show as errors.</p>
        <Warning>Uploading the same file twice can add the same questions twice.</Warning>
      </GuideSection>

      <GuideSection id="standard" title="Standard questions">
        <p>For single answer, multi answer and OSCE questions. A file can have up to {IMPORT_ROW_CAP.toLocaleString("en")} questions, and up to {IMPORT_IMAGE_CAP} with images.</p>
        <ul className={LIST}>
          <li><strong>Type:</strong> write <code>{"single"}</code>, <code>{"multi"}</code> or <code>{"osce"}</code>. Blank means single.</li>
          <li><strong>Correct:</strong> write the letters of the correct options, such as <code>{"A"}</code> or <code>{"A,C"}</code>.</li>
          <li><strong>Model Answer:</strong> needed for OSCE questions only.</li>
          <li><strong>Image:</strong> put a picture in the cell, or paste a link that starts with https://.</li>
        </ul>
        <p>Rows with errors are skipped and the rest are imported. The example rows in the template are ignored if you leave them unchanged.</p>
      </GuideSection>

      <GuideSection id="interactive" title="Case studies and interactive questions">
        <p>One error stops the whole file, so nothing is imported until every row is right. The template&apos;s <strong>Guide</strong> sheet has an example of each type.</p>
        <ul className={LIST}>
          <li><strong>Sheets:</strong> put case studies on <strong>Case studies</strong> and single questions on <strong>Standalone items</strong>.</li>
          <li><strong>Case ID:</strong> use the same ID on all six rows of a case, and a different ID for each case.</li>
          <li><strong>Item #:</strong> number the rows of a case 1 to 6.</li>
          <li><strong>Exhibit:</strong> this is the patient chart. On each row, repeat the earlier text exactly and add the new text after it.</li>
          <li><strong>Correct answers:</strong> copy them word for word from the answer choices.</li>
          <li><strong>Highlight:</strong> each phrase must appear exactly once in the chart.</li>
          <li><strong>Blanks:</strong> use <code>{"[1]"}</code> and <code>{"[2]"}</code> for drop-downs, and <code>{"____"}</code> for drag and drop.</li>
        </ul>
      </GuideSection>

      <GuideSection id="problems" title="Fix common errors">
        <ul className={LIST}>
          <li><strong>&ldquo;This looks like a case-study file&rdquo;</strong> or <strong>&ldquo;a standard question file&rdquo;:</strong> choose the other upload type.</li>
          <li><strong>&ldquo;Correct answer … doesn&apos;t match&rdquo;:</strong> copy the answer exactly from the choices. The message shows the closest one.</li>
          <li><strong>&ldquo;A case study needs exactly six questions&rdquo;:</strong> add the missing rows, or check that the Case ID is the same on all six.</li>
        </ul>
      </GuideSection>
    </>
  );
}
