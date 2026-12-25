# Case Study Questions and NCLEX-RN — Build Specification

Adds case studies, six interactive question formats and dosage calculation
questions to cmeqbank as **additional question types that any exam can use**,
with partial-credit scoring and admin tools. NCLEX-RN is the first exam to use
them. Existing exams must behave and score exactly as today.

**Guiding rule: this is a question-type feature, not a nursing feature.** The new
types are uploaded from the same import page, picked by the same test wizard,
answered in the same test screen and reviewed on the same results pages. One
test can mix them with the existing multiple-choice types. Do not build a
separate case-study or nursing area, and do not tie the types to NCLEX in code,
labels or checks. Only one thing is NCLEX-specific: the
`nclex` scoring profile for select-all-that-apply (§5).

"NGN" and `ngn` below are only the internal name for the interactive formats.

Written 2026-12-23, revised 2026-12-24, against commit `9c8eb27`. Nothing here is built yet.

## 1. Summary of decisions

Scoring, access, release, navigation and case-count decisions were confirmed
with Kevon on 2026-12-23. The rest are defaults chosen so work can start.

| Area | Decision |
| --- | --- |
| Where students answer | The existing wizard and the existing `TestRunner` / `TutorRunner`. No separate case-study screen. Confirmed 2026-12-24 |
| Mixed tests | One test can contain existing question types, NGN formats and case studies together. Confirmed 2026-12-24 |
| Uploading | The admin picks the question type first, on the exam's existing import page. Confirmed 2026-12-24 |
| Which exams | **Any exam** can hold the new types, org private banks included. Only platform admins can upload or edit them in this version. Confirmed 2026-12-24 |
| OSCE | Stays its own mode: it is AI-graded, paid-only and untimed, so it is not mixed in |
| Placement | A normal `exams` row, "NCLEX-RN". Locked and assigned like any other exam |
| Payment | Same as every other exam: the buyer picks a plan, then picks NCLEX-RN at checkout. Same plans and prices; no new plan or payment code. Confirmed |
| Partial credit | NGN formats always earn it, in any exam. `exams.scoring_profile = 'nclex'` extends it to select-all-that-apply; copied to `tests` at creation so a later change never re-scores a paper |
| Question type | ONE new enum value, `ngn`. The seven formats are a `format` column, not separate enum values |
| Formats | `highlight`, `matrix`, `dropdown`, `dragdrop`, `grouped`, `bowtie`. Trend items are `matrix` with a chart |
| Dosage calculation | A seventh `format`, `numeric`: the student types a number. On-screen calculator included. Part of this build, confirmed 2026-12-24 |
| Select all that apply | Stays `mcq_multi`; scored +/− under the `nclex` profile, all-or-nothing elsewhere |
| Paper score | Each question has equal weight: the mean of `earned / possible`. Confirmed |
| `attempts.is_correct` | True only at full credit |
| Dashboard accuracy | Keeps counting fully correct answers. Partial credit shows on results and review only at launch. Confirmed |
| Cases | Always dealt whole: six items, consecutive, in order. Tests of 10 or more questions include one when available (§7) |
| Mock exam | **None.** Removed 2026-12-24. Every test, timed or untimed, is created in the existing wizard |
| Free trial | Standard questions, NGN formats and case studies within the existing 10-question trial limit. Confirmed |
| Explanation leak | M0 ships now, on its own, before any NCLEX work. Confirmed |
| Release | One launch after M5b; nothing goes on sale early (§2). Confirmed |
| Choosing questions | Specialty, then Client Needs category, using the current wizard. Confirmed |
| Cases at launch | The 3 that exist; more are added later. Confirmed |
| Editing NGN items | Every save writes a new immutable version; papers pin the version they were dealt |
| Result wording | "Practice score". Never "predicted NCLEX result" |

### Out of scope

- A separate mock exam: fixed paper, forward-only navigation or its own time limit
- Computerized adaptive testing (needs measured item difficulty)
- NCLEX-PN content, ordered response, questions with several number blanks
- Translation of NGN items and case items
- Authoring the new types by org admins (`/org/content`), and spreadsheet export of NGN items
- Writing or clinically reviewing content

## 2. Build order

| Stage | Milestone | Quoted hours |
| --- | --- | --- |
| 0 | M0 Close the explanation leak | not quoted |
| 1 | M1 Exam setup and full question pool | 2 |
| 1 | M2 Partial-credit scoring | 4 |
| 2 | M3 NGN data model and six formats | 12 |
| 2 | M4 Case studies in the existing test screen | 6 |
| 2 | M5 Question type at upload, and admin editing | 6 |
| 2 | M5b Dosage calculation questions and calculator | 5 |

### Release: one launch

M0 goes live straight away. M1–M5b are built and reviewed one at a time, but
students see nothing until all of them pass.

- New exams default to `is_active = true`. Turn NCLEX-RN **off** as soon as it
  is created in production.
- That flag only stops sales. It does not stop someone who already has access,
  such as a trial or all-access user, from starting a test. **Keep every NCLEX
  question and case as a draft in production until launch day.**
- Test published content on the local stack, not production.
- Launch day: publish cases, then questions; run the §10 checklist;
  then turn the exam on, which adds it to checkout.

Each milestone ends deployable. Gate for every one:
`npm run lint && npx tsc --noEmit && npx vitest run`, plus `npx next typegen`
after adding a route.

## 3. M0 — Close the explanation leak (do first)

**Problem.** `20260718000004_grants.sql` grants `authenticated` SELECT on the
whole `questions` table, and `questions_select` lets any signed-in user read
published rows. That includes `explanation`, even mid-exam. Of the 1,077 NCLEX
rows ready to import, 1,038 have explanations that begin `Answer: X)`, so the
answer key would be readable from a browser console. This affects current
exams too. `search_vec` is derived from the explanation and needs the same
treatment.

**Fix.** Column-level grants:

```sql
-- 20261224000001_hide_explanations.sql
-- explanation (and search_vec, derived from it) can state the answer.
-- Reads happen in server libs via the admin client, like is_correct.
revoke select on public.questions from anon, authenticated;
grant select (
  id, subject_id, type, difficulty, stem, image_path, is_published,
  deleted_at, created_by, created_at, updated_at, content_updated_at
) on public.questions to authenticated;
```

- `lib/bookmarks.ts` embeds `questions(… explanation …)` through the session
  client, so it **will break**. Read the bookmark ids under RLS, then load the
  questions through the admin client for those ids only. Keep the published,
  not-deleted and org-visibility rules that RLS was applying.
- Check `lib/translations.ts`, the one other module importing the server client.
- `security_invoker` views over `questions` need every column they touch in the
  grant list. The current ones use only listed columns; re-check when adding one.

**Accept when**
- [ ] A student session selecting `explanation` or `*` from `questions` gets "permission denied"
- [ ] Bookmarks, review, tutor reveal, wizard counts and dashboard still work

## 4. M1 — Exam setup and full question pool

### Schema

```sql
-- 20261224000002_nclex_scoring.sql
alter table exams add column scoring_profile text not null default 'standard'
  check (scoring_profile in ('standard', 'nclex'));

-- Frozen at creation: flipping the exam's profile must not re-score papers.
alter table tests add column scoring_profile text not null default 'standard'
  check (scoring_profile in ('standard', 'nclex'));

-- Null on every standard-profile row and on all history.
alter table attempts
  add column points_earned smallint,
  add column points_possible smallint,
  add constraint attempts_points_check check (
    num_nonnulls(points_earned, points_possible) in (0, 2)
    and (points_possible is null
         or (points_possible > 0
             and points_earned between 0 and points_possible))
  );
```

### Work

1. Add the scoring profile to the admin exam form. Lock it once the exam has tests.
2. **Remove the 500-row pool limit** in `app/api/tests/route.ts`
   (`query.limit(500)`). Raising the number is not enough: PostgREST's
   `max_rows` is 1,000 and the full bank is 1,077. Page with
   `.order("id").range(from, from + 999)` until a short page, as
   `lib/admin/taxonomy.ts` does. Fail the request on any page error rather
   than dealing from a partial pool.
3. Import `NCLEX_2026_TestPlan_562_import_ready.xlsx` from the exam's import
   page as **Standard questions** (§8), with auto-create on. Verified against the real parser: 562 valid rows,
   39 multi-answer, 3 images, 7 specialties, 38 subjects.
4. Before importing, move the one question filed under the specialty "Nursing"
   (breast self-examination), or it becomes a one-question specialty.

The 515-question bank is an optional extra and is **not** part of this build.
All its rows sit under one subject, "NCLEX-RN", so students could not
practise them by Client Needs category until they are sorted.

**Accept when**
- [ ] With more than 1,000 published questions, a question sorted last by id can be dealt
- [ ] 562 questions import as drafts and, on the local stack, publish and can be practised in exam and tutor mode
- [ ] An existing exam's paper scores the same as before

## 5. M2 — Partial-credit scoring

### Rules

Put these in `lib/scoring.ts` (pure, never imported by a Client Component).

| Rule | Points | Used by |
| --- | --- | --- |
| `zero_one` | +1 per correct pick, nothing for wrong | matrix, dropdown, dragdrop, bowtie, `mcq_single` |
| `plus_minus` | +1 correct, −1 wrong, floor 0 **per slot** | highlight, grouped, `mcq_multi` |
| `rationale` | Nothing unless the cause is right; then +1 per correct effect | linked dropdown/dragdrop ("X because of Y") |

A two-part rationale is worth 1 point and a three-part one 2, following the
[published NGN scoring rules](https://atitesting.com/educator/next-gen-nclex/exam-details).

```ts
export type ScoringRule = "zero_one" | "plus_minus" | "rationale";
/** slot id → chosen (or correct) choice ids */
export type SlotMap = Record<string, string[]>;
export type Points = { earned: number; possible: number };

/** Validate the response with responseIssue() first: under zero_one an
 *  over-picked slot would otherwise earn full marks. */
export function scoreItem(
  item: { rule: ScoringRule; key: SlotMap; causeSlot?: string | null },
  response: SlotMap
): Points {
  const slots = Object.keys(item.key);
  const picked = (slot: string) => new Set(response[slot] ?? []);
  const hits = (slot: string) =>
    item.key[slot].filter((id) => picked(slot).has(id)).length;

  if (item.rule === "rationale") {
    const cause = item.causeSlot;
    if (!cause || !item.key[cause]) {
      throw new Error("Rationale items need a cause slot");
    }
    const effects = slots.filter((slot) => slot !== cause);
    return {
      earned: hits(cause) > 0 ? effects.filter((s) => hits(s) > 0).length : 0,
      possible: effects.length,
    };
  }

  let earned = 0;
  let possible = 0;
  for (const slot of slots) {
    const right = hits(slot);
    const wrong = picked(slot).size - right;
    earned += item.rule === "plus_minus" ? Math.max(0, right - wrong) : right;
    possible += item.key[slot].length;
  }
  return { earned, possible };
}

/** Mean credit per question, 0–100 to one decimal. Blanks are passed as 0
 *  earned in exam mode and left out entirely in tutor mode. */
export function creditPercentage(points: readonly Points[]): number {
  if (points.length === 0) return 0;
  const credit = points.reduce((sum, p) => sum + p.earned / p.possible, 0);
  return Math.round((credit / points.length) * 1000) / 10;
}
```

**Mixed papers.** `tests.score` is `creditPercentage` over every question. A
standard-profile MCQ counts as 1/1 or 0/1, so a paper with no NGN items gives
exactly today's number. Keep `points_*` null on those rows.

MCQs reuse the same function: one slot, `options`, whose key is the correct
option ids after `correctOptionsInTest`.

### Where it plugs in

| File | Change |
| --- | --- |
| `app/api/tests/route.ts` | Copy `exams.scoring_profile` to the test |
| `lib/tests.ts` `finalizeTest` | For `ngn` items, and for MCQs under `nclex`, compute points, write them to `attempts`, set `is_correct = earned === possible`, and use `creditPercentage` for `tests.score` |
| `lib/tests.ts` `loadRevealData` | Return points; the crash-healing path must use the same rule |
| `app/api/tests/[id]/reveal/route.ts` | Write and return points on both the lock-won and already-revealed paths |
| `lib/results.ts` | Add points to `ReviewQuestion`; subject bars use mean credit so they agree with the headline |
| `components/test/review-list.tsx`, `tutor-runner.tsx` | Third state between correct and incorrect: "Partly correct · 2/5" (`sun` tier colour) |
| `app/(app)/tests/[id]/results/page.tsx` | "Practice score" label; fully / partly / incorrect / unanswered counts |

SQL views, readiness, streaks and the retry pool keep reading `is_correct`, so
a partly correct answer returns in retry sessions.

### Test cases (`tests/unit/scoring.test.ts`)

| Case | Expected |
| --- | --- |
| Key A,B,C,D,G; picks A,B,C,E (+/−) | 2/5 |
| Highlight, 10 keyed; 8 right, 1 wrong | 7/10 |
| Matrix, 3 of 4 rows right | 3/4 |
| Grouped: 1 right 1 wrong; 2 right; 1 right | 3/6 |
| Three-part rationale: all right / one effect right / cause wrong | 2/2, 1/2, 0/2 |
| Two-part rationale, one part right | 0/1 |
| Bow-tie with one wrong action | 4/5 |
| Blank | 0/possible |
| Standard-profile multi, partly right | incorrect, points null |
| Standard exam, one correct MCQ + one 2/5 NGN item | 70% |

**Accept when**
- [ ] Every case above passes, and existing scoring tests pass unchanged
- [ ] Results headline, subject bars and review badges agree on a mixed paper

## 6. M3 — NGN data model and six formats

### Schema

The enum value needs its own migration file: a new value cannot be used in the
transaction that adds it (same reason as `20260822000001_osce_enum.sql`).

```sql
-- 20261224000003_ngn_enum.sql
alter type question_type add value 'ngn';
```

```sql
-- 20261224000004_ngn.sql
create table case_studies (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references exams on delete restrict,
  ref text not null,                       -- author's id, e.g. 'CS-01'
  title text not null,
  is_published boolean not null default false,
  created_by uuid references profiles on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index case_studies_ref_uidx
  on case_studies (exam_id, ref) where deleted_at is null;

-- The chart. A panel appears from item `visible_from` onward.
create table case_exhibits (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references case_studies on delete cascade,
  visible_from smallint not null check (visible_from between 1 and 6),
  position int not null default 0,
  title text not null,
  body_md text not null
);
create index case_exhibits_case_idx on case_exhibits (case_id, visible_from);

-- Case items are ordinary questions rows (ngn or mcq_*).
alter table questions
  add column case_id uuid references case_studies on delete restrict,
  add column case_position smallint check (case_position between 1 and 6),
  add constraint questions_case_pair_check
    check (num_nonnulls(case_id, case_position) in (0, 2));
create unique index questions_case_position_uidx
  on questions (case_id, case_position)
  where case_id is not null and deleted_at is null;

-- Immutable versions: an edit inserts version n+1, never updates.
create table question_ngn (
  question_id uuid not null references questions on delete cascade,
  version int not null check (version > 0),
  format text not null check (format in
    ('highlight', 'matrix', 'dropdown', 'dragdrop', 'grouped', 'bowtie',
     'numeric')),
  scoring_rule text not null check (scoring_rule in
    ('zero_one', 'plus_minus', 'rationale')),
  cause_slot text,
  content jsonb not null,
  created_at timestamptz not null default now(),
  primary key (question_id, version),
  check ((scoring_rule = 'rationale') = (cause_slot is not null))
);

-- The answer key, kept apart so no query for content can carry it.
create table question_ngn_keys (
  question_id uuid not null,
  version int not null,
  answer_key jsonb not null,
  primary key (question_id, version),
  foreign key (question_id, version)
    references question_ngn (question_id, version) on delete cascade
);

alter table test_questions add column ngn_version int;
alter table test_answers  add column response jsonb;
alter table attempts      add column response jsonb;

-- Server-only, like question_options and question_model_answers.
alter table case_studies      enable row level security;
alter table case_exhibits     enable row level security;
alter table question_ngn      enable row level security;
alter table question_ngn_keys enable row level security;
revoke all on case_studies, case_exhibits, question_ngn, question_ngn_keys
  from anon, authenticated;
grant select, insert, update, delete
  on case_studies, case_exhibits, question_ngn, question_ngn_keys
  to service_role;
```

Never put the key, or anything derived from it, on `test_questions`: students
can read that table. Update `lib/supabase/types.ts` in the same change.

### Content shapes

`lib/ngn-core.ts` is pure and **safe for the client**: zod schemas, limits,
validation and completeness. It must not contain or import keys or scoring.

```ts
type Choice = { id: string; label: string };
type Segment = { text: string; id?: string };          // id = can be highlighted

type NgnContent = { exhibitMd?: string } & (           // standalone chart only
  | { format: "highlight"; blocks: { segments: Segment[] }[] }
  | { format: "matrix"; rows: Choice[]; columns: Choice[] }
  | { format: "dropdown"; template: string;            // "… [1] … [2] …"
      slots: { id: string; choices: Choice[] }[] }
  | { format: "dragdrop"; template: string;
      banks: { id: string; label: string; choices: Choice[] }[];
      slots: { id: string; bankId: string }[] }
  | { format: "grouped"; groups: { id: string; label: string; choices: Choice[] }[] }
  | { format: "bowtie"; conditions: Choice[]; actions: Choice[]; parameters: Choice[] }
  | { format: "numeric"; unit: string;                 // M5b
      roundTo: "whole" | "tenth" | "hundredth" }
);
```

Ids are short strings unique within the item (`r1`, `c2`). Responses and keys
are both a `SlotMap`:

| Format | Slots | Picks allowed per slot | Complete when |
| --- | --- | --- | --- |
| highlight | `text` | any | at least 1 |
| matrix | one per row | 1 | every row |
| dropdown | one per blank | 1 | every blank |
| dragdrop | one per blank | 1; a choice fills one blank only | every blank |
| grouped | one per group | any | at least 1 in each group |
| bowtie | `condition`, `actions`, `parameters` | 1, 2, 2 | all 5 |
| numeric | `answer` | 1 typed number, not a choice id (§9) | a valid number |

`responseIssue(content, response)` returns an error or null. It rejects unknown
slots, unknown choices, duplicates and too many picks. Run it on autosave,
reveal, advance **and** finalize. An invalid stored response scores as blank
and is logged; it must never fail the submit.

`keyIssue(content, rule, causeSlot, key)` is used by the publish gate and
importer: every slot keyed, every id real, counts exact (bow-tie 1/2/2).

### Server changes

| File | Change |
| --- | --- |
| `lib/validation.ts` | `response` on save and reveal schemas (max 20 slots, 30 picks each); reveal takes exactly one of `response` / `selectedOptionIds`; `ngn` branch in `questionSchema` |
| `app/api/tests/route.ts` | Pin the latest version in `test_questions.ngn_version`; `option_order` is `[]` |
| `app/api/tests/[id]/answers/route.ts` | Store `response`. Send the key on **every** row of the batch: PostgREST bulk upserts need uniform keys |
| `lib/tests.ts` | `TakeQuestion` gains `ngn`, `response`; the key appears only inside `reveal` |
| `lib/results.ts` | Load the pinned version and its key; `answered` for `ngn` is "response is not empty" |
| `lib/admin/publish-gate.ts` | `ngn` needs a version with a valid key, not options |
| `lib/admin/export.ts` | Skip `ngn` rows and say how many were skipped |
| Translate route and control | Refuse and hide for `ngn` and case items |
| `lib/bookmarks.ts`, `bookmark-card.tsx` | Show the stem and explanation, with the NGN answer read-only |

"Answered" is currently worked out from `selectedOptionIds.length` in several
places. Replace those with one `isAnswered(question, answer)` helper, or NGN
items will show as blank in the palette, submit dialog and results.

### Components (`components/test/ngn/`)

`ngn-question.tsx` switches on format and is controlled:
`{ content, response, onChange, disabled, review? }`. The exam, tutor and
review screens share it. `review` carries the key and marks each pick as
correct, incorrect or missed.

| Component | Behaviour |
| --- | --- |
| `highlight.tsx` | Segments are toggle buttons (`aria-pressed`), inline in the text |
| `matrix.tsx` | Radio group per row; below `sm`, each row becomes a stacked card |
| `dropdown.tsx` | Native `<select>` inline in the sentence |
| `dragdrop.tsx` | **Tap a choice, then a blank**; dragging is an extra on desktop |
| `grouped.tsx` | Checkbox list per group |
| `bowtie.tsx` | Actions left, condition centre, parameters right; stacked on phones; same tap-to-place |

- Everything works by keyboard and on a 360px screen. Never mark right and
  wrong by colour alone.
- `TestRunner` binds A–H, F, T and the arrow keys on `window`, and skips only
  INPUT and TEXTAREA. Also skip SELECT and radios, and disable A–H for `ngn`.

**Accept when**
- [ ] All six formats can be answered, resumed after refresh, submitted and reviewed
- [ ] No exam-mode response contains `answer_key` or an explanation (inspect the page payload and every API call)
- [ ] Editing an item mid-test does not change that student's question or score
- [ ] An over-picked bow-tie or matrix row is rejected with 400

## 7. M4 — Case studies in the existing test screen

### Dealing

`lib/nclex-core.ts` (pure) turns the pool into **units**: a standalone question,
or a whole case. `POST /api/tests` uses it for every exam and tutor test, so
the wizard, assignments and study plans all get mixed papers with no new
options.

- A case can be dealt when it is published, not deleted, all six items are
  published, and **at least one** item matches the chosen subjects and
  difficulty. The three current cases each sit in one category, but a later
  case may span several, and requiring all six to match would hide it.
- Reserve places for cases, because at random they would almost never appear
  (3 cases against more than 500 questions):

```ts
/** Cases to include when enough are available. */
export function caseQuota(numQuestions: number): number {
  return numQuestions < 10 ? 0 : Math.max(1, Math.floor(numQuestions / 25));
}
```

| Test size | 5 | 10 | 20 | 40 | 60 |
| --- | --- | --- | --- | --- | --- |
| Cases | 0 | 1 | 1 | 1 | 2 |

- Fill the remaining places with standalone questions, old and new types
  together. If those run out, add more cases while six places remain.
- If only cases match, deal one even when fewer than six questions were asked for.
- Shuffle the units, then flatten. Never split a case.
- Case items must never be dealt individually, including by
  `pickSessionQuestions` and the study-plan retry pool.
- An exam with no cases deals exactly as it does today.

### In the test screen

Extend `TestRunner` and `TutorRunner`. No new route, page or runner.

- A case item shows a **patient chart panel** in the question area: beside the
  question from `lg` up, and a collapsible panel above it on phones. The
  header, timer, palette, flag, autosave and submit stay the same.
- The existing subject badge row also shows "Case study · 3 of 6".
- Show chart panels where `visible_from <= case_position`; mark the newest "New".
- Render with `components/markdown.tsx` (tables work via `remark-gfm`).
- Keep the chart's open/closed and scroll state between items of one case.
- The palette numbers questions normally and draws a bracket around the six.
- `review-list.tsx` shows the chart once, above the case's first item.

**Later panels can give away earlier answers** (for example, "blood cultures
were obtained"). The browser hides
them until the student reaches that item. Their text is still in the page data,
which is an accepted limit because they are not the answer key.

**Accept when**
- [ ] One 20-question test from the wizard contains single-answer, NGN and case items
- [ ] The six items are always consecutive and in order
- [ ] Item 5 shows its new panel and item 4 does not
- [ ] The same mixed test works in exam mode, tutor mode and from an assignment
- [ ] Unpublishing a case stops it being dealt; past papers still open
- [ ] A case uploaded to a non-NCLEX exam is dealt, answered, scored and reviewed the same way
- [ ] An exam with no cases deals and looks as before

## 8. M5 — Question type at upload, and admin editing

### Choose the question type at upload

The exam's existing import page (`/admin/exams/[id]/import`, `ImportWizard`)
gains a first step, before the template and file:

| "What are you uploading?" | `kind` | Accepts |
| --- | --- | --- |
| Standard questions | `standard` | Today's sheet: single, multi, OSCE |
| Case studies and interactive questions | `ngn` | The sheets described below |

- Nothing is preselected on a new exam. Template and upload stay disabled until
  a type is chosen.
- An exam can take both kinds, in separate uploads.
- Send `kind` to the existing preview and commit routes; do not add new ones.
  `standard` keeps its current path untouched. `ngn` uses the new parser.
- `GET …/questions-import/template?kind=ngn` returns the matching template.
- Changing the type clears the chosen file and any preview.
- If the headers belong to the other kind, say so: "This looks like a
  case-study file. Choose Case studies and interactive questions."
- Commit must reject a `kind` that differs from the one previewed.
- `ngn` is platform-admin only. The org import page keeps standard only, and
  the routes return 403 for an org author sending `ngn`.

### Editing

- `/admin/questions/new` and `/admin/questions/[id]`: the existing Type select
  gains "Interactive format", which reveals a format select and that format's fields.
  Previews reuse `NgnQuestion`.
- The questions list and its type filter include the new types. Case items show
  a "CS-01 · 3 of 6" badge linking to the case.
- `/admin/questions/cases/[id]` edits what belongs to the case as a whole:
  title, chart panels (markdown with preview, "visible from" 1–6), the order of
  the six items, and publishing. No new admin menu entry.
- Highlight is authored as text with `[[phrase]]` for selectable and
  `[[*phrase]]` for correct.
- Changing a key on a used question needs the same confirmation as `confirmKeyChange` today.
- Publishing is per case: exactly six items at positions 1–6, each passing the
  publish gate. The single and bulk publish actions must refuse case items.
- Every action calls its admin gate first. Deletes are soft. New audit actions:
  `case.create`, `case.update`, `case.publish`, `case.unpublish`, `case.delete`,
  `case.import`.

### The `ngn` file

Pure parser in `lib/admin/ngn-import-core.ts`. It reads the
sheets **Case studies** and **Standalone items** with these columns:

`Case ID · Case title · Specialty · Client Needs (2026) · Item # · NCJMM step ·
Item type · Exhibit · Stem · Answer choices · Correct answer(s) · Scoring · Rationale`

Subject = `Client Needs (2026)`. Other exams have no such category, so also
accept a column headed `Subject` in its place, and require exactly one of the two.
`NCJMM step` is optional: shown in the preview, not stored. Everything imports as a draft, all-or-nothing per file: one error blocks it all, since standalone items have no id and a second upload would duplicate them. A `Case ID`
already in the exam is an error, not an overwrite.

| Item type starts with | Becomes | Answer choices | Correct answer(s) |
| --- | --- | --- | --- |
| Highlight | highlight, +/− | `Findings …: a \| b` | `a; b` |
| Matrix, Trend | matrix, 0/1 | `Rows: a \| b` / `Columns: x \| y` | `a – x; b – y`, or `All rows – x` |
| Drop-down cloze | dropdown, 0/1 | `[1]: a \| b` per line | `[1] a; [2] c` |
| Drop-down rationale | dropdown, rationale, cause = `[1]` | same | same |
| Drag-and-drop (cloze) | dragdrop, 0/1 | one bank | `a; b` in blank order |
| Drag-and-drop (rationale) | dragdrop, rationale, cause = blank 1 | `Actions:` / `Rationales:` | same |
| Extended multiple response | `mcq_multi` | `A. text` per line | `A,B,D` |
| Multiple response grouping | grouped, +/− | `Group: a \| b` per line | `Group: a; b. Group 2: c` |
| Bowtie | bowtie, 0/1 | `Conditions:` / `Actions:` / `Parameters:` | `Condition: a. Actions: b; c. Parameters: d; e` |

- **Match answers to choices exactly** (ignoring case and extra spaces). Never
  guess a near match: report the row and the closest choice. A wrong guess
  here is a wrong answer key.
- **Split the chart into panels.** Each item repeats the earlier text and adds
  to it, so the new panel is what follows the previous item's text. If the
  earlier text does not match, report an error.
- **Highlight** phrases must appear exactly once in the chart.
- Turn runs of `a | b | c` chart lines into markdown tables.
- Show the row's Scoring text beside the rule applied, so differences are visible.

### Fix in `NCLEX_NGN_Case_Studies.xlsx` before importing

| Item | Problem | Change to |
| --- | --- | --- |
| CS-01 Q1 | "history of hypertension" is not in the chart | `hypertension` |
| CS-01 Q2 | Scored as 1 point; the rule gives 2 with partial credit | Update the Scoring text |
| CS-01 Q2 | "oriented to person only" may also be defensible in blank 3 | Nurse educator to decide |
| CS-01 Q5 | All 5 row names are shortened in the key | Full row text |
| CS-01 Q6 | "MAP" | `Mean arterial pressure` |
| CS-02 Q1 | "headache not relieved by acetaminophen" is not in the chart | `headache for 2 days that is not relieved by acetaminophen` |
| CS-02 Q1 | `"seeing spots"` has different punctuation in the chart | `seeing spots` |
| CS-03 Q1 | "2 wet diapers", "Weight loss" | Full row text |
| CS-03 Q6 | The chart leaves out the 1030 note shown in Q5 | Put the 1030 note back before the 1600 note |
| CS-03 Q4 | All 6 answers are shortened | Full choice text |
| SA-01 | "Administer IV furosemide", "High-Fowler's position" | Full choice text |
| SA-02 | "Administer naloxone", "Stop the PCA", "Sedation level" | Full choice text |

Change highlight phrases in both the choices and the key.

**Accept when**
- [ ] The corrected workbook imports 3 cases and 3 standalone items with no errors
- [ ] The uncorrected workbook is refused, naming each item above that has a text or chart mismatch
- [ ] Uploading either file under the wrong type is refused with a message naming the right one
- [ ] A standard upload behaves exactly as before
- [ ] An admin can create, preview, publish and correct a case without a developer

## 9. M5b — Dosage calculation questions

A question where the student types a number, such as "How many mL per hour
should the pump be set to?" It is another `ngn` format, so dealing, versions,
autosave, reveal, review and publishing all work as in §6. Any exam can use it,
alone or as a case item.

### Answer and scoring

- Response: `{ "answer": ["12.5"] }`. Keep it as text, so what the student
  typed can be shown in review.
- Key (`answer_key`): `{ "value": "12.5" }`, or with an accepted range
  `{ "value": "12.5", "min": "12", "max": "13" }`.
- Worth 1 point, right or wrong. `scoring_rule` is `zero_one`; score it with the
  function below instead of `scoreItem`.
- `.5`, `0.5` and `0.50` are the same answer. An answer not rounded as the
  question asks is wrong, unless a range allows it.

```ts
export type NumericKey = { value: string; min?: string; max?: string };

/** Digits with at most one decimal point; up to 7 before and 4 after it. */
export function parseNumericAnswer(raw: string): number | null {
  const text = raw.trim();
  return /^(\d{1,7}(\.\d{0,4})?|\.\d{1,4})$/.test(text) ? Number(text) : null;
}

export function scoreNumeric(key: NumericKey, raw: string | undefined): Points {
  const value = raw === undefined ? null : parseNumericAnswer(raw);
  const target = Number(key.value);
  const min = key.min === undefined ? target : Number(key.min);
  const max = key.max === undefined ? target : Number(key.max);
  const ok = value !== null && value >= min && value <= max;
  return { earned: ok ? 1 : 0, possible: 1 };
}
```

`parseNumericAnswer` is also needed in the browser, so it belongs in
`lib/ngn-core.ts`; `scoreNumeric` and the key type stay in `lib/scoring.ts`.
`keyIssue` checks that the value is valid, is rounded as `roundTo` says, and
lies between min and max.

### In the test screen

- `components/test/ngn/numeric.tsx`: a text input with `inputMode="decimal"`,
  the unit printed after it, and "Round to the nearest tenth" (or as set) below.
- Do not use `type="number"`: scrolling can change the value, and browsers
  handle decimals differently.
- Refuse commas, units and letters with a short message. Never guess that
  `1,5` means 1.5: the difference is a tenfold dosing error.
- In review, show the student's number, the correct one and the worked rationale.

### Calculator

- `components/test/calculator.tsx`, opened from a button in the existing test
  header: + − × ÷, decimal, clear, backspace. A small movable panel on desktop
  and a bottom sheet on phones, so the question stays readable.
- Shown on every question under the `nclex` profile, as in the real exam, and
  on `numeric` questions in any exam.
- Arithmetic lives in `lib/calculator-core.ts` with unit tests. Never use
  `eval`. Round the display to 10 significant digits so 0.1 + 0.2 shows 0.3.
- It captures keys only while focused, so A–H, F and T still work in the test.
  It does not copy its result into the answer.

### Upload and editing

- Uploaded under **Case studies and interactive questions**, on either sheet,
  with item type `Calculation`:

| Column | Example |
| --- | --- |
| Item type | `Calculation` |
| Answer choices | `Unit: mL/hr` / `Round to: tenth` |
| Correct answer(s) | `12.5`, or `12.5 (12 to 13)` for a range |

- Unit and rounding are required: a dosage question without them is ambiguous.
- In the question editor, "Interactive format" gains "Calculation", with fields
  for unit, rounding, answer and optional range.

**Content is still needed.** None of the current files contains a dosage
question. The client supplies them, and a nurse educator checks each one.

**Accept when**
- [ ] With key 12.5: `12.5`, `12.50` and ` 12.5 ` are right; `12.4`, `125`, `12,5` and a blank are wrong
- [ ] With key 0.5: `.5` is right. With the range 12 to 13: `12` and `13` are right and `13.1` is wrong
- [ ] It works in exam mode, tutor mode, a mixed test and a case
- [ ] The calculator works by touch and keyboard and never blocks the question on a 360px screen
- [ ] The key is never sent to the browser before the answer is graded

## 10. Regression checklist

- [ ] Standard exam, tutor and OSCE sessions behave as before
- [ ] Assignments and study plans work on the NCLEX exam and never split a case
- [ ] Wizard counts, trial limit and session sizes are right for mixed tests
- [ ] Question reports accept NGN items
- [ ] Org members, trial users and locked exams see the same access rules
- [ ] Update `CLAUDE.md` (its "all-or-nothing in v1" and "only these files read correctness" statements change), `README.md` and `user-test-docs.md`

New unit test files: `calculator-core`, `ngn-core`, `nclex-core`, `ngn-import-core`. Extend
`scoring`, `publish-gate`, `question-schema` and `validation`.

## 11. Risks and open items

| Item | Effect | Action |
| --- | --- | --- |
| Only 3 cases exist (accepted for launch) | Tests of 10 or more questions repeat the same three, and trial users see them too | Tell the client; add cases through the import |
| No dosage questions exist yet | The feature launches empty | Client to supply them by the end of week 2 |
| Clinical accuracy | Wrong keys teach unsafe practice | A nurse educator signs off before anything is published |
| Six formats in 12 hours | Most likely stage to overrun | Build matrix and dropdown first: with `mcq_multi` they cover 13 of the 18 case items |
| NCLEX name | Trademark of NCSBN | Show "Independent practice material, not affiliated with or endorsed by NCSBN" under the home page exam list and on the exam at checkout |
| Accuracy excludes partial credit | Dashboard can look harsher than results (accepted for launch) | Revisit after launch |
| Single launch | No NCLEX income or student feedback until all stages are done | Have a few nursing students test before launch day |
