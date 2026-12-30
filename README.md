# cmeqbank.com

Practice questions and timed mock exams for medical board and exit
examinations. Next.js 16 (App Router) + Supabase + Tailwind v4 + shadcn/ui.

## What's built

- **Design system** — brand tokens (crimson `#7A1429`, teal `#1D9E75`, sun
  `#F5C944`, gold `#FDC391`, ink, blush) in Tailwind v4 `@theme inline`,
  Poppins for the wordmark/headings/question stems with
  Public Sans on body copy, the stethoscope logo lockup, ECG motif, pill
  buttons, light + dark.
- **Marketing page** — photo hero under a brand scrim, stats row, device shot
  with a sample answered question, problem / timed exams / examinations /
  outcomes sections, 3-tier pricing, CTA band, footer.
- **Auth** — register, email verification, login, forgot/reset password,
  banned-user gate, Google sign-in.
- **Test engine** — new-test wizard, timed take screen (question palette,
  flag-for-review, autosave + resume, keyboard nav), server-side scoring,
  results, and review mode.
- **Interactive questions and case studies** — the Next Generation NCLEX
  types, usable in any exam: highlight, matrix, drop-down, drag and drop,
  grouped multiple response, bow-tie and calculation, plus case studies (six
  questions sharing a patient chart that grows as you go). Written in the
  admin editors or imported from a workbook, by platform admins only.
  An on-screen calculator appears where it is needed.
- **OSCE stations** — open-ended questions graded by an AI judge
  (OpenAI, `lib/openai.ts`) against an admin-authored model answer:
  untimed sessions, per-station check-and-lock, binary verdicts feeding the
  normal stats, paid-only with a 50-grades/day cap, admin grading log and
  student "report this grade" flags. Requires `OPENAI_API_KEY`.
- **On-demand translation** — a Translate button on every question (take and
  review) that translates ONE question at a time into the student's language
  and caches it forever (`question_translations`); nothing is translated
  ahead of demand. Spanish ships enabled; ~20 languages are in the registry
  and switched on per language at `/admin/translations`, which also lists
  cached rows (with hash-based staleness), regenerates/deletes them, and
  shows spend and "request a language" counts. The OpenAI call lives in the
  `translate-question` Supabase Edge Function (secret-key only); the Next
  route enforces ownership, the enabled list and the daily caps. Requires
  `OPENAI_API_KEY` as a **function** secret (`supabase secrets set …`).
- **AI tutor** — a study chat at `/tutor`, grounded strictly in the client's
  ingested course materials: it cites the passages it used and refuses rather
  than guessing when a topic isn't covered. The retrieval and generation live
  in a separate FastAPI/LangGraph service (the `cmeprep-ai-tutor` repo, on
  Render); `app/api/tutor/chat` proxies its SSE stream and is the only place
  entitlement and the message caps are enforced. Trial users get
  `TUTOR_TRIAL_ALLOWANCE` questions in total, subscribers `TUTOR_DAILY_CAP`
  per day. Answers can be rated good/bad with optional detail, triaged at
  `/admin/tutor/feedback`. The same conversation is also reachable from a
  floating launcher on every authenticated page (SPEC §18) — hidden during
  exam and OSCE tests, shown in tutor-mode ones. Requires `TUTOR_API_URL` +
  `TUTOR_SHARED_SECRET`.

- **Dashboard** — attempted / accuracy / streak, weak areas, past tests,
  trial usage with upgrade prompt.

- **Exam documents** — per-exam syllabus and reference material, uploaded by
  admins on the exam page and read by students at `/resources`. Reading one
  is a *paid* benefit: trial breadth covers practice, not the syllabus, so a
  trial user sees the file count behind a lock and an upgrade prompt. Files
  live in a private bucket and are served by short-lived signed URLs minted
  only after the entitlement check.

- **Exam guides** — how to apply, what is tested and how the questions help,
  one per exam, written at `/admin/exams/[id]/guide` and read at
  `/resources/guides/[examId]`. Paid like the documents. Drafts, publishing
  and earlier versions; admins see a flag when the facts were last checked
  over 90 days ago. Design: [exam-guides-spec.md](exam-guides-spec.md).

- **Free guides** — written at `/admin/settings/guides` and read at `/guides`
  by anyone signed in. Any number, optionally about one public exam, with
  images and downloads (no videos), drafts and earlier versions. Students who
  opt in can be emailed when one is published.

- **Admin** — role-gated `/admin`: subjects CRUD with reorder and
  safe delete, question list (search, filters, pagination), question editor
  with dynamic option rows and a live student preview, publish/draft, soft
  delete, image upload to Supabase Storage, per-exam document uploads, and an
  audit log.

- **Website settings** — `/admin/settings` edits the contact details, the
  footer, the home, About and Teams copy, and the four policies. Every save is
  a new version that can be reopened and put back.

- **Payments** — PayPal one-time captures scoped per exam, with the money
  recorded in `payments` before any grant is attempted, amount-aware refunds,
  and a `pg_cron` reconciliation sweep at `/api/cron/reconcile`. Gaps are
  tracked in [payments-backlog.md](payments-backlog.md).

- **Email notifications** — receipts, refunds, access-expiry reminders,
  org invites/membership changes, assignment reminders and summaries,
  certificates, question-report outcomes and an opt-in weekly digest, all
  queued in `email_outbox`, sent immediately after the response, with
  `/api/cron/email` every five minutes as the retry net (Resend, or a log
  transport locally). Optional categories have per-user toggles on
  `/profile` and one-click unsubscribe links. Platform admins get contact
  messages immediately, a daily queue digest, import results, OpenAI
  failure alerts and admin-role changes; `/admin/emails` monitors the outbox
  and previews or test-sends any template. See
  [notifications-plan.md](notifications-plan.md).

**Not built yet:** admin analytics, an admin payments view, reconcile-sweep
alert emails, Sentry, CI, Playwright.

## Getting started

Requires Docker running (for local Supabase).

```bash
npm install
cp .env.example .env.local

npx supabase start        # prints your local URL + keys
npx supabase db reset     # applies migrations + seed

# paste the printed PUBLISHABLE_KEY / SECRET_KEY into .env.local
npm run dev
```

Verification and password-reset emails land in Mailpit at
http://127.0.0.1:54324 during local development.

### Social sign-in (Google)

The button on `/login` and `/register` needs OAuth credentials; without them
the provider answers with an error that surfaces on `/login?error=`.

1. **Google** — [console.cloud.google.com](https://console.cloud.google.com):
   configure the OAuth consent screen, then *APIs & Services → Credentials →
   Create credentials → OAuth client ID → Web application*. Authorized
   redirect URIs: `http://127.0.0.1:54321/auth/v1/callback` (local stack) and
   `https://<project-ref>.supabase.co/auth/v1/callback` (hosted).
2. **Local stack** — put the two values from `.env.example`
   (`SUPABASE_AUTH_EXTERNAL_…`) in a repo-root `.env` (gitignored; the
   Supabase CLI does not read `.env.local`), then restart with
   `npx supabase stop && npx supabase start`.
3. **Hosted project** — in the Supabase dashboard enable **Google** under
   *Authentication → Sign In / Providers* with the same credentials, and add
   `https://www.cmeqbank.com/auth/callback` to *Authentication → URL
   Configuration* — unlisted redirect targets silently fall back to the Site
   URL. (`supabase config push` now manages that allow-list; see
   `[remotes.prod]` in `supabase/config.toml`.)

LinkedIn is disabled for now — the developer app was never approved. Adding a
provider back means all three of: `[auth.external.…]` in `supabase/config.toml`,
`OAUTH_PROVIDERS` in `lib/validation.ts`, and the hosted dashboard.

Notes: an OAuth identity with the same **verified** email as an existing
account is linked into that account (Supabase default), so one user can hold
both login methods. OAuth-only users can still set a password from
*Profile → Security*, which simply adds an email+password login.

### Making yourself an admin

Register through the app, verify your email, then:

```sql
update profiles set role = 'admin' where id = '<your-user-uuid>';
```

## Commands

```bash
npm run dev            # dev server (Turbopack)
npm run build          # production build
npm run lint           # eslint
npx vitest run         # unit tests
npm run test:fuzz:api  # fuzzes the API; needs the local Supabase stack, and no other "next dev" here
npx tsc --noEmit       # typecheck
npx supabase db reset  # rebuild local DB from migrations + seed
```

## Architecture notes

### Next.js 16 specifics

`middleware.ts` is now **`proxy.ts`** (nodejs runtime only). `cookies()`,
`params`, and `searchParams` are Promises — synchronous access was removed in
v16. Route types come from `npx next typegen`.

### Security model

`proxy.ts` only refreshes the auth cookie and does cheap optimistic
redirects — the Next docs are explicit that it must not be the authorization
layer, since it runs on every prefetch. Real enforcement lives in three
places:

1. `app/(app)/layout.tsx` validates the session and loads the profile.
2. Route handlers verify the caller before using the service-role client.
3. Postgres RLS is the backstop on every table.

**Table privileges are granted explicitly** (migration `..._grants.sql`).
Tables created by the `postgres` role — which is what runs migrations —
inherit a default ACL with no `SELECT/INSERT/UPDATE/DELETE` for
`anon`/`authenticated`/`service_role`. Without those grants every query fails
with "permission denied", including from the service client.

**Answer correctness never reaches the browser mid-test.**
`question_options` is revoked from client roles entirely; students read
options through the `question_options_public` view, which has no `is_correct`
column. Only `lib/tests.ts` and `lib/results.ts` (both `server-only`, both
using the service client) read correctness, and results/review refuse to
serve it until the test is no longer `in_progress`. Explanations often state
the answer, so `questions.explanation` is not granted to client roles either;
only server code using the service client can read it. Interactive questions
(`question_ngn`), their keys (`question_ngn_keys`) and case charts are not
readable by client roles at all.

### Server-authoritative timing

`tests.expires_at` is set at creation. The client countdown corrects for
clock skew against the server time sent at render, so a tampered device clock
changes nothing. Submitting past the deadline (+30s network grace) is
rejected, and any expired test found by a read path is scored from its staged
answers rather than left hanging.

### Append-only attempts

Every submitted answer writes one immutable row, powering accuracy, weak
areas, and streaks without backfilling. In-progress selections live
separately in `test_answers` so `attempts` can keep `is_correct NOT NULL`.

The unique constraint on `attempts (test_id, question_id)` is deliberately
**not** partial: Postgres only uses a partial index for `ON CONFLICT` when the
statement repeats its predicate, which PostgREST cannot express — so a partial
index silently broke the submit upsert. NULL `test_id` (practice mode) still
repeats freely because Postgres treats NULLs as distinct.

### Scoring

Multi-correct questions are **all-or-nothing** by default: the selection must
match the correct set exactly. An exam set to partial credit (Admin → Exams →
Details) adds a point for each right choice and takes one off for each wrong
one, never below zero. The setting is copied onto each test when it is created
and locks once the exam has tests. A paper's score is the mean credit per
question.

Interactive questions earn partial credit in every exam, whatever that
setting says. Highlight and grouped questions take a point off for each wrong
choice; matrix, bow-tie, drop-down and drag and drop count only the right ones.
In a "because of" sentence, the effects count only if the cause is right. A
calculation is right or wrong. See `lib/scoring.ts` and its unit tests.
