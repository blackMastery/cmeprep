import {
  AdminScreenshot,
  GuideSection,
  LIST,
  PageLink,
} from "@/components/guide/guide-parts";

export function OverviewGuide() {
  return (
    <>
      <GuideSection id="menu" title="The admin menu">
        <AdminScreenshot name="overview" caption="The Overview is the first page of the admin panel." />
        <p>Use the menu on the left. On a phone, open it with the menu button at the top. <strong>Back to app</strong> takes you to the student side.</p>
        <p>A red number next to <strong>Questions</strong>, <strong>Payments</strong> or <strong>Reviews</strong> means something is waiting for you there. Reload the page to update the numbers.</p>
      </GuideSection>

      <GuideSection id="alerts" title="Alerts">
        <p>Alerts appear at the top only when something is wrong.</p>
        <ul className={LIST}>
          <li><strong>Payment captured without a grant:</strong> someone paid but has no access. The system tries again every 15 minutes. If the alert stays, see <PageLink href="/admin/how-to/payments#unclaimed">Fix a payment without access</PageLink>.</li>
          <li><strong>Unprocessed PayPal webhook event:</strong> a message from PayPal hasn&apos;t been handled yet. The system tries again by itself. Tell your developer if the number keeps growing, or if any are &ldquo;quarantined&rdquo;.</li>
          <li><strong>Reconcile sweep has not reported:</strong> the job that repairs payments has stopped running. Tell your developer.</li>
        </ul>
      </GuideSection>

      <GuideSection id="figures" title="Revenue and activity">
        <p>Choose a time range and an exam at the top. Figures for today are live. Everything else is updated overnight.</p>
        <ul className={LIST}>
          <li><strong>Revenue:</strong> money received, refunded and left over (net), by day, exam and plan. <strong>Export CSV</strong> downloads the figures for the range and exam you chose.</li>
          <li><strong>Engagement:</strong> how many people practised, how many tests they took and how accurate they were. The daily active users chart always covers every exam.</li>
          <li><strong>Content:</strong> totals for questions, drafts, users and more. Select one to open its page.</li>
        </ul>
        <p>Different currencies are never added together. Days start and end at midnight, Guyana time.</p>
      </GuideSection>

      <GuideSection id="quality" title="Question quality">
        <p>This section helps you find questions that need work.</p>
        <ul className={LIST}>
          <li><strong>Hardest questions:</strong> few students get these right. Check that the answer is correct and the explanation is clear.</li>
          <li><strong>Suspiciously easy:</strong> almost everyone gets these right. The question may give the answer away.</li>
          <li><strong>Never attempted:</strong> published questions that nobody has answered yet.</li>
          <li><strong>Coverage by subject:</strong> a high number of attempts per question means students practise that subject a lot and it needs more questions.</li>
        </ul>
      </GuideSection>
    </>
  );
}
