import type { HowToTopicInfo } from "@/lib/how-to-topics";

/**
 * The admin how-to guides (/admin/how-to), in reading order. Works like
 * HOW_TO_TOPICS: each section id must match a GuideSection in
 * components/guide/admin/<slug>.tsx (tests/unit/how-to-topics.test.ts checks).
 */
export const ADMIN_HOW_TO_TOPICS = [
  {
    slug: "overview",
    title: "Use the Overview",
    summary: "See how the platform is doing and what needs attention.",
    sections: [
      { id: "menu", label: "The admin menu" },
      { id: "alerts", label: "Alerts" },
      { id: "figures", label: "Revenue and activity" },
      { id: "quality", label: "Question quality" },
    ],
  },
  {
    slug: "exams",
    title: "Set up an exam",
    summary: "Create an exam, organise it, set its scoring and put it on sale.",
    sections: [
      { id: "structure", label: "How content is organised" },
      { id: "create", label: "Create an exam" },
      { id: "scoring", label: "Choose the scoring" },
      { id: "guide", label: "Write the exam guide" },
      { id: "documents", label: "Add documents" },
      { id: "sale", label: "Put it on sale or withdraw it" },
      { id: "remove", label: "Rename, reorder or delete" },
    ],
  },
  {
    slug: "questions",
    title: "Write and manage questions",
    summary: "Add, edit, publish, find and export questions.",
    sections: [
      { id: "write", label: "Write a question" },
      { id: "publish", label: "Publish" },
      { id: "find", label: "Find questions" },
      { id: "edit", label: "Edit a question already in use" },
      { id: "delete", label: "Delete and restore" },
      { id: "export", label: "Export to Excel" },
    ],
  },
  {
    slug: "import",
    title: "Import questions from Excel",
    summary: "Upload many questions at once.",
    sections: [
      { id: "steps", label: "Import a file" },
      { id: "standard", label: "Standard questions" },
      { id: "interactive", label: "Case studies and interactive questions" },
      { id: "problems", label: "Fix common errors" },
    ],
  },
  {
    slug: "case-studies",
    title: "Case studies and interactive questions",
    summary: "Write a case study or a single interactive question by hand.",
    sections: [
      { id: "case", label: "Write a case study" },
      { id: "single", label: "Write one interactive question" },
      { id: "changes", label: "Change one already in use" },
    ],
  },
  {
    slug: "reports",
    title: "Handle question reports",
    summary: "Decide what to do when students say a question is wrong.",
    sections: [
      { id: "queue", label: "Review a report" },
      { id: "outcomes", label: "Choose an outcome" },
    ],
  },
  {
    slug: "ai",
    title: "Check the AI features",
    summary: "Monitor OSCE marking, the AI tutor and translations.",
    sections: [
      { id: "osce", label: "OSCE marking" },
      { id: "tutor", label: "AI tutor" },
      { id: "translations", label: "Translations" },
    ],
  },
  {
    slug: "cme",
    title: "Build a CME course",
    summary: "Create modules, lessons and quizzes, then publish.",
    sections: [
      { id: "build", label: "Build a course" },
      { id: "lessons", label: "Types of lesson" },
      { id: "live", label: "Change a live course" },
    ],
  },
  {
    slug: "users",
    title: "Manage users",
    summary: "Find someone, give them access or change their role.",
    sections: [
      { id: "find", label: "Find a user" },
      { id: "access", label: "Give or change access" },
      { id: "trial", label: "Trial tests" },
      { id: "role", label: "Make someone an admin" },
      { id: "ban", label: "Ban or unban" },
    ],
  },
  {
    slug: "organisations",
    title: "Manage organisations",
    summary: "Set up a school or hospital that pays by invoice.",
    sections: [
      { id: "setup", label: "Set up an organisation" },
      { id: "states", label: "Active, grace and inactive" },
      { id: "people", label: "Manage people" },
      { id: "suspend", label: "Suspend an organisation" },
    ],
  },
  {
    slug: "payments",
    title: "Plans and payments",
    summary: "Set prices, check payments and deal with refunds.",
    sections: [
      { id: "plans", label: "Add or change a plan" },
      { id: "payments", label: "Check payments" },
      { id: "unclaimed", label: "Fix a payment without access" },
      { id: "refunds", label: "Refunds" },
    ],
  },
  {
    slug: "communication",
    title: "Messages, reviews and emails",
    summary: "Reply to messages, approve reviews and check that emails are sent.",
    sections: [
      { id: "messages", label: "Messages" },
      { id: "reviews", label: "Reviews" },
      { id: "emails", label: "Emails" },
      { id: "test-email", label: "Test an email" },
    ],
  },
  {
    slug: "settings",
    title: "Edit the website",
    summary: "Change contact details, policies and the text on public pages.",
    sections: [
      { id: "edit", label: "Edit a page" },
      { id: "guides", label: "Write a free guide" },
      { id: "contact", label: "Change your contact details" },
      { id: "policies", label: "Change a policy" },
      { id: "undo", label: "Undo a change" },
    ],
  },
] as const satisfies readonly HowToTopicInfo[];

export type AdminHowToTopic = (typeof ADMIN_HOW_TO_TOPICS)[number];
export type AdminHowToSlug = AdminHowToTopic["slug"];

export function findAdminHowToTopic(slug: string): AdminHowToTopic | undefined {
  return ADMIN_HOW_TO_TOPICS.find((topic) => topic.slug === slug);
}
