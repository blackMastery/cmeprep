import { DEFAULT_PASS_PCT } from "@/lib/courses-core";
import {
  AdminScreenshot,
  GuideSection,
  LIST,
  PageLink,
  STEPS,
  Warning,
} from "@/components/guide/guide-parts";

export function CmeGuide() {
  return (
    <>
      <GuideSection id="build" title="Build a course">
        <AdminScreenshot name="cme" caption="The Status box lists what is missing before you can publish." />
        <ol className={STEPS}>
          <li>Go to <PageLink href="/admin/courses">CME</PageLink>. Enter a title and select <strong>Create draft</strong>.</li>
          <li>Add a description and a cover image, then select <strong>Save details</strong>.</li>
          <li>Under <strong>Add a module</strong>, enter a title and select <strong>Add module</strong>.</li>
          <li>In the module, choose a lesson type, enter a title and select <strong>Add</strong>.</li>
          <li>Select <strong>Edit</strong> on the lesson, add its content and select <strong>Save lesson</strong>.</li>
          <li>Use the arrows to put modules and lessons in order.</li>
          <li>Select <strong>Preview as learner</strong> to check the course.</li>
          <li>Select <strong>Publish course</strong>.</li>
        </ol>
        <p>CME courses are free for everyone with an account.</p>
      </GuideSection>

      <GuideSection id="lessons" title="Types of lesson">
        <ul className={LIST}>
          <li><strong>Video:</strong> MP4, up to 500 MB.</li>
          <li><strong>PDF:</strong> up to 50 MB. Save slides as a PDF first.</li>
          <li><strong>Image:</strong> JPEG, PNG or WebP, up to 10 MB.</li>
          <li><strong>Text:</strong> written in the editor. Select <strong>Preview</strong> to check how it looks.</li>
          <li><strong>Quiz:</strong> questions with one correct option each. Learners must pass to open the next module. The pass mark is {DEFAULT_PASS_PCT}% unless you change it.</li>
        </ul>
        <p>You can&apos;t change a lesson&apos;s type later. Add a new lesson instead.</p>
      </GuideSection>

      <GuideSection id="live" title="Change a live course">
        <Warning>Changes to a published course appear to learners straight away.</Warning>
        <p>If you add a quiz to an early module, learners who are already past it may be locked out of later modules until they pass it.</p>
        <p><strong>Unpublish</strong> takes the course off the site. You can also delete it: learners&apos; progress is kept, and you can bring the course back with <strong>Show deleted</strong>, then <strong>Restore course</strong>.</p>
      </GuideSection>
    </>
  );
}
