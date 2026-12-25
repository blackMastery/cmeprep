import { OSCE_DAILY_CAP } from "@/lib/osce-grading-core";
import { TUTOR_DAILY_CAP } from "@/lib/tutor-core";
import {
  AdminScreenshot,
  GuideSection,
  LIST,
  PageLink,
  STEPS,
} from "@/components/guide/guide-parts";

export function AiGuide() {
  return (
    <>
      <GuideSection id="osce" title="OSCE marking">
        <p><PageLink href="/admin/osce">OSCE</PageLink> lists every answer the AI has marked, newest first, with today&apos;s total and any failures. Each student can have {OSCE_DAILY_CAP} answers marked a day.</p>
        <p>Select <strong>Grade reports</strong> to see marks that students disagree with. For each one:</p>
        <ol className={STEPS}>
          <li>Read the student&apos;s answer and note.</li>
          <li>Select <strong>View question</strong> and check the model answer. A model answer that is unclear or incomplete is the usual cause.</li>
          <li>Improve the model answer if you need to, then select <strong>Mark handled</strong>.</li>
        </ol>
        <p>This doesn&apos;t change the mark the student was given.</p>
      </GuideSection>

      <GuideSection id="tutor" title="AI tutor">
        <p><PageLink href="/admin/tutor">Tutor</PageLink> shows how much the AI tutor is used and what it costs. Costs are estimates. You can see the students who use it most, and the use of each AI model. Each student can ask {TUTOR_DAILY_CAP} questions a day.</p>
        <p>Select <strong>Feedback</strong> to read answers that students rated. Check the bad ones, then select <strong>Mark handled</strong>.</p>
      </GuideSection>

      <GuideSection id="translations" title="Translations">
        <AdminScreenshot name="translations" caption="Tick a language to offer it to students." />
        <p>A question is translated the first time a student asks for it. The translation is then saved and used for everyone. In <PageLink href="/admin/translations">Translations</PageLink> you can:</p>
        <ul className={LIST}>
          <li><strong>Turn a language on or off.</strong> If you turn one off, its saved translations are kept for when you turn it back on. <strong>Requests</strong> shows how many students asked for a language that is off.</li>
          <li><strong>Check a translation.</strong> Select <strong>View</strong> to compare it with the English.</li>
          <li><strong>Fix a bad translation.</strong> Select <strong>Regenerate</strong> to replace it. This is better than <strong>Delete</strong>, which leaves students with English until someone asks for it again.</li>
        </ul>
        <p><strong>Stale</strong> means the English was changed after it was translated.</p>
      </GuideSection>
    </>
  );
}
