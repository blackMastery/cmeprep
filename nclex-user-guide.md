# NCLEX-style questions: user guide

This guide covers the new question types and tools: case studies, interactive
questions, dosage calculations, the on-screen calculator and partial credit.

- **Students:** start with [For students](#for-students).
- **Platform admins:** start with [For admins](#for-admins).

## What's new

| Feature | What it does |
|---|---|
| Case studies | Six questions about one patient, with a chart that grows as you go |
| Interactive questions | Highlight, matrix, drop-down, drag and drop, grouped choices and bow-tie |
| Calculation questions | Work out a number and type it in |
| Calculator | Opens beside the question during a test |
| Partial credit | Points for the parts you get right |
| Importer for the new types | Admins upload case studies and interactive questions from Excel |

---

## For students

### Finding the new questions

There is nothing to switch on. Start a test as usual in exam or tutor mode. If
the exam and subjects you choose have case studies or interactive questions,
they are mixed in with the others.

A test of 10 or more questions includes a case study when one is available,
and longer tests can include more. The six questions of a case always come
together and in order. OSCE sessions don't include these question types.

### Answering a case study

1. Read the **Patient chart**. On a large screen it sits beside the question.
   On a phone or small screen it is above the question; tap its heading to open
   or close it.
2. Answer the question, then move to the next one.
3. Look for the **New** label. It marks information added to the chart at that
   question.

In the question list, a dashed box labelled **Case study** surrounds the six
questions. The case's title appears only in review, because it can give away
the diagnosis.

### Answering interactive questions

| Type | How to answer |
|---|---|
| Highlight | Select the phrases that matter. Select one again to clear it. |
| Matrix | Choose one answer in each row. |
| Drop-down | Choose the best option for each blank. |
| Drag and drop | Drag an answer to its blank, or select the answer and then the blank. |
| Grouped choices | Select all that apply in each group. |
| Bow-tie | Place 2 actions, 1 condition and 2 parameters. |
| Calculation | Type a number. |

To move a placed answer, select it again in the list and choose its new place.
To remove it, select the place it is in.

For calculations, use digits and one decimal point only, such as `12.5`. Don't
type commas or the unit. Round as the question asks: an answer that isn't
rounded that way is usually marked wrong. If you see "This answer isn't saved
yet", correct the number before you move on.

### Using the calculator

Select the calculator button during a test. It appears on every question in
exams that use NCLEX scoring, and on calculation questions in any exam.

- You can keep reading and answering while it is open.
- On a computer, drag it by the handle at its top left.
- You can type on your keyboard after selecting the calculator: `Enter` is
  equals, `Delete` clears and `Esc` closes it.
- It works from left to right, so `2 + 3 × 4` gives 20, not 14.

### How you are scored

Every question counts equally towards your score, however many parts it has.
Interactive questions give credit for each part you get right.

| Question | Scoring |
|---|---|
| Highlight, grouped choices | 1 point for each right choice, minus 1 for each wrong one, never below 0 |
| Matrix, bow-tie, most drop-down and drag and drop | 1 point for each right answer; nothing is taken off |
| Cause-and-effect sentences ("X because of Y") | You earn points only if the cause is right |
| Calculation | Right or wrong |
| Select all that apply | Partial credit in exams with NCLEX scoring; all or nothing in others |

For example, a highlight question has 3 correct phrases. You select 2 of them
and 1 wrong phrase: 2 − 1 = 1 point out of 3.

### Reviewing your answers

Results show how many answers were fully correct, partly correct, incorrect and
unanswered. In review:

- Each question shows your answer, the correct answer and the explanation.
- The full patient chart appears above the case, and shows when each part was
  added.
- The **Wrong or partly correct** filter (**Wrong only** if nothing was partly
  correct) shows only questions where you lost points.
- **Not scored** means the question could not be read. It doesn't affect your
  score.

Two limits to know about: case study and interactive questions can't be
translated, and a case study question opened from your bookmarks doesn't show
its chart.

---

## For admins

Only platform admins can create or edit case studies and interactive questions.
Organisation admins can't.

### Choose the scoring for an exam

1. Open the exam in the admin area.
2. Under **Select-all-that-apply scoring**, choose **All or nothing (standard)**
   or **Partial credit (NCLEX)**.
3. Select **Save scoring**.

**Set this before students start.** It locks as soon as anyone starts a test in
the exam, including you. Partial credit also adds the calculator to every question.
Interactive questions earn partial credit under either setting.

### Upload questions from Excel

Use this to add several questions at once.

1. Open the exam and select **Import questions**.
2. Choose **Case studies and interactive questions**.
3. Select **Download template** and fill it in, one row per question. The
   template's **Guide** sheet has an example of every type.
4. Upload the file and select **Check file**.
5. Fix every error in the file and upload it again. Nothing is imported while
   any row has an error.
6. Select **Import … drafts**. Nothing is visible to students until you review
   and publish it.

Put case studies on the **Case studies** sheet and single questions on the
**Standalone items** sheet.

**Rules that prevent most errors**

- **Correct answers:** copy the choices word for word. Capital letters and extra
  spaces don't matter. If an answer doesn't match, the error names the closest
  choice.
- **Case ID:** use the same ID on all six rows of a case, and a different one
  for every case in the exam.
- **Item #:** number the rows of a case 1 to 6.
- **Exhibit:** this is the patient chart. On each row of a case, repeat the
  earlier text exactly and add new text after it.
- **Highlight:** each phrase must appear exactly once in the chart. Don't start
  a phrase with `*`, or use `[[` or `]]` in the chart.
- **Drop-down:** mark blanks as `[1]`, `[2]`. **Drag and drop:** use `____`.
- **Calculation:** in **Answer choices**, write the unit and the rounding on two
  lines. In **Correct answer(s)**, write the number, with a range if you accept
  one:

  ```text
  Answer choices:      Unit: kg
                       Round to: tenth
  Correct answer(s):   25 (24.9 to 25)
  ```

### Write a case study by hand

1. Go to **Questions**, then **Case studies**, then **New case study**.
2. Choose the exam, and enter a **Case ID** and a **Title**. Students never see
   the ID, and see the title only in review.
3. Select **Create case study**.
4. Select **Add panel** for each part of the chart. Give it a title and text,
   and use **Shows from** to choose the question where it first appears. At
   least one panel must show from question 1.
5. Select **Save changes**.
6. Select **Add question** and write each of the six questions.
7. Use the arrows to change their order, then save.
8. Select **Publish**. All six questions go live together.

If **Publish** isn't available, the page says what is missing.

> **Never put an answer in a chart panel.** Later panels are hidden on screen,
> but they are already in the student's browser.

### Write a single interactive question

1. Go to **Questions**, then **New question**.
2. Set **Type** to **Interactive format**.
3. Choose the format under **Interactive format** and fill in its fields. The
   note beginning **Still to do** shows what is missing.
4. Add a patient chart if the question needs one, and an explanation.
5. Tick **Published** when it is ready for students, then select **Create
   question**. Leave it unticked to keep a draft.

Tips for three of the formats:

- **Highlight:** put `[[ ]]` around phrases students can select and `[[* ]]`
  around the correct ones, for example
  `Client is [[*restless]]. Skin is [[warm and dry]].`
- **Drop-down and drag and drop:** turn on **Cause and effect scoring** for
  "X because of Y" sentences, and choose which blank is the cause.
- **Calculation:** only the exact answer is right unless you fill in **Accept
  from** and **Accept to**.

### Changing questions already in use

| Change | Effect on tests already started or taken |
|---|---|
| Edit an interactive question's choices or answers | They keep the old version |
| Edit a chart panel | They show the new text |
| Remove a chart panel | It disappears from them too |
| Reorder a case's questions | They keep their original order |
| Unpublish or delete a case | They keep it; new tests don't use it |

If a save fails and a case question becomes a draft, new tests stop using the
whole case. Open the question and save it again to put it back.

### Finding and exporting questions

On the **Questions** page, filter by the **Interactive** type. Questions in a
case carry a label such as **CS-01 · 3 of 6**, which opens the case. You publish
or delete a case from its own page, not one question at a time.

The Excel export leaves out case study and interactive questions. The file's
**Not exported** sheet says how many were left out.

### Common problems

| Problem | What to do |
|---|---|
| "This looks like a case-study file" or "This looks like a standard question file" | Choose the other upload type and upload again. |
| "Correct answer … doesn't match" | Copy the choice exactly from **Answer choices**. |
| "A case study needs exactly six questions" | Add the missing questions. |
| "Add a chart panel that shows from question 1" | Set one panel's **Shows from** to **Question 1**. |
| The scoring setting is locked | Someone has already started a test in that exam, so it can't be changed. |
| A case doesn't appear in tests | Check that it is published, that all six questions are ready, and that the test covers one of its subjects and has 10 or more questions. |
