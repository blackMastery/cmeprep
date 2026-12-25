import { ORG_GRACE_DAYS, ORG_INVITE_TTL_DAYS } from "@/lib/orgs-core";
import {
  AdminScreenshot,
  GuideSection,
  LIST,
  PageLink,
  STEPS,
} from "@/components/guide/guide-parts";

export function OrganisationsGuide() {
  return (
    <>
      <GuideSection id="setup" title="Set up an organisation">
        <p>Use this for a school or hospital that pays by invoice.</p>
        <AdminScreenshot name="organisation" caption="An organisation's page: settings, subscriptions and people." />
        <ol className={STEPS}>
          <li>Go to <PageLink href="/admin/orgs">Orgs</PageLink>. Enter a name and select <strong>Create</strong>.</li>
          <li>Open the organisation and set its <strong>Seat cap</strong>: the most people it can have.</li>
          <li>When the invoice is paid, fill in <strong>Subscriptions</strong> and select <strong>Grant</strong>. Add one for each exam, or choose <strong>All exams (comp)</strong>.</li>
          <li>Under <strong>People</strong>, enter the email address of the person in charge, choose <strong>Org admin</strong> and select <strong>Invite</strong>.</li>
        </ol>
        <p>The org admin can then invite everyone else. An invitation works for {ORG_INVITE_TTL_DAYS} days.</p>
      </GuideSection>

      <GuideSection id="states" title="Active, grace and inactive">
        <ul className={LIST}>
          <li><strong>Active:</strong> members have access.</li>
          <li><strong>Grace period:</strong> the subscription has ended, but members keep access for {ORG_GRACE_DAYS} more days so there is time to renew.</li>
          <li><strong>Inactive:</strong> members have no access through the organisation.</li>
        </ul>
        <p>Cancelling a subscription ends access straight away, with no grace period.</p>
      </GuideSection>

      <GuideSection id="people" title="Manage people">
        <p><strong>Make admin</strong> and <strong>Make member</strong> change someone&apos;s role in the organisation. This doesn&apos;t let them into this admin panel. <strong>Remove</strong> takes them out and frees their seat. Invitations that haven&apos;t been accepted also use a seat.</p>
      </GuideSection>

      <GuideSection id="suspend" title="Suspend an organisation">
        <p><strong>Suspend organisation</strong> stops access for every member straight away, even if the subscription is paid. <strong>Lift suspension</strong> gives it back.</p>
      </GuideSection>
    </>
  );
}
