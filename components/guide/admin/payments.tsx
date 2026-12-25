import {
  AdminScreenshot,
  GuideSection,
  LIST,
  PageLink,
  STEPS,
  Warning,
} from "@/components/guide/guide-parts";

export function PaymentsGuide() {
  return (
    <>
      <GuideSection id="plans" title="Add or change a plan">
        <AdminScreenshot name="plans" caption="The form to add a plan. Existing plans are below it." />
        <p>Go to <PageLink href="/admin/plans">Plans</PageLink>. Plans are what students can buy, and they appear on the pricing section of the home page.</p>
        <ul className={LIST}>
          <li><strong>Price:</strong> in US dollars. 0 makes it a free plan.</li>
          <li><strong>Billing period line:</strong> the short text under the price, such as &ldquo;six months access&rdquo;.</li>
          <li><strong>Access duration:</strong> how many months of access the plan gives. A paid plan can&apos;t be bought without it.</li>
          <li><strong>Features:</strong> one on each line, up to eight.</li>
          <li><strong>Featured:</strong> shows &ldquo;Best value&rdquo;. Only one plan can have it.</li>
          <li><strong>Active:</strong> untick to stop showing the plan.</li>
        </ul>
        <Warning>Changes are live as soon as you save. To stop selling a plan, untick Active instead of deleting it.</Warning>
        <p>A price change doesn&apos;t affect people who have already paid.</p>
      </GuideSection>

      <GuideSection id="payments" title="Check payments">
        <p><PageLink href="/admin/payments">Payments</PageLink> lists every PayPal payment, with the buyer, exam, plan, amount and any refund. Filter by day, exam or status. Select a buyer to open their user page.</p>
        <p>The amounts are what PayPal actually took, which can differ from the plan&apos;s price today.</p>
      </GuideSection>

      <GuideSection id="unclaimed" title="Fix a payment without access">
        <p>An unclaimed payment is one where the person paid but didn&apos;t get access. The system tries to fix these every 15 minutes. If one is still there:</p>
        <ol className={STEPS}>
          <li>Go to <PageLink href="/admin/payments">Payments</PageLink>, tick <strong>Unclaimed only</strong> and select <strong>Filter</strong>.</li>
          <li>Read the red label for the reason.</li>
          <li>Ask your developer to look into it. If the student can&apos;t wait, <PageLink href="/admin/how-to/users#access">give them access</PageLink> yourself.</li>
        </ol>
        <Warning>If you give access by hand, tell your developer, so the student doesn&apos;t get the same access twice.</Warning>
      </GuideSection>

      <GuideSection id="refunds" title="Refunds">
        <p>You can&apos;t refund from this panel. Make the refund in PayPal, and it then appears here.</p>
        <ul className={LIST}>
          <li><strong>Full refund:</strong> the access that payment bought ends.</li>
          <li><strong>Partial refund:</strong> the person keeps their access.</li>
        </ul>
        <p>The buyer gets an email about the refund.</p>
      </GuideSection>
    </>
  );
}
