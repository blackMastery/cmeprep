export type HowToTopicInfo = {
  slug: string;
  title: string;
  summary: string;
  sections: readonly { id: string; label: string }[];
};

/**
 * The how-to guides (/how-to): one entry per page, in reading order. The
 * landing page, side menu and next/previous links are all built from this
 * list. Each section id must match a GuideSection on that page
 * (tests/unit/how-to-topics.test.ts checks).
 */
export const HOW_TO_TOPICS = [
  {
    slug: "getting-started",
    title: "Find your way around",
    summary: "What's in the menu and on your dashboard.",
    sections: [
      { id: "site", label: "The menu" },
      { id: "dashboard", label: "Dashboard" },
    ],
  },
  {
    slug: "take-a-test",
    title: "Take a test",
    summary: "Set up a test, choose a mode, answer and submit.",
    sections: [
      { id: "start", label: "Start a test" },
      { id: "modes", label: "Choose a mode" },
      { id: "taking", label: "Answer the questions" },
      { id: "exam-mode", label: "In exam mode" },
      { id: "tutor-mode", label: "In tutor mode" },
      { id: "shortcuts", label: "Keyboard shortcuts" },
      { id: "calculator", label: "Calculator" },
    ],
  },
  {
    slug: "case-studies",
    title: "Work through a case study",
    summary: "Use the patient chart to answer six linked questions.",
    sections: [
      { id: "chart", label: "The patient chart" },
      { id: "steps", label: "Work through a case" },
      { id: "good-to-know", label: "Good to know" },
      { id: "sample", label: "Try a short case" },
    ],
  },
  {
    slug: "question-types",
    title: "Question types and scoring",
    summary: "Practise each type of question and see how it is scored.",
    sections: [
      { id: "types", label: "Practise each type" },
      { id: "scoring", label: "How scoring works" },
    ],
  },
  {
    slug: "results",
    title: "Review your results",
    summary: "Go over your answers, find old tests and save questions.",
    sections: [
      { id: "review", label: "See your results" },
      { id: "history", label: "History" },
      { id: "bookmarks", label: "Bookmarks and notes" },
    ],
  },
  {
    slug: "study-tools",
    title: "Plan your study",
    summary: "Use the study plan, AI tutor and exam documents.",
    sections: [
      { id: "study-plan", label: "Study plan" },
      { id: "ai-tutor", label: "AI tutor" },
      { id: "resources", label: "Resources" },
    ],
  },
  {
    slug: "cme",
    title: "Take a CME course",
    summary: "Complete lessons and quizzes, and get your certificate.",
    sections: [
      { id: "course", label: "Take a course" },
      { id: "certificates", label: "Certificates" },
    ],
  },
  {
    slug: "organisations",
    title: "Use an organisation account",
    summary: "Join your school or hospital and do its assignments.",
    sections: [
      { id: "join", label: "Join an organisation" },
      { id: "assignments", label: "Do an assignment" },
      { id: "sharing", label: "What your organisation sees" },
    ],
  },
  {
    slug: "account",
    title: "Manage your account",
    summary: "Your profile, emails, free trial, payments and limits.",
    sections: [
      { id: "profile", label: "Profile and emails" },
      { id: "access", label: "Trial and paid access" },
      { id: "limits", label: "Daily limits" },
    ],
  },
  {
    slug: "common-questions",
    title: "Common questions",
    summary: "Quick answers, and how to contact us.",
    sections: [
      { id: "tests", label: "Tests and questions" },
      { id: "your-account", label: "Access and certificates" },
      { id: "contact", label: "Get more help" },
    ],
  },
] as const satisfies readonly HowToTopicInfo[];

export type HowToTopic = (typeof HOW_TO_TOPICS)[number];
export type HowToSlug = HowToTopic["slug"];

export function findHowToTopic(slug: string): HowToTopic | undefined {
  return HOW_TO_TOPICS.find((topic) => topic.slug === slug);
}
