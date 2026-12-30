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

      <GuideSection id="guides" title="Write a free guide">
        <p><PageLink href="/admin/settings/guides">Free guides</PageLink> can be read by anyone who signs in. An exam&apos;s paid guide is separate: write that on the exam&apos;s own page.</p>
        <ol className={STEPS}>
          <li>Enter a title, choose an exam if the guide is about one, and select <strong>Create draft</strong>.</li>
          <li>Write the summary and the guide. Add pictures with the image button, because pasted ones are left out. Videos can&apos;t be added.</li>
          <li>Add any files students should download.</li>
          <li>Check the address. It can&apos;t change after the first publish.</li>
          <li>Select <strong>Preview</strong>, then <strong>Publish</strong>.</li>
        </ol>
        <ul className={LIST}>
          <li>Changes to a published guide stay private until you publish again.</li>
          <li><strong>Email students when I publish</strong> works once per guide. Emails go 30 minutes later, only to people who asked for them. Unpublish the guide to stop them.</li>
          <li>To delete a guide, unpublish it first. Deleting removes its text, earlier versions, images and files for good.</li>
        </ul>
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
