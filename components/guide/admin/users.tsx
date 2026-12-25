import {
  AdminScreenshot,
  GuideSection,
  LIST,
  PageLink,
  STEPS,
  Warning,
} from "@/components/guide/guide-parts";

export function UsersGuide() {
  return (
    <>
      <GuideSection id="find" title="Find a user">
        <p>Go to <PageLink href="/admin/users">Users</PageLink>. Search by name or email, or filter by role, then select <strong>View</strong>. You see how much the person has practised, their role and their subscriptions.</p>
        <ul className={LIST}>
          <li><strong>Trial:</strong> no paid access. They can take a small number of tests.</li>
          <li><strong>Student:</strong> has access to at least one exam.</li>
          <li><strong>Admin:</strong> can use everything in this panel.</li>
        </ul>
      </GuideSection>

      <GuideSection id="access" title="Give or change access">
        <AdminScreenshot name="user" caption="A user's page, with the form to grant a subscription." />
        <p>People who pay through PayPal get access by themselves. Use this form for a free or special arrangement:</p>
        <ol className={STEPS}>
          <li>Choose a plan, or <strong>Custom…</strong> to type your own name for it.</li>
          <li>Choose the examination. <strong>All exams (comp)</strong> gives access to everything.</li>
          <li>Leave <strong>Status</strong> as <strong>active</strong>.</li>
          <li>Check <strong>Access ends</strong>. The person keeps access until the end of that day.</li>
          <li>Select <strong>Grant subscription</strong>.</li>
        </ol>
        <p>To change access later, edit the subscription and save it. <strong>Cancel subscription</strong> ends access straight away, but doesn&apos;t refund any money: see <PageLink href="/admin/how-to/payments#refunds">Refunds</PageLink>.</p>
        <p>You don&apos;t need to change the role to <strong>Student</strong> yourself. It changes when access starts or ends.</p>
      </GuideSection>

      <GuideSection id="trial" title="Trial tests">
        <p>Change <strong>Trial test limit</strong> to give someone more free tests. <strong>Reset used tests to 0</strong> gives back the tests they have used.</p>
      </GuideSection>

      <GuideSection id="role" title="Make someone an admin">
        <p>Set <strong>Role</strong> to <strong>Admin</strong> and select <strong>Save role</strong>. To remove an admin, change the role back. You can&apos;t change your own role.</p>
        <Warning>An admin can see all users and payments, and change anything. Only give this role to people who need it.</Warning>
      </GuideSection>

      <GuideSection id="ban" title="Ban or unban">
        <p><strong>Ban user</strong> blocks someone from the site. They see a notice instead of their dashboard. Select <strong>Unban</strong> to let them back in. You can&apos;t ban yourself.</p>
      </GuideSection>
    </>
  );
}
