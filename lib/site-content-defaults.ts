import { POLICY_DEFAULTS } from "@/lib/policy-defaults";
import type { SiteContent } from "@/lib/site-content-core";
import { DEFAULT_SUPPORT_EMAIL, SITE_DESCRIPTION } from "@/lib/site";

/**
 * The built-in copy: what a page shows until an admin saves it in
 * /admin/settings, and what "Original" restores. Once a page has been saved,
 * editing it here changes nothing on the live site.
 *
 * Every tutor claim is a rule the product enforces (README "AI tutor",
 * lib/tutor-core.ts), and the allowances are placeholders so the page can't
 * promise more than the app grants.
 */
export const SITE_CONTENT_DEFAULTS: SiteContent = {
  ...POLICY_DEFAULTS,

  contact: {
    email: DEFAULT_SUPPORT_EMAIL,
    whatsapp: "+592 641 9483",
    instagram: "https://www.instagram.com/cmeprep/",
    facebook: "https://www.facebook.com/CmePrep",
  },

  footer: {
    blurb:
      "Practice questions, timed mock exams and an AI tutor for medical board and exit examinations.",
    disclaimer:
      "CMEQbank is an independent study service. It is not affiliated with, endorsed by or approved by any examination body, including those that run the CAMC, USMLE, PLAB and NCLEX examinations. Exam names belong to their owners. Our questions are for study only and do not guarantee a result.",
  },

  guideNotice: {
    title: "Please note",
    body: "Fees, dates and centres change, so confirm them on the linked official page before you pay or travel.\n\nCMEQbank prediction questions are study guidance, not a guarantee. They are original practice questions on likely topics. They are not real, leaked or recalled exam questions, and nobody can know what will appear in your exam. CMEQbank is not affiliated with or endorsed by any of the organisations named in this guide.",
  },

  freeGuideNotice: {
    title: "Please note",
    body: "This guide is general information to help you plan and study. Rules, fees and dates change, so check anything important with the official exam body before you act on it.\n\nCMEQbank is not affiliated with or endorsed by any exam body.",
  },

  home: {
    badge: "New · an AI tutor that cites its sources",
    headline: "Pass your Medical Board\nand Exit Examinations",
    headlineAccent: "Today!",
    intro:
      "Practice questions, timed mock exams, AI-graded OSCE stations and an AI tutor that answers from the course materials — with per-subject analytics that show you exactly where to focus.",
    stats: [
      {
        value: "700+",
        label: "Doctors",
        note: "using the cmeqbank.com study group",
      },
      {
        value: "UNLIMITED",
        label: "Questions answered",
        note: "with the AI tutor",
      },
    ],
    featuresHeading: "Everything you need to walk in prepared",
    featuresIntro:
      "Built around how you actually revise — drill a subject, sit a full paper, then find out what to fix.",
    features: [
      {
        icon: "sliders",
        title: "Build any test",
        body: "Pick your subjects, question count, difficulty and time limit. A ten-question drill on Cardiology, or a full paper across every subject.",
      },
      {
        icon: "timer",
        title: "Timed mock exams",
        body: "Sit under real exam conditions. The clock runs on our servers, so refreshing or closing your laptop never buys extra time — and never loses an answer.",
      },
      {
        icon: "lightbulb",
        title: "Tutor mode",
        body: "Untimed practice that grades each question the moment you answer and shows the explanation right there — so you learn as you go, not after the paper.",
      },
      {
        icon: "sparkles",
        title: "AI tutor",
        body: "Ask anything, any time. The tutor answers from curated course materials, cites the file and page it used, and says so when a topic isn't covered instead of guessing.",
      },
      {
        icon: "stethoscope",
        title: "AI-graded OSCE stations",
        body: "Write your answer to a station in your own words. An AI examiner marks it against the model answer in seconds, then shows you the model answer to learn from.",
      },
      {
        icon: "book",
        title: "Explanations that teach",
        body: "Every question carries a written explanation, not just a correct letter. Review your wrong answers and understand why the right one is right.",
      },
      {
        icon: "target",
        title: "Know your weak areas",
        body: "Per-subject accuracy after every paper, and a dashboard that surfaces your lowest-scoring subjects — so your last weeks go where they count.",
      },
      {
        icon: "chart",
        title: "Track every attempt",
        body: "Questions attempted, running accuracy, day streak and a full history of past papers, all updated the moment you submit.",
      },
      {
        icon: "bookmark",
        title: "Bookmarks & notes",
        body: "Bookmark the questions that caught you out and keep your own notes on any of them, so they're one click away in your last week.",
      },
    ],
    tutorHeading: "Your questions, answered from the syllabus",
    tutorIntro:
      "Stuck on a concept at 11pm? Ask the tutor. It answers only from the curated course materials behind the question bank — never from the open internet — so every answer is one you can trace back to the page.",
    tutorPoints: [
      "Every answer cites its sources — the file and the page — so you can check it against your own copy.",
      "If the materials don't cover something, it says so. No confident guesses, no invented doses.",
      "Ask follow-ups. Your conversation is saved, so you can pick up tomorrow where you left off tonight.",
      "Rate any answer good or bad — feedback goes straight to our content team.",
      "{{tutor_trial}} questions free on trial, then {{tutor_daily}} a day on any subscription.",
    ],
    examsHeading: "One platform, seven examinations",
    examsIntro: "Question banks mapped to the exam you're actually sitting.",
    exams: [
      { code: "CAMC", name: "Caribbean Medical Board Exams" },
      { code: "USMLE Pt. 1", name: "USA Medical Board Exams — Basic Sciences" },
      {
        code: "USMLE Pt. 2 CK",
        name: "USA Medical Board Exams — Clinical Knowledge",
      },
      { code: "PLAB", name: "UK Medical Board Exams" },
      { code: "NCLEX", name: "USA Nursing Board Exams" },
      { code: "MBBS", name: "Exit Exams" },
      {
        code: "Practical OSCE",
        name: "Objective Structured Clinical Examination",
      },
    ],
    pricingIntro: "Start free, subscribe when you're ready.",
    teamsHeading: "Teams & Enterprises",
    teamsText:
      "Org accounts, SSO, private question banks and shared analytics for hospitals, schools and training programs.",
    closingHeading: "Start today",
    closingText:
      "Ten free questions, two practice tests and {{tutor_trial}} AI tutor questions — no card required.",
    description: SITE_DESCRIPTION,
  },

  about: {
    heading: "About Us",
    intro:
      "CMEQbank was founded in 2017 to give medical graduates smart, affordable exam preparation built for the regions the big providers overlook. Today we are Complete Medical Exams (CME) Prep Inc. We use AI to predict what your exam is most likely to test and have Residents review each question, then help you practice it until you're ready. [Published studies](https://pubmed.ncbi.nlm.nih.gov/39923067/) have shown that AI coupled with medical expert review gives the best outcomes for questions, and this is the approach we use.",
    tagline: "Predict it. Practise it. Pass it.",
    body: `## Our Mission

We want every medical graduate, from the Caribbean to Latin America, Africa and Asia, to study smarter and not just longer. We focus their revision on the topics that matter most.

## What We Do

Our prediction model is built only from legitimate, public sources:

1. **Collect.** We gather officially released past papers where an exam body publishes them, plus each exam's official content outline and sample questions.
2. **Organise.** We file every source by exam and by year.
3. **Digitise and clean.** We convert the sources into clean text and break them down by topic.
4. **Tag.** We label each item by topic and system, and match it to the official outline.
5. **Analyse.** AI finds the patterns: which topics come up most often, which are most likely to appear next, with a confidence level for each, and the question styles each topic tends to use.
6. **Write.** Our team writes original, exam-style questions on those predicted high-yield topics with the help of our AI agents.

You practise with the results:

- **Question banks** of original, exam-style questions, weighted toward predicted high-yield topics
- **An OSCE station bank** for clinical exams
- **Timed mock exams** with instant scoring
- **Real-time analytics and study plans** that focus on your weak areas

## Our Integrity Promise

- **No recalled questions.** We never use, buy or ask for questions remembered from a live exam. Doing so breaks exam rules and could put your own results at risk.
- **Original content only.** Every question on CMEQbank is written by us.
- **Honest predictions.** Our predictions are study guidance, not a guarantee of what will appear on your exam.
- **Independent.** CMEQbank is not affiliated with or endorsed by any exam body.

## What Sets Us Apart

- **AI-powered focus.** We measure what's high-yield instead of guessing.
- **Made for our region.** We serve students from the Caribbean, Latin America and developing countries, whom the big international question banks often overlook.
- **Priced for real students.** Full access starts at US$54 a month, and three months costs US$72.
- **Readiness score:** we ask every student for their exam result, with consent. About all results so far give a margin of roughly ±5 points on a pass rate compared to the results in the question bank.`,
    closing: "Smarter prep. Better outcomes.",
    contactHeading: "Contact us",
    contactIntro:
      "Questions about a plan, a question in the bank, or access for your institution? Send us a message and we'll come back to you.",
    ctaHeading: "Start practising",
    ctaText:
      "Try it free, then pick the plan that matches the examination you are preparing for.",
    description:
      "CMEQbank gives medical graduates smart, affordable exam preparation: original, exam-style questions on predicted high-yield topics, reviewed by Residents.",
  },

  teams: {
    badge: "For hospitals & training programs",
    headline: "CMEPrep for teams\nand",
    headlineAccent: "enterprises",
    intro:
      "Org accounts, SSO, private question banks, org-wide analytics and an AI tutor for every seat — everything your institution needs to prepare staff for their board examinations.",
    aiHeading: "AI study tools, included",
    aiIntro:
      "Teaching capacity that scales with the cohort — an AI tutor and an AI examiner on call for every member, at no extra cost.",
    aiFeatures: [
      {
        icon: "sparkles",
        title: "An AI tutor for every seat",
        body: "Every member can ask the tutor up to {{tutor_daily}} questions a day. It answers only from curated course materials and cites the file and page, so your cohort gets consistent, checkable teaching — not internet guesses.",
      },
      {
        icon: "stethoscope",
        title: "AI-graded OSCE stations",
        body: "Staff write out OSCE answers in their own words and an AI examiner marks them against the model answer in seconds — practical-exam practice without an examiner in the room, and every grade counts in their stats.",
      },
    ],
    customHeading: "Customization",
    customIntro:
      "Make the platform yours — your brand, your content, your standards.",
    customFeatures: [
      {
        icon: "palette",
        title: "Custom branding",
        body: "Your organisation's logo and colours across the platform, so staff study in an environment that feels like yours.",
      },
      {
        icon: "folder",
        title: "Private question banks",
        body: "Question banks specific to your organisation — a hospital's own protocols and guidelines, alongside the general banks.",
      },
      {
        icon: "sliders",
        title: "Configurable pass/fail thresholds",
        body: "Set pass marks by your organisation's own policy, not a fixed platform default.",
      },
    ],
    orgHeading: "Org & access management",
    orgIntro:
      "Run your whole organisation from one account, with the identity and compliance controls your IT team expects.",
    orgFeatures: [
      {
        icon: "users",
        title: "Org accounts up to 90 seats",
        body: "One organisation-level account covering your whole team — up to 90 users on the Team plan.",
      },
      {
        icon: "userSettings",
        title: "Org-admin role",
        body: "Add and remove staff, see rosters at a glance and reassign licences as your team changes.",
      },
      {
        icon: "key",
        title: "SSO / SAML",
        body: "Staff log in with the credentials they already have — no separate CMEPrep password to manage or forget.",
      },
      {
        icon: "refresh",
        title: "SCIM provisioning",
        body: "Accounts are created and removed automatically as staff join or leave, straight from your identity provider.",
      },
      {
        icon: "clipboard",
        title: "Audit logs",
        body: "A record of who accessed what and when — often a compliance requirement in healthcare settings.",
      },
      {
        icon: "dashboard",
        title: "Org-wide dashboard",
        body: "Completion status across all staff in one view, not just individual analytics.",
      },
    ],
    contentHeading: "Content control",
    contentIntro: "Decide who studies what — and under which conditions.",
    contentFeatures: [
      {
        icon: "list",
        title: "Assign content to teams",
        body: "Org-admins can assign specific subjects and question sets to specific teams — surgical residents see surgery, nursing staff see theirs.",
      },
      {
        icon: "timer",
        title: "Per-exam configuration",
        body: "Custom time limits or difficulty mix for each assigned exam, matched to how your programme actually tests.",
      },
    ],
    readinessHeading: "Know who's ready — before exam day",
    readinessIntro:
      "Exam readiness scores every member from their real practice — accuracy against your pass mark, trend, coverage and cadence — and flags who's likely to struggle while there's still time to intervene.",
    readinessPoints: [
      "A 0–100 readiness score per member, per exam — explainable, never a black box",
      "Timed mock results weighted above untimed practice accuracy",
      "Accuracy trend, subject coverage and study cadence over the last 8 weeks",
      "Set your sitting date and watch the countdown frame who needs help now",
      "One-click CSV export for reporting upward",
    ],
    supportHeading: "Support & commercial terms",
    supportIntro:
      "Enterprise support and billing that works the way your organisation buys.",
    supportFeatures: [
      {
        icon: "headset",
        title: "Dedicated account manager",
        body: "A named contact who knows your organisation — not just a support queue.",
      },
      {
        icon: "shield",
        title: "Priority support with an SLA",
        body: "Guaranteed response times, in writing, so issues never block a cohort mid-preparation.",
      },
      {
        icon: "receipt",
        title: "Annual invoicing & PO billing",
        body: "Invoice and purchase-order based billing on annual terms — no credit card required.",
      },
      {
        icon: "percent",
        title: "One flat price per exam",
        body: "A single annual price per examination covers your whole organisation — up to 90 users, no per-seat surprises.",
      },
    ],
    pricingHeading: "One flat price per examination",
    pricingIntro:
      "Pick the examination your cohort is sitting, create your organisation and pay online — add more examinations any time. Or contact us for invoice and purchase-order billing.",
    planLabel: "For schools & companies",
    planName: "Team",
    planPrice: "$1,200/year per exam",
    planNote: "Up to 90 users, one flat price per exam",
    planText:
      "One flat price per examination for schools and companies getting a cohort exam-ready together.",
    planFeatures: [
      "Up to 90 users",
      "Full access to one examination's question bank and mock exams",
      "Add more examinations any time — each is its own purchase",
      "Shared analytics for program directors",
      "AI tutor for every member — cited answers from the course materials",
      "AI-graded OSCE stations, in examinations that include them",
      "Private question banks",
      "Audit logs",
    ],
    closingHeading: "Bring CMEPrep to your organisation",
    closingText:
      "Tell us about your team and we'll put together the right plan.",
    description:
      "Bring cmeqbank.com to your hospital or training program: org accounts, SSO/SCIM, private question banks, an AI tutor for every seat, audit logs, admin dashboards and volume pricing.",
  },
};
