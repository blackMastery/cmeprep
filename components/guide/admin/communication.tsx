import { MAX_SEND_ATTEMPTS } from "@/lib/email-core";
import {
  AdminScreenshot,
  GuideSection,
  LIST,
  PageLink,
  STEPS,
  Warning,
} from "@/components/guide/guide-parts";

export function CommunicationGuide() {
  return (
    <>
      <GuideSection id="messages" title="Messages">
        <p><PageLink href="/admin/messages">Messages</PageLink> come from the contact form on the About page.</p>
        <ol className={STEPS}>
          <li>Select the sender&apos;s email address to reply. This opens your own email app.</li>
          <li>Select <strong>Mark handled</strong> when you have finished. <strong>Reopen</strong> puts it back.</li>
        </ol>
        <Warning>Deleting a message is permanent. Copy anything you need first.</Warning>
      </GuideSection>

      <GuideSection id="reviews" title="Reviews">
        <AdminScreenshot name="reviews" caption="Reviews wait here until you publish or reject them." />
        <p><PageLink href="/admin/reviews">Reviews</PageLink> are what students write about the platform. Read each one, then select <strong>Publish</strong> or <strong>Reject</strong>. You can&apos;t edit a student&apos;s words.</p>
        <ul className={LIST}>
          <li><strong>Feature</strong> puts a published review on the home page.</li>
          <li><strong>Unpublish</strong> removes a review from the site.</li>
          <li><strong>Publish anyway</strong> reverses a rejection.</li>
        </ul>
      </GuideSection>

      <GuideSection id="emails" title="Emails">
        <AdminScreenshot name="emails" caption="The figures at the top show whether emails are being sent." />
        <p><PageLink href="/admin/emails">Emails</PageLink> lists every email the system has created, such as receipts, reminders and invitations.</p>
        <ul className={LIST}>
          <li><strong>Queued:</strong> waiting to be sent.</li>
          <li><strong>Sent:</strong> passed to the email service.</li>
          <li><strong>Skipped:</strong> not sent on purpose, for example because the person turned off that kind of email. <strong>Detail</strong> gives the reason.</li>
          <li><strong>Failed:</strong> the system tried {MAX_SEND_ATTEMPTS} times and stopped. Read <strong>Detail</strong>, fix the problem, then select <strong>Retry</strong>.</li>
        </ul>
        <p>If the page says <strong>Transport is log</strong>, no emails are being sent at all. Tell your developer if you see this on the live site.</p>
        <p>Emails are sent by themselves. You only need <strong>Run delivery</strong> or <strong>Run daily scan</strong> if the times at the top show that a job has stopped.</p>
        <Warning>These buttons can send real emails to students.</Warning>
      </GuideSection>

      <GuideSection id="test-email" title="Test an email">
        <p>Under <strong>Test a template</strong>, choose an email. Select <strong>Preview</strong> to see it here, or <strong>Send me a test</strong> to send a sample to your own address.</p>
      </GuideSection>
    </>
  );
}
