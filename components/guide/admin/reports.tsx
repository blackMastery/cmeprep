import {
  GuideSection,
  LIST,
  PageLink,
  STEPS,
} from "@/components/guide/guide-parts";

export function ReportsGuide() {
  return (
    <>
      <GuideSection id="queue" title="Review a report">
        <p>Students can report a question from a test, its review or their bookmarks. A red number next to <strong>Questions</strong> in the menu shows how many questions have open reports.</p>
        <ol className={STEPS}>
          <li>Go to <PageLink href="/admin/questions">Questions</PageLink> and select <strong>Reports</strong>.</li>
          <li>Select <strong>Show</strong> to see the correct answer, what students chose and the notes they wrote.</li>
          <li>Select <strong>Open in editor</strong> if the question needs a change. Tick <strong>Resolve … as fixed when I save</strong> to close its reports at the same time.</li>
          <li>If it doesn&apos;t need a change, choose an outcome, add a note and select <strong>Resolve question</strong>.</li>
        </ol>
        <p>Compare what students chose with the correct answer. If most of them chose the same &ldquo;wrong&rdquo; option, the answer key may be the problem.</p>
      </GuideSection>

      <GuideSection id="outcomes" title="Choose an outcome">
        <ul className={LIST}>
          <li><strong>Fixed:</strong> you corrected the question.</li>
          <li><strong>No change:</strong> the question is right as it is. Say why in the note, because it is shown again if someone reports the question later.</li>
          <li><strong>Not actionable:</strong> it can&apos;t be fixed, for example because the question is no longer used.</li>
        </ul>
        <p>Resolved questions move to the <strong>Resolved</strong> tab. A new report opens the question again. Reports about OSCE marking are separate: see <PageLink href="/admin/how-to/ai#osce">OSCE marking</PageLink>.</p>
      </GuideSection>
    </>
  );
}
