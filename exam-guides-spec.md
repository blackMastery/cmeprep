# Exam guides: spec

Status: approved and built, 2026-12-29.

An admin writes a guide for an exam. Students who have paid for that exam read
it on the site. The model is `CMEQbank_Exam_Guides (1).docx`: nine exams, each
with a subtitle and two sections.

## Decisions

| Topic | Decision |
| --- | --- |
| Format | A page on the site, written in the rich text editor. No file upload. |
| Structure | Fixed: subtitle, About the exam, How prediction questions can help, Facts checked on. |
| Who reads it | The paid documents rule: active subscribers to the exam, members of an organisation that covers it, admins. Not trial users or expired subscribers. |
| Everyone else | Sees "Exam guide included" on Resources with Get access. Never any guide text. |
| Publishing | Private drafts, publish, unpublish, earlier versions. |
| To publish | Both sections and the checked date. The subtitle is optional. |
| Stale facts | Students see the checked date. Admins see a flag after 90 days. |
| Disclaimer | One shared notice under every guide, edited in Settings. |
| Where students find it | Resources, dashboard, purchase success page. |
| New exams | "Create and write guide" button beside "Add exam". |
| Who writes | Platform admins only, for any exam including organisations' private ones. |
| The nine guides | Pasted in by hand. |
| Question counts | Typed by hand. |
| End of the guide | "Start a practice test" with the exam selected. |

## Admin screens

**`/admin/exams`**
- The create form gets a second button, "Create and write guide". It creates
  the exam, then opens the guide editor.
- Each exam card shows one guide status: No guide, Draft, Published, or
  "Check facts" when the published guide is over 90 days old.

**`/admin/exams/[id]`**: a Guide card with the status, checked date, whether
there are unpublished changes, and a link to the editor.

**`/admin/exams/[id]/guide`**: the editor.
- Subtitle (140 characters), two rich text boxes, and a date that can't be in
  the future.
- Save draft, Preview, Publish and, when a guide is live, Unpublish.
- Save draft accepts missing parts. Publish lists what is missing.
- "Earlier versions" opens an old version in the editor. Nothing changes for
  students until it is published.
- If another admin has saved since the page was opened, the save is refused
  and the typed text stays on screen.
- Leaving with unsaved changes gives a warning.

**Settings**: a new "Exam guide notice" page holding the shared disclaimer. The
starting text is the file's closing "Please note" plus its "confirm fees and
dates before you pay or travel" line.

**Re-checking facts**: change the date and publish. If there is an unfinished
draft, open the published version from Earlier versions, change the date there
and publish that. The draft stays in the history.

## Student screens

**`/resources/guides/[examId]`**: exam name, subtitle, checked date, the two
sections, the shared notice, then "Start a practice test".
- Without access, the page shows the locked card and Get access, no guide text.
- An unknown exam, another organisation's private exam, or an exam with no
  published guide gives a 404.

**Resources**: the guide is the first item on an exam's card. Locked cards say
"Exam guide included" next to the document count. An exam with a guide but no
documents now appears here.

**Dashboard**: a "Your exam guides" card with up to three guides, in catalogue
order, and "See all". Hidden when there are none.

**Purchase success**: "Read your exam guide" when the exam just bought has one.
An all-access purchase links to Resources.

**New test**: `/tests/new?exam=<id>` selects that exam. An unknown or locked id
is ignored. This is new, because the page takes no parameters today.

## Data

New table `exam_guide_versions`, following `site_content_versions`:

| Column | Notes |
| --- | --- |
| `exam_id` | references `exams`, on delete cascade |
| `version` | primary key with `exam_id`, so two saves from the same base can't both succeed |
| `state` | `draft`, `published` or `withdrawn` |
| `subtitle`, `about`, `questions_help` | text; the sections are Markdown |
| `checked_on` | date, null allowed in drafts only |
| `created_by`, `created_at` | |

- Rows are only ever inserted. Save draft, Publish and Unpublish each add one.
- **Students get the newest row that is not a draft, if it is `published`.** The
  editor opens the newest row of any state.
- A view, `exam_guide_status`, returns one row per exam without the text, for
  lists, badges and the dashboard.
- Row-level security is on with no policies. Client roles have no access, and
  `service_role` gets `select` and `insert`. The view is `service_role` only.

## Code

- `lib/exam-guides-core.ts`: pure rules (field limits, what is missing to
  publish, which version is live, staleness). Unit-tested.
- `lib/exam-guides.ts`: server-only reads. The function that returns guide text
  takes the reader and applies `examDocumentAccessFor` itself, so a page can't
  forget the check.
- `app/admin/exams/[id]/guide/`: page and actions. Each action calls
  `requireAdmin()` first and writes an audit entry (`exam_guide.save_draft`,
  `.publish`, `.unpublish`) with no guide text in it.
- Reuse the Settings rich text editor and the `RichText` renderer.
- Update `lib/supabase/types.ts`, the admin how-to for exams, `README.md` and
  `CLAUDE.md`.

## Edge cases

- **Exam withdrawn from sale:** people who bought it keep the guide. Others no
  longer see the exam.
- **Subscription ends or is refunded:** the guide locks on the next page load.
- **Exam deleted:** already possible only for an unsold exam with no
  specialties or documents. Its guide goes too, and the confirmation says so.
- **Migration not yet applied:** Resources, dashboard and checkout behave as if
  no guides exist. The editor says saving isn't available.

## Tests

- Unit: publish requirements, live-version selection (draft after publish,
  withdrawn, republished), the 90-day boundary, future dates, field limits.
- Access: subscriber, other exam's subscriber, trial, trial user who has just
  bought, expired, organisation member, another organisation's private exam,
  admin.
- Locked responses contain no guide text or subtitle.
- Migration run in a throwaway Postgres: grants, duplicate version refused,
  update and delete refused.
- Editor and student page checked in a browser, including at phone width.

## Not in this version

File attachments, Word import, automatic question counts, update emails or
badges, AI tutor access, translation, a print layout, related-exam cards, and
guides written by organisation admins.

## Correct when pasting

The code can't catch these conflicts in the Word file:

1. **NCLEX-RN and NCLEX-PN** say the set has no six-question case studies. The
   site now supports them, so change this if you have published any.
2. **OSCE stations:** PLAB 2 says "over 1,000", while CAMC and MBBS say 100.
3. **MBBS:** its own section says "1,000 original questions written with AI".
   CAMC describes the same set as "over 1,000", written by Residents with
   assistance from AI.
4. **PLAB 1, PLAB 2, Step 2 CK and MCAT:** "prediction set over 1,000" is
   missing "has".
5. **NCLEX fees** rise on 1 February 2027, inside the 90-day window, so the
   flag won't prompt you in time.
