import type { ReactNode } from "react";
import { OSCE_DAILY_CAP } from "@/lib/osce-grading-core";
import { TRANSLATION_USER_DAILY_CAP } from "@/lib/translation-core";
import { TUTOR_DAILY_CAP } from "@/lib/tutor-core";
import {
  GuideSection,
  LIST,
  PageLink,
} from "@/components/guide/guide-parts";

export function Account() {
  return (
    <>
      <GuideSection id="profile" title="Profile and emails">
        <p>
          In your <PageLink href="/profile">profile</PageLink>, you can:
        </p>
        <ul className={LIST}>
          <li>change your name, and the name on your certificates</li>
          <li>
            choose the language for translating new tests, if translation is
            available
          </li>
          <li>
            choose which emails you get: access expiring, assignments, reports you
            sent and a weekly summary
          </li>
          <li>change your password</li>
          <li>see which exams you have access to, and until when</li>
        </ul>
        <p>
          Receipts, refunds and invitations are always sent. To log out, select the
          person icon at the top right.
        </p>
      </GuideSection>

      <GuideSection id="access" title="Free trial and paid access">
        <ul className={LIST}>
          <li>
            <strong>Free trial:</strong> you get a set number of short tests. Each
            one you start uses one, including those started from your study plan.
          </li>
          <li>
            <strong>Paid access:</strong>{" "}
            each purchase covers one exam for a set
            time. You pay once, through PayPal, and it doesn&apos;t renew by itself.
            Access starts straight after payment.
          </li>
          <li>
            <strong>Renewing:</strong> you can renew early without losing time. The
            new period is added to the end of your current one.
          </li>
          <li>
            <strong>Another exam:</strong>{" "}
            buy access to it separately. Your other
            exams aren&apos;t affected.
          </li>
        </ul>
        <p>
          See the <PageLink href="/#pricing">plans and prices</PageLink>.
        </p>
      </GuideSection>

      <GuideSection id="limits" title="Daily limits">
        <p>
          Features that use AI have a daily limit for each student. Limits reset at
          midnight, Guyana time.
        </p>
        <dl className="divide-y divide-border rounded-xl border border-border bg-card px-4">
          <Limit name="AI tutor">{TUTOR_DAILY_CAP} questions</Limit>
          <Limit name="OSCE stations">{OSCE_DAILY_CAP} answers marked</Limit>
          <Limit name="Translate">{TRANSLATION_USER_DAILY_CAP} new translations</Limit>
        </dl>
      </GuideSection>
    </>
  );
}

function Limit({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-3">
      <dt className="font-medium">{name}</dt>
      <dd>{children}</dd>
    </div>
  );
}
