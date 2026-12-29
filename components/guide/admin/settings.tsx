import {
  GuideSection,
  LIST,
  PageLink,
  STEPS,
  Warning,
} from "@/components/guide/guide-parts";

export function SettingsGuide() {
  return (
    <>
      <GuideSection id="edit" title="Edit a page">
        <p><PageLink href="/admin/settings">Settings</PageLink> holds the text of the home, About and Teams pages, the footer, your contact details and the policies.</p>
        <ol className={STEPS}>
          <li>Choose what you want to edit.</li>
          <li>Change the text. Long text has a toolbar for headings, bold, links, lists and tables. You can paste from Word. Select <strong>Preview</strong> to see how it will look.</li>
          <li>Select <strong>Save and publish</strong>. The change is live straight away.</li>
        </ol>
        <p>Prices and plans are not here. Change those under <PageLink href="/admin/plans">Plans</PageLink>.</p>
      </GuideSection>

      <GuideSection id="contact" title="Change your contact details">
        <p>Under <strong>Contact details</strong>, change the email address, WhatsApp number or social media links. The new details appear on every page, in the policies and in the emails the site sends.</p>
        <Warning>Replies to the site&apos;s emails go to this address. Check that you can receive mail there before you save.</Warning>
        <p>In other text, don&apos;t type these details yourself. Use <strong>Insert detail</strong> in the toolbar, or write <code>{"{{email}}"}</code> or <code>{"{{whatsapp}}"}</code>. The site fills them in, so they stay right when they change.</p>
      </GuideSection>

      <GuideSection id="policies" title="Change a policy">
        <ul className={LIST}>
          <li>Saving sets &ldquo;Last updated&rdquo; to today.</li>
          <li>Nobody is emailed. The terms promise at least 14 days&apos; notice of important changes, so tell your users first.</li>
          <li>The site records which version of the terms each person agreed to when they signed up by email.</li>
        </ul>
      </GuideSection>

      <GuideSection id="undo" title="Undo a change">
        <p>Every save is kept under <strong>Earlier versions</strong>. Select <strong>Open</strong> to read one, then <strong>Save and publish</strong> to put it back.</p>
      </GuideSection>
    </>
  );
}
