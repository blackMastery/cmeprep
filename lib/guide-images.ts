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

/**
 * The screenshots in the admin guides (/admin/how-to), from
 * content/admin-guide. app/api/admin/guide/images/[name] serves them to admins
 * only. They show admin screens, so replace real names and emails before
 * taking one.
 */
export const ADMIN_GUIDE_IMAGES = {
  overview: {
    width: 1568,
    height: 718,
    alt: "The admin Overview: the admin menu, an alert, buttons for the time range and exam, and four revenue figures.",
  },
  questions: {
    width: 1408,
    height: 840,
    alt: "The Questions page: buttons for Case studies, Reports, Export and New question, then filters, then a table of questions.",
  },
  "question-editor": {
    width: 1288,
    height: 935,
    alt: "The New question form with a made-up question, and a student preview beside it showing the correct answer.",
  },
  exams: {
    width: 1556,
    height: 784,
    alt: "The Exams page: a form to add an exam, and a card for each exam with its number of specialties, subjects and questions.",
  },
  import: {
    width: 1177,
    height: 1008,
    alt: "The Import questions page: a choice of two upload types, a Download template button and a box to drop an Excel file in.",
  },
  "case-editor": {
    width: 1353,
    height: 896,
    alt: "A case study being edited: its title, a patient chart panel that shows from question 1, and an Unpublish button.",
  },
  user: {
    width: 1288,
    height: 941,
    alt: "A user page with their activity, their role and trial limit, a Ban user button and a form to grant a subscription.",
  },
  organisation: {
    width: 1334,
    height: 896,
    alt: "An organisation page with its name and seat cap, a form to grant a subscription and a form to invite people.",
  },
  plans: {
    width: 1206,
    height: 980,
    alt: "The Add a plan form, with name, price, billing period line, access duration, description and features.",
  },
  translations: {
    width: 1417,
    height: 840,
    alt: "The Translations page: four totals, then a list of languages that can each be switched on.",
  },
  reviews: {
    width: 1441,
    height: 840,
    alt: "Two reviews waiting for a decision, each with Publish and Reject buttons.",
  },
  emails: {
    width: 1299,
    height: 924,
    alt: "The Emails page: six status figures, buttons to run a job, a template tester and a list of queued emails.",
  },
  cme: {
    width: 1177,
    height: 1008,
    alt: "A draft CME course: its details, a note on what is missing before it can be published, and one module with one lesson.",
  },
} as const;

export type AdminGuideImageName = keyof typeof ADMIN_GUIDE_IMAGES;

export function isAdminGuideImage(name: string): name is AdminGuideImageName {
  return Object.hasOwn(ADMIN_GUIDE_IMAGES, name);
}
