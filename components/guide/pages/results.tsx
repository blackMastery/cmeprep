import {
  GuideSection,
  LIST,
  PageLink,
  Screenshot,
} from "@/components/guide/guide-parts";

export function Results() {
  return (
    <>
      <GuideSection id="review" title="See your results">
        <Screenshot
          name="results"
          narrow
          caption="Use accuracy by subject to decide what to study next."
        />
        <p>
          From your results, select the <strong>Review</strong> button to go
          through the questions. For each one, you can:
        </p>
        <ul className={LIST}>
          <li>see your answer, the correct answer and the explanation</li>
          <li>add a note, or bookmark it to study later</li>
          <li>show all questions, or only those where you lost points</li>
        </ul>
        <p>
          For a case study, the full patient chart appears above its questions
          and shows when each part was added. To open an old test, select{" "}
          <strong>History</strong>, then <strong>View</strong>.
        </p>
      </GuideSection>

      <GuideSection id="history" title="History">
        <p>
          <PageLink href="/tests">History</PageLink> lists every test you have
          started, newest first. Use the buttons at the top to show only some of
          them.
        </p>
        <Screenshot name="history" caption="Completed tests. In tutor mode, the score is based on the questions you answered." />
        <ul className={LIST}>
          <li>
            <strong>Resume</strong> continues an unfinished test. Tutor and OSCE
            sessions wait for you. An exam-mode test can be continued only until
            its time runs out.
          </li>
          <li>
            <strong>View</strong> opens the results of a finished test.
          </li>
        </ul>
      </GuideSection>

      <GuideSection id="bookmarks" title="Bookmarks and notes">
        <ul className={LIST}>
          <li>
            <strong>Save a question:</strong> select the bookmark icon while you
            review a test, or after you check an answer in tutor mode or an OSCE
            station.
          </li>
          <li>
            <strong>Add a note:</strong> select <strong>Add note</strong> in the
            same places. Write what was tricky or what to remember.
          </li>
          <li>
            <strong>Study them later:</strong> open{" "}
            <PageLink href="/bookmarks">Bookmarks</PageLink> and try to recall the
            answer before you select <strong>Show answer</strong>.
          </li>
        </ul>
      </GuideSection>
    </>
  );
}
