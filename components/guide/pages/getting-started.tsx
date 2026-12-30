import {
  GuideSection,
  LIST,
  PageLink,
  Screenshot,
} from "@/components/guide/guide-parts";

const AREAS = [
  { href: "/dashboard", name: "Dashboard", what: "Your progress, recent tests and weak subjects" },
  { href: "/tests/new", name: "New test", what: "Start a practice test or mock exam" },
  { href: "/plan", name: "Study plan", what: "Goals for this week, based on your results" },
  { href: "/resources", name: "Resources", what: "The guide, syllabus and reference documents for your exam" },
  { href: "/guides", name: "Guides", what: "Free guides on choosing, applying for and preparing for an exam" },
  { href: "/tutor", name: "AI tutor", what: "Ask questions about your study materials" },
  { href: "/tests", name: "History", what: "Continue a test or look back at old ones" },
  { href: "/cme", name: "CME", what: "Free courses with quizzes and certificates" },
  { href: "/bookmarks", name: "Bookmarks", what: "Questions you saved to study again" },
  { href: "/profile", name: "Profile", what: "Your name, language, emails, password and access" },
];

export function GettingStarted() {
  return (
    <>
      <GuideSection id="site" title="The menu">
        <p>
          Use the menu on the left. On a phone, open it with the menu button at the
          top.
        </p>
        <dl className="divide-y divide-border rounded-xl border border-border bg-card px-4">
          {AREAS.map(({ href, name, what }) => (
            <div key={href} className="py-3 sm:flex sm:gap-4">
              <dt className="sm:w-32 sm:shrink-0">
                <PageLink href={href}>{name}</PageLink>
              </dt>
              <dd>{what}</dd>
            </div>
          ))}
        </dl>
        <p>
          If you belong to an organisation, you also see{" "}
          <strong>Assignments</strong>. The moon or sun button at the top switches
          between light and dark colours.
        </p>
        <p>
          A <strong>New</strong> label marks a page we added recently. It goes
          away once you open the page.
        </p>
      </GuideSection>

      <GuideSection id="dashboard" title="Dashboard">
        <Screenshot name="dashboard" caption="Your totals are at the top of the dashboard." />
        <ul className={LIST}>
          <li>
            <strong>Accuracy</strong> combines all your practice. If you have used
            more than one mode, each is shown below it.
          </li>
          <li>
            <strong>Day streak</strong> counts the days in a row on which you
            answered questions.
          </li>
          <li>
            <strong>Past tests</strong> lists your recent tests. Select{" "}
            <strong>Resume</strong> or <strong>View</strong>.
          </li>
          <li>
            <strong>Weak areas</strong> shows your lowest-scoring subjects. A
            subject can appear after 5 answers.
          </li>
        </ul>
      </GuideSection>
    </>
  );
}
