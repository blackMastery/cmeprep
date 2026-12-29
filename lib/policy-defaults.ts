import type { SiteContent } from "@/lib/site-content-core";

/**
 * The policies as first published. /admin/settings shows and edits the current
 * ones: a saved version replaces the text here, so editing this file changes
 * nothing on a site where an admin has already saved that policy.
 *
 * Keep the privacy policy in step with the code: what is stored, which
 * companies handle it and which cookies and analytics run are all checkable
 * against supabase/migrations, lib/ and app/layout.tsx.
 *
 * Left out of it until the details are settled, because a [PLACEHOLDER] must
 * never reach a visitor: registered address, database region, how long AI
 * tutor and OSCE text and backups are kept, and whether the AI provider
 * trains on it.
 */
export const POLICY_DEFAULTS: Pick<
  SiteContent,
  "terms" | "refunds" | "disclaimer" | "privacy"
> = {
  terms: {
    title: "Terms of Use",
    description:
      "The agreement between you and CMEQbank: accounts, plans and payment, acceptable use, the AI tutor, and how disputes are handled.",
    body: `These terms are the agreement between you and Complete Medical Exams (CME) Prep Inc (“CMEQbank”, “we”, “us”) for using cmeqbank.com. By creating an account, taking a free test or buying a plan, you agree to them. If you do not agree, please do not use the service.

## 1. Who we are

CMEQbank is a trading name of Complete Medical Exams (CME) Prep Inc. You can reach us at {{email}} or on WhatsApp at {{whatsapp}}.

## 2. What we provide

CMEQbank is an online study service for people preparing for medical and nursing examinations. Depending on your plan and exam, it includes practice questions with explanations, timed mock exams, OSCE stations, progress reports and an AI tutor.

We add, correct and retire questions over time. We will not take away a main feature of a plan you have already paid for unless we have to for legal, safety or security reasons. If we do, the refund policy applies.

## 3. Study help only

- **No guarantee.** We do not promise that you will pass, reach a score, or see any question or topic in your exam. Predictions and readiness scores are study guidance. See the [exam disclaimer](/disclaimer).
- **Not medical advice.** Our content is for exam study. Do not use it to diagnose or treat anyone. Follow current local guidelines and your supervisors.
- **Check dates and rules.** Exam content, fees and dates change. The exam body’s own website is always the final word.

## 4. Your account

You must be at least 18 to open an account, unless your school gives you access under an agreement with us. Give us correct details and keep your password private. One account is for one person. Tell us straight away if you think someone else has used your account.

## 5. Plans, prices and payment

- Prices are shown in US dollars before you pay. Any tax we have to charge is shown at checkout.
- Each paid plan covers one examination, which you choose when you buy.
- You pay once, through PayPal. Access starts when payment is confirmed and lasts for the period shown for your plan.
- **Plans do not renew automatically.** When your access ends, we do not charge you again unless you buy another plan.
- Your bank or PayPal may add its own currency or card charges. We do not control these.
- If we change a price, the change does not affect a plan you have already bought.

Our [refund policy](/refunds) is part of these terms.

## 6. What you may not do

- Share, sell or lend your account.
- Copy, record, download in bulk, republish or sell our questions, explanations or other content.
- Use automated tools to collect our content, or use it to train or build an AI system or a competing product.
- **Post, send or ask us for real exam questions or answers remembered from an exam.** This can break exam rules and the law. We will remove them.
- Enter names or details that could identify a real patient.
- Try to get around usage limits, break our security or disturb the service for others.
- Post anything unlawful, abusive or misleading, including false reviews.

## 7. The AI tutor and AI marking

The tutor and the OSCE feedback are produced by artificial intelligence, not a person. They can be wrong or out of date, so check important points against the source shown or a trusted reference. OSCE marks are practice feedback, not an official result. Daily limits are shown on the plan page.

## 8. Our content and yours

We, or those who license content to us, own the service and everything in it. While your access lasts, you may use it for your own personal study. You get no other rights in it.

You keep ownership of what you write, such as notes, OSCE answers and reviews. You allow us to store and process it to run the service. If you post a public review, you also allow us to show it on our site and in our marketing. You can ask us to remove it at any time.

If you believe something on our site copies your work, write to {{email}} with a link to it and proof that it is yours.

## 9. Suspending or closing an account

You can close your account at any time by emailing us. We may suspend or close an account that seriously or repeatedly breaks these terms. Where we can, we will warn you first, give the reason and let you reply. If we close a paid account without a serious breach on your side, we refund the unused part of your plan.

## 10. If something goes wrong

We provide the service with reasonable care and skill, but we cannot promise that it will never have errors or interruptions. If it does not work as described, tell us so that we can fix it. If we cannot fix it within a reasonable time, the refund policy applies.

We are responsible for loss that you suffer because we broke these terms or did not use reasonable care, where that loss was foreseeable. We are not responsible for loss caused by events outside our reasonable control, or for exam results, exam fees, travel costs or lost earnings that follow from an exam result. Our total responsibility to you for a plan is limited to the greater of US$100 and what you paid for that plan.

**Nothing in these terms limits our responsibility for death or personal injury caused by our negligence, for fraud, or for anything else the law does not allow us to limit.** Your rights as a consumer are not affected.

## 11. Changes to these terms

We may update these terms, for example when the law or the service changes. We will post the new version here with its date and email you about important changes at least 14 days ahead. If a change puts you at a real disadvantage during a paid plan, you may cancel and get a refund for the unused time.

## 12. Law and disputes

Please contact us first, because most problems can be solved by email. We aim to reply to complaints within 14 days.

The law of Guyana applies to these terms, and the courts of Guyana can hear disputes. If you are a consumer living elsewhere, you also keep any protection that your own country’s law gives you and does not allow a contract to remove, including any right to use your local courts.

## 13. General

If a court finds one part of these terms invalid, the rest still applies. If we delay in using a right, we do not lose it. We may transfer our business and this agreement to another company if your rights stay the same. You may not transfer your account. Schools and other organisations also need a signed agreement with us, and that agreement takes priority over these terms where the two differ.`,
  },
  refunds: {
    title: "Refund Policy",
    description:
      "When you can get your money back for a CMEQbank plan, how to ask, and how long a refund takes.",
    body: `You can get a full refund within 7 days of paying if you have answered no more than 100 questions on that plan. Consumers in the UK and the European Economic Area have 14 days, with no question limit. Email {{email}}. You do not have to give a reason.

## When we refund you

| Situation | What you get back |
| --- | --- |
| You ask within 7 days of paying and have answered 100 questions or fewer | Full refund |
| You are a consumer in the UK or the European Economic Area and you cancel within 14 days of buying | Full refund, however many questions you have answered |
| You were charged twice or by mistake | Full refund of the extra payment |
| You paid but we could not give you access | Full refund |
| The service has a serious fault or is not as described, and we cannot fix it within a reasonable time | Refund for the unused time, or more where the law gives you more |
| We stop offering your plan or your exam while your access is running | Refund for the unused time |

“Unused time” means the days left on your plan divided by the total days, multiplied by what you paid.

## When we normally do not

Outside the situations above, we do not normally refund a plan because:

- you did not pass, or did not get the score you wanted
- your exam date changed, or you decided not to sit the exam
- you did not use the plan
- we closed your account because you seriously broke the [terms of use](/terms).

If you have had an illness, bereavement or similar difficulty, write to us anyway. We will look at it individually.

## How to ask

Email {{email}} from the address on your account. Tell us the plan, the date you paid and, if you have it, the PayPal transaction number. You can use these words:

> I want to cancel my CMEQbank plan for [exam], bought on [date], and have my payment refunded. My name is [name] and my account email is [email].

We will confirm that we have your request. We pay approved refunds within 14 days of your request, to the PayPal account or card you paid with. We do not charge a fee for a refund. Your access to the plan ends when the refund is made.

## Trials, free tests and renewals

The free trial and free tests cost nothing, so there is nothing to refund. Paid plans end by themselves and do not renew, so you do not need to cancel to avoid another charge.

## School and hospital plans

Refunds for an organisation’s plan are set out in its signed agreement with us.

## Your legal rights

This policy adds to your rights under consumer law. It does not replace them. You can also use PayPal’s own dispute process, but please write to us first, as it is usually quicker.`,
  },
  disclaimer: {
    title: "Exam Disclaimer",
    description:
      "CMEQbank is an independent study service, not affiliated with any examination body. What our predictions and scores do and do not mean.",
    body: `CMEQbank is an independent study service. We are not affiliated with, endorsed by or approved by any examination body, and our questions are not official exam questions.

## Exam names

We use exam names only to say which exam our study material is for. They belong to their owners.

| Exam | Run by |
| --- | --- |
| USMLE® | A joint program of the Federation of State Medical Boards and the National Board of Medical Examiners |
| NCLEX-RN® | National Council of State Boards of Nursing |
| PLAB | General Medical Council (UK) |
| CAMC | Caribbean Association of Medical Councils |
| MBBS exit exams | The university or authority that sets each exam |

None of these organisations sponsors, reviews or endorses CMEQbank.

## Predictions are not promises

When we say a topic is “predicted” or “likely”, we mean that we think it is worth studying, based on published exam outlines and similar public information. **Predictions are study guidance, not a guarantee.** We do not know what will be in any exam. Your exam may include topics we did not predict and leave out topics we did.

Study the whole syllabus. Do not rely only on our predictions.

## Scores are not results

Practice scores, readiness scores and AI marks for OSCE stations show how you did on our material. They are not official marks and do not tell you whether you will pass. Reviews describe one person’s experience, and yours may be different.

## AI and medical content

Some material may be prepared with the help of AI, and the AI tutor’s answers are written by a machine. Mistakes can happen and guidelines change. If you find an error, tell us at {{email}} and we will check it.

Our content is for exam study. It is not medical advice and must not be used to treat patients.`,
  },
  privacy: {
    title: "Privacy Policy",
    description:
      "What CMEQbank collects when you use the site, why, who else handles it, how long we keep it, and what you can ask us to do.",
    body: `This policy explains what we collect when you use cmeqbank.com, why, who else handles it, and what you can ask us to do. We do not sell your personal data.

## 1. Who is responsible

Complete Medical Exams (CME) Prep Inc, trading as CMEQbank, decides how your data is used. For any privacy question, email {{email}}.

If your school or hospital gave you access, section 8 also applies.

## 2. What we collect

| What | Details |
| --- | --- |
| Account | Your name, email address and password. The password is stored only in hashed form, so we cannot read it. |
| Google sign-in | If you choose “Continue with Google”, Google gives us your name, email address and basic profile details. We do not get your Google password. |
| Study activity | Tests, answers, time spent, scores, bookmarks, notes, weak topics and readiness scores |
| Free tests | Your email address, score, weak topics and the link that brought you to the test |
| AI tutor and OSCE answers | The questions and answers you type, and the replies and marks you get |
| Purchases | Your plan, exam, access dates and the PayPal transaction reference. PayPal handles your card and bank details. We never see them. |
| Messages | What you send us by email, contact form, WhatsApp or social media |
| Exam results and reviews | Only what you choose to tell us, such as whether you passed |
| Technical records | Records needed to run and protect the site, such as your internet address and the time of a request |

Please do not send us health information about yourself, or anything that could identify a patient. This includes text you type into the AI tutor and OSCE stations.

## 3. Why we use it

| Purpose | Our legal reason |
| --- | --- |
| Run your account, tests, results and paid plan | Our contract with you |
| Send your free test result when you ask for it | Your request |
| Run the AI tutor and mark OSCE answers | Our contract with you |
| Send account emails, such as password resets and changes to our terms | Our contract with you and our legal duties |
| Send study tips and offers | Your consent, which you can withdraw at any time |
| Fix faults, improve questions and prevent misuse | Our legitimate interest in a safe and accurate service |
| Publish a review or exam result with your name | Your consent |
| Keep purchase and tax records | Our legal duties |

We may use combined figures that do not identify anyone, such as the average score on a question or the share of users who told us that they passed.

Scores and readiness figures are worked out automatically to guide your study. We do not use them to make decisions that have a legal or similarly serious effect on you.

## 4. The AI tutor and AI marking

When you use the AI tutor or submit an OSCE answer, the text you type is sent to OpenAI, which produces the reply. We send only what is needed for that.

## 5. Marketing emails

We send study tips and offers only if you tick the box to ask for them. Every marketing email has a way to stop, or you can write to {{email}}. We stop within 10 business days at the latest. You will still get emails you need, such as payment confirmations.

## 6. Cookies and tracking

We set only the cookies needed to log you in and keep you logged in. We use Vercel Web Analytics to count page visits, and it does not use cookies. We do not use advertising cookies or tracking pixels. If this changes, we will update this policy first and ask for your consent where the law requires it.

## 7. Who else handles your data

| Company | What it does for us |
| --- | --- |
| Supabase | Database, logins and image storage |
| Vercel | Website hosting |
| PayPal | Payments, under its own privacy policy |
| OpenAI | AI tutor replies and OSCE feedback |
| Resend | Account emails, test results and, if you agree, marketing emails |
| Google | Sign-in, only if you choose it |
| WhatsApp | Messages, only if you contact us there. In a WhatsApp group, other members can see your phone number. |

We may also share data with our professional advisers, with authorities when the law requires it, or with a buyer if the business is sold. A buyer would have to respect this policy.

These companies may store or process data in other countries, including the United States. Where the law requires it, we use recognised safeguards for these transfers, such as standard contractual clauses. You can ask us for details.

## 8. If your school or hospital gave you access

Your organisation decides who gets a place on its plan. Its administrators can see your name, email address, activity, scores and readiness score. They cannot see your password. For this data, we act on your organisation’s instructions, so ask your organisation first about access, correction or deletion. We will help it to respond.

## 9. How long we keep it

| Data | How long |
| --- | --- |
| Account and study history | While your account is open. Deleted within 30 days after you ask us to close it. |
| Unused accounts | Deleted after 3 years without a login. We email you first. |
| Free test details | 12 months, or until you unsubscribe if you agreed to marketing |
| Support messages | 2 years after the matter is closed |
| Purchase records | 7 years, for accounting and tax |

If you unsubscribe, we keep your email address on a short “do not contact” list so that we do not write to you again.

## 10. Your rights

Wherever you live, you can ask us to:

- give you a copy of your data, in a form you can move elsewhere
- correct it or delete it
- limit how we use it, or stop using it for marketing
- explain an automatic score.

You can also withdraw consent at any time, and object to any use that relies on our legitimate interest. Email {{email}} from the address on your account. It is free, and we reply within one month. If a request is complex, we may need up to two more months and will tell you why. Deleting your account ends any paid access, and your study history cannot be restored.

If you are not happy with our answer, you can complain to the data protection authority where you live. In the UK, this is the Information Commissioner’s Office.

## 11. Security

The site uses an encrypted connection. Passwords are hashed, and database rules let you read only your own records. No system is perfectly safe. If a breach is likely to put you at high risk, we will tell you without undue delay and explain what to do.

## 12. Children

CMEQbank is for students and qualified staff in medicine and nursing. You must be 18 or over to open your own account. A school may give access to a student under 18 only if it has the permission the law requires. If you think a child has given us data without that permission, tell us and we will delete it.

## 13. Changes

We will post changes here with a new date. We will email you about important changes before they take effect.`,
  },
};
