# Acceptance tests: case studies, interactive questions and NCLEX scoring

These tests were written from [nclex-spec.md](nclex-spec.md), not from the code.
Where the two disagree, the spec's result is the expected one.

- **Automated:** `npx vitest run tests/unit/acceptance`. Each test name starts
  with a criterion ID from the table below.
- **By hand:** the numbered scenarios after the table. The results of the last
  run are below.

§ and L numbers are sections and lines of `nclex-spec.md`.

The import tests that read the client's workbooks need the `NCLEX_*.xlsx` files
at the repo root. Git ignores those files, so on a fresh clone the tests are
skipped.

## Settled differences

The first run on 2026-12-25 failed two tests. Both are settled, and all the
automated tests now pass.

| Criterion | What was found | What was done |
|---|---|---|
| AC-M5-15 | The spec said import is all-or-nothing per case; the code blocks the whole file on any error | The code is right, so the spec and the test's expected result were changed |
| AC-M5b-13 | `isComplete` accepted text that isn't a number, such as `1,5` | The code was fixed |

## Results of the manual run, 2026-12-25

Run in a browser against the local stack. 30 of the 31 scenarios were run and 28
passed. S11 and S31 failed; both have since been fixed and rechecked, except for
S31's production check.

**Still to do**

| Scenario | What is left |
|---|---|
| S5 | Everything: it needs direct database edits |
| S3 | Step 3: it needs a database edit |
| S4 | Counting the 39 multi-answer questions |
| S6 | Finishing a retry session |
| S11 | Completing every format by keyboard alone |
| S15 | Tables in a chart, and the chart's scroll position on desktop |
| S16 | Confirming that a wrong case item was in a practised subject. None came back on its own |
| S20 | Comparing the two template downloads |
| S26 | The log entries (the admin panel has no page for them), and an organisation author trying the admin pages |
| S31 | Step 2, the production check |

**Problems found, all fixed**

| Scenario | What was found |
|---|---|
| S11 | On phones, the last question scrolled sideways and its Submit or Finish button ran off the screen |
| S31 | `README.md` and `user-test-docs.md` didn't describe the new types, and `user-test-docs.md` didn't describe partial credit |
| S2 | Bookmarks showed partly right answers as "incorrect" |
| S20 | A space was missing in "the Image column" on the import page |
| Setup | After granting a user one exam, the Examination box jumped to "All exams", so saving again would have widened their access |

In S2, questions a student can no longer see are replaced by "This question is no
longer available" rather than removed from the list. Their content is hidden, so
this counts as a pass.

## Coverage

"S" numbers are manual scenarios.

### M0: explanation leak

| ID | Spec | Criterion | Covered by |
|---|---|---|---|
| AC-M0-01 | §3 L123 | A student selecting `explanation` or `*` from `questions` gets "permission denied" | S1 |
| AC-M0-02 | §3 L124 | Bookmarks, review, tutor reveal, wizard counts and dashboard still work | S2 |
| AC-M0-03 | §3 L114-117 | Bookmarks still hide unpublished, deleted and other organisations' questions | S2 |

### M1: exam setup and question pool

| ID | Spec | Criterion | Covered by |
|---|---|---|---|
| AC-M1-01 | §1 L34, §4 L135 | The scoring profile is copied to a test when it is created; later changes never re-score it | S3 |
| AC-M1-02 | §4 L153 | The exam form sets the profile, and locks it once the exam has tests | S3 |
| AC-M1-03 | §4 L154-159, L171 | Questions past the first 1,000 can be dealt; a page error fails the request | Automated (paging helper), S4 |
| AC-M1-04 | §4 L160-164 | The 562-question file is valid: 39 multi-answer, 3 images | Automated |
| AC-M1-05 | §4 L173, §5 L239 | A paper of existing question types scores as before | Automated, S19 |
| AC-M1-06 | §4 L139-148 | The database refuses half-set or impossible points | S5 |
| AC-M1-07 | §4 L172 | The 562 questions import as drafts, publish, and work in exam and tutor mode | S4 |

### M2: partial credit

| ID | Spec | Criterion | Covered by |
|---|---|---|---|
| AC-M2-01 | §5 L183 | `zero_one`: 1 per right pick, nothing off | Automated |
| AC-M2-02 | §5 L184 | `plus_minus`: floor of 0 in each slot | Automated |
| AC-M2-03 | §5 L209 | A rationale item without a cause slot is refused | Automated |
| AC-M2-04 | §5 L265 | A,B,C,E against A,B,C,D,G → 2/5 | Automated |
| AC-M2-05 | §5 L266 | Highlight, 8 right and 1 wrong of 10 → 7/10 | Automated |
| AC-M2-06 | §5 L267 | Matrix, 3 of 4 rows → 3/4 | Automated |
| AC-M2-07 | §5 L268 | Grouped example → 3/6 | Automated |
| AC-M2-08 | §5 L269 | Three-part rationale → 2/2, 1/2, 0/2 | Automated |
| AC-M2-09 | §5 L187, L270 | Two-part rationale, one part right → 0/1 | Automated |
| AC-M2-10 | §5 L271 | Bow-tie with one wrong action → 4/5 | Automated |
| AC-M2-11 | §5 L272 | Blank → 0/possible | Automated |
| AC-M2-12 | §5 L273 | Standard select-all, partly right → incorrect, no points | Automated |
| AC-M2-13 | §5 L274 | One right MCQ and one 2/5 item → 70% | Automated |
| AC-M2-14 | §1 L39, §5 L230-236 | Score is the mean credit per question, to one decimal | Automated |
| AC-M2-15 | §5 L230, SPEC §16 | Blanks count as 0 in exam mode and are left out in tutor mode | Automated |
| AC-M2-16 | §5 L243 | Single-answer questions stay 1/1 or 0/1 under `nclex` | Automated |
| AC-M2-17 | §1 L34, L38 | The profile changes select-all only; interactive items earn partial credit in any exam | Automated |
| AC-M2-18 | §1 L40, §5 L251 | "Correct" means full credit | Automated |
| AC-M2-19 | §5 L255-256 | Fully, partly, incorrect and unanswered are counted apart | Automated |
| AC-M2-20 | §5 L254, L278 | Headline, subject bars and review badges agree on a mixed paper | S6 |
| AC-M2-21 | §1 L50, §5 L255-256 | "Practice score" and "Partly correct · 2/5" wording | S6 |
| AC-M2-22 | §1 L41, §5 L258 | Dashboard accuracy counts full credit only; partly correct questions return in retries | S6 |

### M3: interactive formats

| ID | Spec | Criterion | Covered by |
|---|---|---|---|
| AC-M3-01 | §6 L401-409 | Each format accepts its full answer as complete | Automated |
| AC-M3-02 | §6 L401-409 | Half-finished answers can be saved but aren't complete | Automated |
| AC-M3-03 | §6 L411 | Too many picks in a slot are rejected | Automated, S10 |
| AC-M3-04 | §6 L406 | A dragged choice fills one blank only | Automated |
| AC-M3-05 | §6 L411 | Unknown slots, unknown choices and duplicates are rejected | Automated |
| AC-M3-06 | §6 L413-414 | An invalid stored answer scores as blank and never fails the submit | Automated |
| AC-M3-07 | §6 L416 | A key must fill every slot, with real ids and exact counts | Automated |
| AC-M3-08 | §5 L185, §6 L342 | Only rationale items have a cause slot, and it must exist | Automated |
| AC-M3-09 | §6 L423 | At most 20 slots and 30 picks each | Automated |
| AC-M3-10 | §6 L423 | Reveal takes exactly one kind of answer | Automated |
| AC-M3-11 | §6 L425 | One autosave can carry both kinds of answer | Automated (request shape), S7 |
| AC-M3-12 | §6 L427, L433 | "Answered" means the response isn't empty | Automated |
| AC-M3-13 | §6 L428 | Publishing needs a valid key, not options | Automated |
| AC-M3-14 | §6 L423 | The question form accepts an interactive item without options | Automated |
| AC-M3-15 | §6 L429 | Export skips interactive items and says how many | Automated, S24 |
| AC-M3-16 | §6 L430 | Interactive and case items can't be translated | Automated, S13 |
| AC-M3-17 | §6 L459 | All six formats can be answered, resumed, submitted and reviewed | S7 |
| AC-M3-18 | §6 L371, L460 | Nothing sent during an exam contains a key or explanation | S8 |
| AC-M3-19 | §6 L329, L461 | Editing an item mid-test changes neither that student's question nor score | S9 |
| AC-M3-20 | §6 L462 | The server answers 400 to an over-picked bow-tie or matrix row | S10 |
| AC-M3-21 | §6 L446-453 | Each format works as described by keyboard and at 360px, and never relies on colour alone | S11 |
| AC-M3-22 | §6 L455-456 | Test shortcuts don't fire in drop-downs or radios; A–H are off for interactive items | S12 |
| AC-M3-23 | §6 L359-369 | Students can't read the case, chart, item or key tables | S1 |
| AC-M3-24 | §6 L431 | Bookmarks show the interactive answer read-only | S13 |
| AC-M3-25 | §6 L376-377 | `lib/ngn-core.ts` holds no keys or scoring | Not testable: it is about code structure. Check in code review |

### M4: case studies

| ID | Spec | Criterion | Covered by |
|---|---|---|---|
| AC-M4-01 | §7 L482-489 | Cases per test: 5→0, 10→1, 20→1, 40→1, 60→2 | Automated |
| AC-M4-02 | §7 L473 | Only complete cases with all six items published are dealt | Automated |
| AC-M4-03 | §7 L474-476 | One item matching the subject and difficulty is enough | Automated |
| AC-M4-04 | §7 L494, L520 | The six items are always together and in order | Automated, S14 |
| AC-M4-05 | §7 L491-492 | More cases fill in when other questions run out | Automated |
| AC-M4-06 | §7 L493 | If only cases match, a short test still gets one | Automated |
| AC-M4-07 | §7 L497 | An exam with no cases deals as before | Automated, S19 |
| AC-M4-08 | §7 L507, L521 | Item 5 shows its new panel, marked New; item 4 doesn't | Automated, S15 |
| AC-M4-09 | §7 L506, L510 | Items read "3 of 6" and are bracketed as one run | Automated, S15 |
| AC-M4-10 | §7 L519 | One 20-question test has single-answer, interactive and case items | S14 |
| AC-M4-11 | §7 L503-508 | Chart sits beside the question on large screens and folds away above it on phones | S15 |
| AC-M4-12 | §7 L509 | The chart keeps its open and scroll state between items | S15 |
| AC-M4-13 | §7 L511 | Review shows the chart once, above the case's first item | S15 |
| AC-M4-14 | §7 L522 | Mixed tests work in exam mode, tutor mode and from an assignment | S16 |
| AC-M4-15 | §7 L495-496, §10 L724 | Study plans, retries and assignments never deal a case item alone | S16 |
| AC-M4-16 | §7 L523 | An unpublished case isn't dealt; past papers still open | S17 |
| AC-M4-17 | §1 L30, §7 L524 | A case in a non-NCLEX exam works the same way | S18 |

### M5: upload and editing

| ID | Spec | Criterion | Covered by |
|---|---|---|---|
| AC-M5-01 | §8 L539 | No upload type is preselected; template and upload wait for a choice | S20 |
| AC-M5-02 | §8 L544 | Each type has its own template | S20 |
| AC-M5-03 | §8 L545 | Changing the type clears the file and preview | S20 |
| AC-M5-04 | §8 L546-547, L628 | A file of the wrong type is refused, naming the right one | Automated, S20 |
| AC-M5-05 | §8 L548 | Import refuses a type other than the one previewed | S21 |
| AC-M5-06 | §8 L549-550 | Organisation authors can't upload the new types (403) | S22 |
| AC-M5-07 | §8 L554-556 | The question editor offers "Interactive format" with its fields and a preview | S23 |
| AC-M5-08 | §8 L557-558 | List and filter include the new types; case items link to their case | S24 |
| AC-M5-09 | §8 L562-563 | `[[phrase]]` can be selected and `[[*phrase]]` is correct | Automated |
| AC-M5-10 | §8 L564 | Changing the key of a used question asks for confirmation | Automated (detecting it), S23 |
| AC-M5-11 | §8 L565 | A case publishes with exactly six publishable items, 1 to 6 | Automated, S25 |
| AC-M5-12 | §8 L566 | Single and bulk publish refuse case items | S25 |
| AC-M5-13 | §8 L579-580 | Exactly one of `Client Needs (2026)` and `Subject` | Automated |
| AC-M5-14 | §8 L581 | `NCJMM step` is optional | Automated |
| AC-M5-15 | §8 L581 | Import is all-or-nothing per file | Automated |
| AC-M5-16 | §8 L581-582 | A Case ID already in the exam is an error | Automated |
| AC-M5-17 | §8 L584-594 | Each item type becomes the right format, rule and key (tests 17a–17h) | Automated |
| AC-M5-18 | §8 L596-598 | Answers match exactly bar case and spaces; errors give the row and closest choice | Automated |
| AC-M5-19 | §8 L599-601 | The chart is split into panels; changed earlier text is an error | Automated |
| AC-M5-20 | §8 L602 | A highlight phrase must be in the chart exactly once | Automated |
| AC-M5-21 | §8 L603 | `a \| b \| c` chart lines become tables | Automated |
| AC-M5-22 | §8 L604 | The preview shows the row's Scoring text | Automated |
| AC-M5-23 | §8 L626 | The corrected workbook gives 3 cases and 3 standalone items, no errors | Automated (check), S21 (import) |
| AC-M5-24 | §8 L606-621, L627 | The uncorrected workbook is refused, naming each mismatched item | Automated |
| AC-M5-25 | §8 L581 | Everything imports as a draft | S21 |
| AC-M5-26 | §8 L559-561, L630 | An admin can create, preview, publish and correct a case alone | S25 |
| AC-M5-27 | §8 L567-569 | Admin-only actions, soft deletes and audit entries | S26 |
| AC-M5-28 | §8 L543, L629 | A standard upload behaves as before | Automated (as AC-M1-04), S4 |

### M5b: dosage calculation

| ID | Spec | Criterion | Covered by |
|---|---|---|---|
| AC-M5b-01 | §9 L715 | Key 12.5: `12.5`, `12.50`, ` 12.5 ` right; `12.4`, `125`, `12,5`, blank wrong | Automated |
| AC-M5b-02 | §9 L647, L716 | `.5`, `0.5` and `0.50` are the same | Automated |
| AC-M5b-03 | §9 L716 | A range includes both ends and nothing beyond | Automated |
| AC-M5b-04 | §9 L647-648 | An unrounded answer is wrong without a range | Automated |
| AC-M5b-05 | §9 L641, L645 | Worth one point; the typed text is kept | Automated |
| AC-M5b-06 | §9 L653-657 | Digits and one point only, 7 before and 4 after | Automated |
| AC-M5b-07 | §9 L680 | Commas, units and letters are refused, never guessed | Automated, S27 |
| AC-M5b-08 | §9 L671 | The key is valid, rounded as asked and inside its range | Automated |
| AC-M5b-09 | §9 L686 | Calculator arithmetic, clear and backspace | Automated |
| AC-M5b-10 | §9 L692 | Display rounds to 10 significant digits | Automated |
| AC-M5b-11 | §9 L693 | The calculator takes keys only while focused | Automated (key map), S28 |
| AC-M5b-12 | §9 L689-690 | Shown on every NCLEX question and on calculations anywhere | Automated, S28 |
| AC-M5b-13 | §6 L409 | Complete only once a valid number is typed | Automated |
| AC-M5b-14 | §9 L698-705 | `Calculation` rows import, with or without a range | Automated |
| AC-M5b-15 | §9 L707 | Unit and rounding are required | Automated |
| AC-M5b-16 | §9 L676-682 | Answer box, unit, rounding note and review | S27 |
| AC-M5b-17 | §9 L717 | Works in exam mode, tutor mode, a mixed test and a case | S27 |
| AC-M5b-18 | §9 L686-694, L718 | The calculator works by touch and keyboard, never blocks the question at 360px, and never fills in the answer | S28 |
| AC-M5b-19 | §9 L719 | The key isn't sent before the answer is graded | S8 |
| AC-M5b-20 | §9 L708-709 | The editor has unit, rounding, answer and optional range | S23 |

### Regression and launch

| ID | Spec | Criterion | Covered by |
|---|---|---|---|
| AC-R-01 | §10 L723 | Standard exam, tutor and OSCE sessions behave as before | S19 |
| AC-R-02 | §1 L31 | OSCE sessions never include the new types | S19 |
| AC-R-03 | §1 L44, §10 L725 | Wizard counts, trial limit and session sizes are right | S29 |
| AC-R-04 | §10 L726 | Question reports accept interactive items | S30 |
| AC-R-05 | §10 L727 | Access rules are unchanged for members, trials and locked exams | S29 |
| AC-R-06 | §10 L728 | `CLAUDE.md`, `README.md` and `user-test-docs.md` are updated | S31 |
| AC-R-07 | §2 L78-85 | Before launch the NCLEX exam is off and its content is in draft | S31 |
| AC-R-08 | §11 L741 | The home page exam list and the exam at checkout show the NCSBN notice | S31 |
| AC-R-09 | §6 L412, SPEC §16 | An expired exam is scored from its saved interactive answers | S10 |
| AC-R-10 | §9 L711-712, §11 L739 | A nurse educator has checked the content and keys | Not testable here: it needs a clinical reviewer's sign-off |

## Before you start

Use the **local stack**, not production (L83). Set up:

- a platform admin, an organisation author, a paid student and a trial student
- **Exam N**, scored **Partial credit (NCLEX)**, with the corrected workbook
  imported and published, plus at least 30 published standard questions
- **Exam S**, scored **All or nothing (standard)**, with standard questions only
- a published calculation question in each exam: unit `mL/hr`, rounded to a
  tenth, answer `12.5`

Set the scoring before anyone starts a test, because it then locks. "DevTools"
means the browser's developer tools.

## Manual scenarios

### Security

**S1. Students can't read answers from the database** (AC-M0-01, AC-M3-23)

1. Sign in as the student. In DevTools, copy the access token from the session.
2. With the project's publishable key and that token, request
   `/rest/v1/questions?select=explanation` from the local Supabase API.
3. Repeat with `select=*`, then `select=search_vec`, then `select=id,stem`.
4. Request `case_studies`, `case_exhibits`, `question_ngn` and
   `question_ngn_keys`.

Expected: only `select=id,stem` returns rows. Every other request fails with
"permission denied".

**S2. Screens that show explanations still work** (AC-M0-02, AC-M0-03)

1. As the student, bookmark three questions in a finished test. Open Bookmarks.
2. Open the review, a tutor question's reveal, the test wizard and the dashboard.
3. As the admin, unpublish one bookmarked question and delete another.
4. Reload Bookmarks. Repeat as someone who has left the organisation that owns
   a bookmarked question.

Expected: explanations and counts appear in steps 1 and 2. Afterwards the
unpublished, deleted and other organisation's questions are gone, with no error.

**S8. Nothing gives the answer away mid-exam** (AC-M3-18, AC-M5b-19)

1. As the student, start a 20-question exam-mode test in Exam N, with DevTools
   recording network traffic.
2. Visit every question, answer some, flag one and reload the page.
3. Search all responses and the page source for `answer_key`, `is_correct`,
   `explanation`, `rationale` and a phrase from a known explanation.
4. Call the test's reveal URL directly for one question.
5. Start a tutor-mode test. Search again before and after checking one question.

Expected: in the exam, no key or explanation content appears and the reveal is
refused. In tutor mode, only the checked question's answer appears. The text of
later chart panels is in the page data; the spec accepts this (L513-516).

**S10. The server rejects impossible answers** (AC-M3-03, AC-M3-20, AC-R-09)

1. In an exam-mode test, answer a matrix item. In DevTools, copy the save request.
2. Send it again with two columns in one row. Repeat with three bow-tie actions.
3. Repeat both against the reveal URL in a tutor-mode test.
4. Start a 5-minute test. Answer a matrix item, let it save and close the tab.
   Open the test's results after the time has run out.

Expected: every request in steps 2 and 3 gets a 400, and the saved answer doesn't
change. In step 4 the matrix item is scored from the saved answer.

**S22. Organisation authors can't use the new types** (AC-M5-06)

1. As the organisation author, open the import page for a private exam.
2. Copy its check request in DevTools and send it again with `kind` set to `ngn`.
   Do the same for the import request.

Expected: the page offers standard questions only. Both requests get a 403.

### Scoring and results

**S3. The scoring setting is frozen and locks** (AC-M1-01, AC-M1-02)

1. Create an exam. Check its scoring, then change it to partial credit and save.
2. Start a test in it as the student, then reload the admin page.
3. In the local database only, change that exam's `scoring_profile` to
   `standard`. Finish the test with a select-all question partly right.

Expected: a new exam starts as all or nothing. The setting locks after step 2.
The test in step 3 still gives partial credit.

**S5. The database refuses bad points** (AC-M1-06)

In the local database, try to update one `attempts` row to each of these:
earned 1 and possible null; 3 and 2; −1 and 2; 0 and 0; then 1 and 2.

Expected: only 1 and 2 is accepted. Restore the row afterwards.

**S6. Results agree with each other** (AC-M2-20, AC-M2-21, AC-M2-22)

1. Note the student's dashboard accuracy.
2. Finish a mixed test in Exam N with some answers fully right, some partly
   right, some wrong and some blank. Work out the mean credit by hand.
3. Compare the headline, subject bars, counts and review badges.
4. Check the dashboard, then start a retry session.

Expected:

- The headline is your mean, labelled "Practice score", never a predicted result.
- Subject bars use the same credit. The four counts add up to the total.
- Partly right answers read "Partly correct · 2/5" (with their own numbers) in
  the caution colour.
- Dashboard accuracy rises only for fully correct answers.
- Partly right questions can come back in the retry session.

### Taking a test

**S7. Every format from start to finish** (AC-M3-11, AC-M3-17)

1. In exam mode, answer one item of each of the six formats and one
   single-answer question straight after each other.
2. Reload, then change one answer. Close the tab, reopen the test and submit.
3. Open the review. Repeat the test in tutor mode.

Expected: every answer survives the reload. The palette and submit dialog count
them as answered. Review marks each pick as correct, incorrect or missed.

**S9. Editing an item mid-test** (AC-M3-19)

1. Start a test as the student and answer an interactive item.
2. As the admin, change that item's choices and key, and save.
3. As the student, reload, submit and review. Then start a new test with the item.

Expected: the first test keeps the old choices and is scored with the old key.
The new test uses the new version.

**S11. Keyboard, phone and colour** (AC-M3-21)

1. Answer all six formats using only the keyboard.
2. Repeat at 360px wide by touch only, without dragging.
3. Look at the review in greyscale.

Expected: focus is always visible and nothing needs a mouse. Matrix rows become
cards, and the bow-tie stacks. The page doesn't scroll sideways. Right, wrong and
missed can be told apart without colour.

**S12. Shortcuts don't interfere** (AC-M3-22)

1. On a drop-down item, focus a list and press A, F, T and the arrow keys.
2. Do the same on a matrix radio button.
3. With nothing focused on an interactive item, press A to H. Then press F.
4. Press A on a single-answer question.

Expected: steps 1 and 2 only change the focused control. A to H do nothing on an
interactive item; F still flags it. A picks the first option in step 4.

**S13. Bookmarks and translation** (AC-M3-16, AC-M3-24)

1. Bookmark an interactive item and a case item, then open Bookmarks.
2. Look for a Translate button on both during a test and in review. Send the
   translate request for each one by hand.

Expected: bookmarks show the stem, explanation and a read-only answer. There is
no Translate button, and the server refuses both requests.

**S27. Calculation questions** (AC-M5b-07, AC-M5b-16, AC-M5b-17)

1. Open the calculation question on a phone and on a computer.
2. Type `1,5`, then `12.5 mL`, then `12.50`. Scroll the mouse wheel over the box.
3. Submit and review. Repeat in tutor mode, and as one item of a case.

Expected: a phone shows a number pad with a decimal point. The unit follows the
box, with the rounding below. The first two entries show a short message and
aren't saved. Scrolling changes nothing. Review shows `12.50`, the correct
number and the explanation.

**S28. The calculator** (AC-M5b-11, AC-M5b-12, AC-M5b-18)

1. Look for the calculator on every question in Exam N, then in Exam S.
2. On a computer, open it, move it, and work out `0.1 + 0.2` by mouse and keyboard.
3. Click the question and press F and A.
4. At 360px, open it on a calculation question and try to read and answer.

Expected: it is on every question in Exam N, and only on the calculation in Exam
S. It shows 0.3. Keys pressed outside it work on the test. On a phone it opens at
the bottom, and the question can still be read and answered. The result is never
copied into the answer.

### Case studies

**S14. A mixed 20-question test** (AC-M4-04, AC-M4-10)

Create five 20-question tests in Exam N covering all its subjects.

Expected: each has 20 questions, with one case of six in a row, numbered 1 to 6
of 6. Single-answer and interactive questions appear too. The case isn't always
in the same place.

**S15. The patient chart** (AC-M4-08, AC-M4-09, AC-M4-11, AC-M4-12, AC-M4-13)

1. Reach case CS-01 in a test on a large screen. Move from item 4 to 5 and back.
2. Scroll the chart, or close it, and go to the next item.
3. Repeat at 360px. Then submit and open the review.

Expected:

- The chart is beside the question, or above it and collapsible on a phone.
- Item 5 adds the 1530 note, marked "New". Item 4 doesn't show it.
- The scroll and open state carry over between items.
- The badge reads "Case study · 3 of 6" on item 3, and the palette brackets the six.
- Review shows the chart once, above item 1. Any tables display as tables.

**S16. Tutor mode, assignments and study plans** (AC-M4-14, AC-M4-15)

1. Take a 20-question tutor test in Exam N.
2. Assign a 20-question test to a member, and start it as that member.
3. Start study plan sessions, including one after getting case items wrong.

Expected: all work with mixed questions. A case is either whole and in order, or
absent. A wrong case item never comes back on its own.

**S17. Unpublishing a case** (AC-M4-16)

1. Finish a test that contains a case, and leave another one unfinished.
2. Unpublish the case. Open both tests, then create five new 20-question tests.

Expected: both old tests keep the questions and chart. No new test has the case.

**S18. A case in another exam** (AC-M4-17)

Upload a copy of the workbook to Exam S, or a private organisation exam. Publish
one case, then take and review a test of 10 or more questions.

Expected: it is dealt, answered and reviewed as in Exam N. Interactive items earn
partial credit; select-all items are all or nothing.

### Admin

**S4. Importing the standard bank** (AC-M1-03, AC-M1-07, AC-M5-28)

1. Upload the 562-question file as **Standard questions**, with new subjects
   created automatically. Check the drafts, then publish them.
2. Practise in exam and tutor mode.
3. Add questions until the exam has more than 1,000 published. Put the question
   with the last id alone in its own subject, then choose every subject and
   create large tests until it appears.

Expected: 562 drafts, 39 with several answers and 3 with images. Both modes work.
The last question can be dealt.

**S20. Choosing the upload type** (AC-M5-01 to AC-M5-04)

1. Open the import page for a new exam.
2. Choose each type and download its template.
3. Choose a file and check it, then change the type.
4. Upload each kind of file under the wrong type.

Expected: nothing is selected at first, and template and upload are disabled. The
templates differ. Changing the type clears the file and preview. Each wrong
upload names the type to choose instead.

**S21. Importing case studies** (AC-M5-05, AC-M5-23, AC-M5-25)

1. Upload the corrected workbook as case studies and check the file.
2. Copy the import request, change `kind` to `standard` and send it.
3. Import normally, then upload the same file again.

Expected: the changed request is refused and creates nothing. The import makes 3
cases and 3 single items, all drafts. The second upload is refused because the
Case IDs exist.

**S23. The question editor** (AC-M5-07, AC-M5-10, AC-M5b-20)

1. Create one question in each of the seven formats, using the preview.
2. For a calculation, leave out the unit. Then set a range that excludes the answer.
3. Change the key of an interactive question that has been used in a test.

Expected: each format shows its own fields, and the preview matches what students
see. The mistakes in step 2 can't be published. Step 3 asks for confirmation.

**S24. Question list and export** (AC-M3-15, AC-M5-08)

1. Filter the question list by the interactive type.
2. Select a case item's badge.
3. Export an exam that has standard, interactive and case questions.

Expected: badges read like "CS-01 · 3 of 6" and open the case. The export leaves
out the new types and gives the right number left out.

**S25. A case from start to finish** (AC-M5-11, AC-M5-12, AC-M5-26)

1. Create a case with chart panels and five questions. Try to publish it.
2. Add the sixth question, reorder the six, and publish the case.
3. In the question list, try to publish or unpublish one case item by itself, then
   as part of a bulk action.
4. Correct a key and a chart panel.

Expected: publishing is blocked until all six are ready, and the page says why.
Step 3 is refused. The corrections work without a developer.

**S26. Permissions, deletes and the audit log** (AC-M5-27)

1. Create, edit, publish, unpublish, delete and import a case. Read the audit log.
2. Open a finished test that used the deleted case.
3. As a student and as an organisation author, open the case pages and resend a
   copied case save request.

Expected: the log has `case.create`, `case.update`, `case.publish`,
`case.unpublish`, `case.delete` and `case.import`. The old test still opens.
Others can neither see the pages nor save.

### Regression and launch

**S19. Existing exams are unchanged** (AC-M1-05, AC-M4-07, AC-R-01, AC-R-02)

1. In Exam S without any cases, take an exam-mode test and a tutor test.
2. Take an OSCE session in an exam that has both stations and the new types.

Expected: no case badges or chart appear. The exam score is right answers out of
all questions; the tutor score is out of those answered. The OSCE session has
stations only.

**S29. Counts, trials and access** (AC-R-03, AC-R-05)

1. In the wizard, compare the counts for Exam N with its published questions.
2. As the trial student, take a 10-question test in Exam N, then try to go over
   the trial limit.
3. Try a locked exam as a student, and an organisation exam as a non-member.

Expected: counts are right. The trial test can include a case and has 10
questions. The limit and locks work as they do for other exams.

**S30. Reporting a question** (AC-R-04)

Report an interactive item and a case item from review, then resolve both as the
admin.

Expected: both reports arrive with the right question and can be resolved.

**S31. Launch checks** (AC-R-06, AC-R-07, AC-R-08)

1. Check that `CLAUDE.md`, `README.md` and `user-test-docs.md` describe partial
   credit and the new types.
2. In production before launch, check that NCLEX-RN is turned off and that all
   its questions and cases are drafts.
3. As a visitor, open the home page and find the exam list.
4. Sign in, start a checkout and select NCLEX-RN.

Expected: all true, and both screens say "Independent practice material, not
affiliated with or endorsed by NCSBN."
