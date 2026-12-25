/**
 * The screenshots in the how-to guides (/how-to), by name. The files are in
 * content/guide rather than public/, because everything in public/ is served
 * without a login. app/api/guide/images/[name] is what serves them.
 *
 * Shots of real questions must never show a right answer, a verdict or a later
 * chart panel: every signed-in user can open the guide, trials included.
 */
export const GUIDE_IMAGES = {
  "setup-mode": {
    width: 1345,
    height: 896,
    alt: "Step 1 of Start a new test, with Exam mode chosen from Tutor mode, Exam mode and OSCE stations.",
  },
  "setup-subjects": {
    width: 1085,
    height: 1120,
    alt: "Step 3, Subjects. Three subjects are selected and there is a Select all button.",
  },
  "setup-format": {
    width: 1085,
    height: 1120,
    alt: "Step 4, Format, with number of questions, difficulty, translation language and time limit, and the Start test button.",
  },
  "exam-screen": {
    width: 1372,
    height: 892,
    alt: "A question in exam mode. Progress and the saved message are at the top left, the timer and calculator at the top right, and the question list on the right.",
  },
  "case-study": {
    width: 1372,
    height: 876,
    alt: "Question 1 of 6 in a case study. The patient chart is on the left, the question in the middle, and a dashed box marks the six case questions in the question list.",
  },
  calculator: {
    width: 1372,
    height: 872,
    alt: "The calculator open beside a question.",
  },
  submit: {
    width: 1184,
    height: 682,
    alt: "The Submit your test? message, warning that 5 of 20 questions are unanswered.",
  },
  results: {
    width: 1148,
    height: 1043,
    alt: "A results page: the score, the number of fully correct, partly correct, incorrect and unanswered questions, and accuracy by subject.",
  },
  dashboard: {
    width: 1568,
    height: 376,
    alt: "The top of the dashboard: questions attempted, accuracy, day streak and the Start new test button.",
  },
  "study-plan": {
    width: 1260,
    height: 952,
    alt: "A study plan with five goals for the week. Two are ticked, and three focus sessions have a Start button.",
  },
  history: {
    width: 1372,
    height: 880,
    alt: "Test history filtered to completed tests, with the date, number of questions, score and a View link for each.",
  },
  "ai-tutor": {
    width: 1353,
    height: 896,
    alt: "The AI tutor page, with three example questions and a box to type your own.",
  },
} as const;

export type GuideImageName = keyof typeof GUIDE_IMAGES;

/** Own keys only, so the name in a URL can never become a path. */
export function isGuideImage(name: string): name is GuideImageName {
  return Object.hasOwn(GUIDE_IMAGES, name);
}
