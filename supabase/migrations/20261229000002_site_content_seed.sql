-- The copy already on the site, stored as version 1 of each page so that it
-- can be read and edited in the database as well as in /admin/settings.
--
-- Same text as lib/site-content-defaults.ts and lib/policy-defaults.ts on the
-- day this was written. {{email}} and the like are filled in by the site.
-- created_at is the date the policies were published, because a policy's
-- "Last updated" line shows it. Safe to run again: a page that already has a
-- version 1 is left alone.
insert into site_content_versions (key, version, value, created_at) values
('contact', 1, $copy${
  "email": "info@cmeqbank.com",
  "whatsapp": "+592 641 9483",
  "instagram": "https://www.instagram.com/cmeprep/",
  "facebook": "https://www.facebook.com/CmePrep"
}$copy$::jsonb, '2026-12-28T12:00:00Z'),
('footer', 1, $copy${
  "blurb": "Practice questions, timed mock exams and an AI tutor for medical board and exit examinations.",
  "disclaimer": "CMEQbank is an independent study service. It is not affiliated with, endorsed by or approved by any examination body, including those that run the CAMC, USMLE, PLAB and NCLEX examinations. Exam names belong to their owners. Our questions are for study only and do not guarantee a result."
}$copy$::jsonb, '2026-12-28T12:00:00Z'),
('home', 1, $copy${
  "badge": "New · an AI tutor that cites its sources",
  "headline": "Pass your Medical Board\nand Exit Examinations",
  "headlineAccent": "Today!",
  "intro": "Practice questions, timed mock exams, AI-graded OSCE stations and an AI tutor that answers from the course materials — with per-subject analytics that show you exactly where to focus.",
  "stats": [
    {
      "value": "700+",
      "label": "Doctors",
      "note": "using the cmeqbank.com study group"
    },
    {
      "value": "UNLIMITED",
      "label": "Questions answered",
      "note": "with the AI tutor"
    }
  ],
  "featuresHeading": "Everything you need to walk in prepared",
  "featuresIntro": "Built around how you actually revise — drill a subject, sit a full paper, then find out what to fix.",
  "features": [
    {
      "icon": "sliders",
      "title": "Build any test",
      "body": "Pick your subjects, question count, difficulty and time limit. A ten-question drill on Cardiology, or a full paper across every subject."
    },
    {
      "icon": "timer",
      "title": "Timed mock exams",
      "body": "Sit under real exam conditions. The clock runs on our servers, so refreshing or closing your laptop never buys extra time — and never loses an answer."
    },
    {
      "icon": "lightbulb",
      "title": "Tutor mode",
      "body": "Untimed practice that grades each question the moment you answer and shows the explanation right there — so you learn as you go, not after the paper."
    },
    {
      "icon": "sparkles",
      "title": "AI tutor",
      "body": "Ask anything, any time. The tutor answers from curated course materials, cites the file and page it used, and says so when a topic isn't covered instead of guessing."
    },
    {
      "icon": "stethoscope",
      "title": "AI-graded OSCE stations",
      "body": "Write your answer to a station in your own words. An AI examiner marks it against the model answer in seconds, then shows you the model answer to learn from."
    },
    {
      "icon": "book",
      "title": "Explanations that teach",
      "body": "Every question carries a written explanation, not just a correct letter. Review your wrong answers and understand why the right one is right."
    },
    {
      "icon": "target",
      "title": "Know your weak areas",
      "body": "Per-subject accuracy after every paper, and a dashboard that surfaces your lowest-scoring subjects — so your last weeks go where they count."
    },
    {
      "icon": "chart",
      "title": "Track every attempt",
      "body": "Questions attempted, running accuracy, day streak and a full history of past papers, all updated the moment you submit."
    },
    {
      "icon": "bookmark",
      "title": "Bookmarks & notes",
      "body": "Bookmark the questions that caught you out and keep your own notes on any of them, so they're one click away in your last week."
    }
  ],
  "tutorHeading": "Your questions, answered from the syllabus",
  "tutorIntro": "Stuck on a concept at 11pm? Ask the tutor. It answers only from the curated course materials behind the question bank — never from the open internet — so every answer is one you can trace back to the page.",
  "tutorPoints": [
    "Every answer cites its sources — the file and the page — so you can check it against your own copy.",
    "If the materials don't cover something, it says so. No confident guesses, no invented doses.",
    "Ask follow-ups. Your conversation is saved, so you can pick up tomorrow where you left off tonight.",
    "Rate any answer good or bad — feedback goes straight to our content team.",
    "{{tutor_trial}} questions free on trial, then {{tutor_daily}} a day on any subscription."
  ],
  "examsHeading": "One platform, seven examinations",
  "examsIntro": "Question banks mapped to the exam you're actually sitting.",
  "exams": [
    {
      "code": "CAMC",
      "name": "Caribbean Medical Board Exams"
    },
    {
      "code": "USMLE Pt. 1",
      "name": "USA Medical Board Exams — Basic Sciences"
    },
    {
      "code": "USMLE Pt. 2 CK",
      "name": "USA Medical Board Exams — Clinical Knowledge"
    },
    {
      "code": "PLAB",
      "name": "UK Medical Board Exams"
    },
    {
      "code": "NCLEX",
      "name": "USA Nursing Board Exams"
    },
    {
      "code": "MBBS",
      "name": "Exit Exams"
    },
    {
      "code": "Practical OSCE",
      "name": "Objective Structured Clinical Examination"
    }
  ],
  "pricingIntro": "Start free, subscribe when you're ready.",
  "teamsHeading": "Teams & Enterprises",
  "teamsText": "Org accounts, SSO, private question banks and shared analytics for hospitals, schools and training programs.",
  "closingHeading": "Start today",
  "closingText": "Ten free questions, two practice tests and {{tutor_trial}} AI tutor questions — no card required.",
  "description": "CME question bank: practice questions, mock exams and an AI tutor for medical board and exit exams — CAMC, USMLE, PLAB, NCLEX, MBBS and OSCE. Start free."
}$copy$::jsonb, '2026-12-28T12:00:00Z'),
('about', 1, $copy${
  "heading": "About Us",
  "intro": "CMEQbank was founded in 2017 to give medical graduates smart, affordable exam preparation built for the regions the big providers overlook. Today we are Complete Medical Exams (CME) Prep Inc. We use AI to predict what your exam is most likely to test and have Residents review each question, then help you practice it until you're ready. [Published studies](https://pubmed.ncbi.nlm.nih.gov/39923067/) have shown that AI coupled with medical expert review gives the best outcomes for questions, and this is the approach we use.",
  "tagline": "Predict it. Practise it. Pass it.",
  "body": "## Our Mission\n\nWe want every medical graduate, from the Caribbean to Latin America, Africa and Asia, to study smarter and not just longer. We focus their revision on the topics that matter most.\n\n## What We Do\n\nOur prediction model is built only from legitimate, public sources:\n\n1. **Collect.** We gather officially released past papers where an exam body publishes them, plus each exam's official content outline and sample questions.\n2. **Organise.** We file every source by exam and by year.\n3. **Digitise and clean.** We convert the sources into clean text and break them down by topic.\n4. **Tag.** We label each item by topic and system, and match it to the official outline.\n5. **Analyse.** AI finds the patterns: which topics come up most often, which are most likely to appear next, with a confidence level for each, and the question styles each topic tends to use.\n6. **Write.** Our team writes original, exam-style questions on those predicted high-yield topics with the help of our AI agents.\n\nYou practise with the results:\n\n- **Question banks** of original, exam-style questions, weighted toward predicted high-yield topics\n- **An OSCE station bank** for clinical exams\n- **Timed mock exams** with instant scoring\n- **Real-time analytics and study plans** that focus on your weak areas\n\n## Our Integrity Promise\n\n- **No recalled questions.** We never use, buy or ask for questions remembered from a live exam. Doing so breaks exam rules and could put your own results at risk.\n- **Original content only.** Every question on CMEQbank is written by us.\n- **Honest predictions.** Our predictions are study guidance, not a guarantee of what will appear on your exam.\n- **Independent.** CMEQbank is not affiliated with or endorsed by any exam body.\n\n## What Sets Us Apart\n\n- **AI-powered focus.** We measure what's high-yield instead of guessing.\n- **Made for our region.** We serve students from the Caribbean, Latin America and developing countries, whom the big international question banks often overlook.\n- **Priced for real students.** Full access starts at US$54 a month, and three months costs US$72.\n- **Readiness score:** we ask every student for their exam result, with consent. About all results so far give a margin of roughly ±5 points on a pass rate compared to the results in the question bank.",
  "closing": "Smarter prep. Better outcomes.",
  "contactHeading": "Contact us",
  "contactIntro": "Questions about a plan, a question in the bank, or access for your institution? Send us a message and we'll come back to you.",
  "ctaHeading": "Start practising",
  "ctaText": "Try it free, then pick the plan that matches the examination you are preparing for.",
  "description": "CMEQbank gives medical graduates smart, affordable exam preparation: original, exam-style questions on predicted high-yield topics, reviewed by Residents."
}$copy$::jsonb, '2026-12-28T12:00:00Z'),
('teams', 1, $copy${
  "badge": "For hospitals & training programs",
  "headline": "CMEPrep for teams\nand",
  "headlineAccent": "enterprises",
  "intro": "Org accounts, SSO, private question banks, org-wide analytics and an AI tutor for every seat — everything your institution needs to prepare staff for their board examinations.",
  "aiHeading": "AI study tools, included",
  "aiIntro": "Teaching capacity that scales with the cohort — an AI tutor and an AI examiner on call for every member, at no extra cost.",
  "aiFeatures": [
    {
      "icon": "sparkles",
      "title": "An AI tutor for every seat",
      "body": "Every member can ask the tutor up to {{tutor_daily}} questions a day. It answers only from curated course materials and cites the file and page, so your cohort gets consistent, checkable teaching — not internet guesses."
    },
    {
      "icon": "stethoscope",
      "title": "AI-graded OSCE stations",
      "body": "Staff write out OSCE answers in their own words and an AI examiner marks them against the model answer in seconds — practical-exam practice without an examiner in the room, and every grade counts in their stats."
    }
  ],
  "customHeading": "Customization",
  "customIntro": "Make the platform yours — your brand, your content, your standards.",
  "customFeatures": [
    {
      "icon": "palette",
      "title": "Custom branding",
      "body": "Your organisation's logo and colours across the platform, so staff study in an environment that feels like yours."
    },
    {
      "icon": "folder",
      "title": "Private question banks",
      "body": "Question banks specific to your organisation — a hospital's own protocols and guidelines, alongside the general banks."
    },
    {
      "icon": "sliders",
      "title": "Configurable pass/fail thresholds",
      "body": "Set pass marks by your organisation's own policy, not a fixed platform default."
    }
  ],
  "orgHeading": "Org & access management",
  "orgIntro": "Run your whole organisation from one account, with the identity and compliance controls your IT team expects.",
  "orgFeatures": [
    {
      "icon": "users",
      "title": "Org accounts up to 90 seats",
      "body": "One organisation-level account covering your whole team — up to 90 users on the Team plan."
    },
    {
      "icon": "userSettings",
      "title": "Org-admin role",
      "body": "Add and remove staff, see rosters at a glance and reassign licences as your team changes."
    },
    {
      "icon": "key",
      "title": "SSO / SAML",
      "body": "Staff log in with the credentials they already have — no separate CMEPrep password to manage or forget."
    },
    {
      "icon": "refresh",
      "title": "SCIM provisioning",
      "body": "Accounts are created and removed automatically as staff join or leave, straight from your identity provider."
    },
    {
      "icon": "clipboard",
      "title": "Audit logs",
      "body": "A record of who accessed what and when — often a compliance requirement in healthcare settings."
    },
    {
      "icon": "dashboard",
      "title": "Org-wide dashboard",
      "body": "Completion status across all staff in one view, not just individual analytics."
    }
  ],
  "contentHeading": "Content control",
  "contentIntro": "Decide who studies what — and under which conditions.",
  "contentFeatures": [
    {
      "icon": "list",
      "title": "Assign content to teams",
      "body": "Org-admins can assign specific subjects and question sets to specific teams — surgical residents see surgery, nursing staff see theirs."
    },
    {
      "icon": "timer",
      "title": "Per-exam configuration",
      "body": "Custom time limits or difficulty mix for each assigned exam, matched to how your programme actually tests."
    }
  ],
  "readinessHeading": "Know who's ready — before exam day",
  "readinessIntro": "Exam readiness scores every member from their real practice — accuracy against your pass mark, trend, coverage and cadence — and flags who's likely to struggle while there's still time to intervene.",
  "readinessPoints": [
    "A 0–100 readiness score per member, per exam — explainable, never a black box",
    "Timed mock results weighted above untimed practice accuracy",
    "Accuracy trend, subject coverage and study cadence over the last 8 weeks",
    "Set your sitting date and watch the countdown frame who needs help now",
    "One-click CSV export for reporting upward"
  ],
  "supportHeading": "Support & commercial terms",
  "supportIntro": "Enterprise support and billing that works the way your organisation buys.",
  "supportFeatures": [
    {
      "icon": "headset",
      "title": "Dedicated account manager",
      "body": "A named contact who knows your organisation — not just a support queue."
    },
    {
      "icon": "shield",
      "title": "Priority support with an SLA",
      "body": "Guaranteed response times, in writing, so issues never block a cohort mid-preparation."
    },
    {
      "icon": "receipt",
      "title": "Annual invoicing & PO billing",
      "body": "Invoice and purchase-order based billing on annual terms — no credit card required."
    },
    {
      "icon": "percent",
      "title": "One flat price per exam",
      "body": "A single annual price per examination covers your whole organisation — up to 90 users, no per-seat surprises."
    }
  ],
  "pricingHeading": "One flat price per examination",
  "pricingIntro": "Pick the examination your cohort is sitting, create your organisation and pay online — add more examinations any time. Or contact us for invoice and purchase-order billing.",
  "planLabel": "For schools & companies",
  "planName": "Team",
  "planPrice": "$1,200/year per exam",
  "planNote": "Up to 90 users, one flat price per exam",
  "planText": "One flat price per examination for schools and companies getting a cohort exam-ready together.",
  "planFeatures": [
    "Up to 90 users",
    "Full access to one examination's question bank and mock exams",
    "Add more examinations any time — each is its own purchase",
    "Shared analytics for program directors",
    "AI tutor for every member — cited answers from the course materials",
    "AI-graded OSCE stations, in examinations that include them",
    "Private question banks",
    "Audit logs"
  ],
  "closingHeading": "Bring CMEPrep to your organisation",
  "closingText": "Tell us about your team and we'll put together the right plan.",
  "description": "Bring cmeqbank.com to your hospital or training program: org accounts, SSO/SCIM, private question banks, an AI tutor for every seat, audit logs, admin dashboards and volume pricing."
}$copy$::jsonb, '2026-12-28T12:00:00Z'),
('terms', 1, $copy${
  "title": "Terms of Use",
  "description": "The agreement between you and CMEQbank: accounts, plans and payment, acceptable use, the AI tutor, and how disputes are handled.",
  "body": "These terms are the agreement between you and Complete Medical Exams (CME) Prep Inc (“CMEQbank”, “we”, “us”) for using cmeqbank.com. By creating an account, taking a free test or buying a plan, you agree to them. If you do not agree, please do not use the service.\n\n## 1. Who we are\n\nCMEQbank is a trading name of Complete Medical Exams (CME) Prep Inc. You can reach us at {{email}} or on WhatsApp at {{whatsapp}}.\n\n## 2. What we provide\n\nCMEQbank is an online study service for people preparing for medical and nursing examinations. Depending on your plan and exam, it includes practice questions with explanations, timed mock exams, OSCE stations, progress reports and an AI tutor.\n\nWe add, correct and retire questions over time. We will not take away a main feature of a plan you have already paid for unless we have to for legal, safety or security reasons. If we do, the refund policy applies.\n\n## 3. Study help only\n\n- **No guarantee.** We do not promise that you will pass, reach a score, or see any question or topic in your exam. Predictions and readiness scores are study guidance. See the [exam disclaimer](/disclaimer).\n- **Not medical advice.** Our content is for exam study. Do not use it to diagnose or treat anyone. Follow current local guidelines and your supervisors.\n- **Check dates and rules.** Exam content, fees and dates change. The exam body’s own website is always the final word.\n\n## 4. Your account\n\nYou must be at least 18 to open an account, unless your school gives you access under an agreement with us. Give us correct details and keep your password private. One account is for one person. Tell us straight away if you think someone else has used your account.\n\n## 5. Plans, prices and payment\n\n- Prices are shown in US dollars before you pay. Any tax we have to charge is shown at checkout.\n- Each paid plan covers one examination, which you choose when you buy.\n- You pay once, through PayPal. Access starts when payment is confirmed and lasts for the period shown for your plan.\n- **Plans do not renew automatically.** When your access ends, we do not charge you again unless you buy another plan.\n- Your bank or PayPal may add its own currency or card charges. We do not control these.\n- If we change a price, the change does not affect a plan you have already bought.\n\nOur [refund policy](/refunds) is part of these terms.\n\n## 6. What you may not do\n\n- Share, sell or lend your account.\n- Copy, record, download in bulk, republish or sell our questions, explanations or other content.\n- Use automated tools to collect our content, or use it to train or build an AI system or a competing product.\n- **Post, send or ask us for real exam questions or answers remembered from an exam.** This can break exam rules and the law. We will remove them.\n- Enter names or details that could identify a real patient.\n- Try to get around usage limits, break our security or disturb the service for others.\n- Post anything unlawful, abusive or misleading, including false reviews.\n\n## 7. The AI tutor and AI marking\n\nThe tutor and the OSCE feedback are produced by artificial intelligence, not a person. They can be wrong or out of date, so check important points against the source shown or a trusted reference. OSCE marks are practice feedback, not an official result. Daily limits are shown on the plan page.\n\n## 8. Our content and yours\n\nWe, or those who license content to us, own the service and everything in it. While your access lasts, you may use it for your own personal study. You get no other rights in it.\n\nYou keep ownership of what you write, such as notes, OSCE answers and reviews. You allow us to store and process it to run the service. If you post a public review, you also allow us to show it on our site and in our marketing. You can ask us to remove it at any time.\n\nIf you believe something on our site copies your work, write to {{email}} with a link to it and proof that it is yours.\n\n## 9. Suspending or closing an account\n\nYou can close your account at any time by emailing us. We may suspend or close an account that seriously or repeatedly breaks these terms. Where we can, we will warn you first, give the reason and let you reply. If we close a paid account without a serious breach on your side, we refund the unused part of your plan.\n\n## 10. If something goes wrong\n\nWe provide the service with reasonable care and skill, but we cannot promise that it will never have errors or interruptions. If it does not work as described, tell us so that we can fix it. If we cannot fix it within a reasonable time, the refund policy applies.\n\nWe are responsible for loss that you suffer because we broke these terms or did not use reasonable care, where that loss was foreseeable. We are not responsible for loss caused by events outside our reasonable control, or for exam results, exam fees, travel costs or lost earnings that follow from an exam result. Our total responsibility to you for a plan is limited to the greater of US$100 and what you paid for that plan.\n\n**Nothing in these terms limits our responsibility for death or personal injury caused by our negligence, for fraud, or for anything else the law does not allow us to limit.** Your rights as a consumer are not affected.\n\n## 11. Changes to these terms\n\nWe may update these terms, for example when the law or the service changes. We will post the new version here with its date and email you about important changes at least 14 days ahead. If a change puts you at a real disadvantage during a paid plan, you may cancel and get a refund for the unused time.\n\n## 12. Law and disputes\n\nPlease contact us first, because most problems can be solved by email. We aim to reply to complaints within 14 days.\n\nThe law of Guyana applies to these terms, and the courts of Guyana can hear disputes. If you are a consumer living elsewhere, you also keep any protection that your own country’s law gives you and does not allow a contract to remove, including any right to use your local courts.\n\n## 13. General\n\nIf a court finds one part of these terms invalid, the rest still applies. If we delay in using a right, we do not lose it. We may transfer our business and this agreement to another company if your rights stay the same. You may not transfer your account. Schools and other organisations also need a signed agreement with us, and that agreement takes priority over these terms where the two differ."
}$copy$::jsonb, '2026-12-28T12:00:00Z'),
('refunds', 1, $copy${
  "title": "Refund Policy",
  "description": "When you can get your money back for a CMEQbank plan, how to ask, and how long a refund takes.",
  "body": "You can get a full refund within 7 days of paying if you have answered no more than 100 questions on that plan. Consumers in the UK and the European Economic Area have 14 days, with no question limit. Email {{email}}. You do not have to give a reason.\n\n## When we refund you\n\n| Situation | What you get back |\n| --- | --- |\n| You ask within 7 days of paying and have answered 100 questions or fewer | Full refund |\n| You are a consumer in the UK or the European Economic Area and you cancel within 14 days of buying | Full refund, however many questions you have answered |\n| You were charged twice or by mistake | Full refund of the extra payment |\n| You paid but we could not give you access | Full refund |\n| The service has a serious fault or is not as described, and we cannot fix it within a reasonable time | Refund for the unused time, or more where the law gives you more |\n| We stop offering your plan or your exam while your access is running | Refund for the unused time |\n\n“Unused time” means the days left on your plan divided by the total days, multiplied by what you paid.\n\n## When we normally do not\n\nOutside the situations above, we do not normally refund a plan because:\n\n- you did not pass, or did not get the score you wanted\n- your exam date changed, or you decided not to sit the exam\n- you did not use the plan\n- we closed your account because you seriously broke the [terms of use](/terms).\n\nIf you have had an illness, bereavement or similar difficulty, write to us anyway. We will look at it individually.\n\n## How to ask\n\nEmail {{email}} from the address on your account. Tell us the plan, the date you paid and, if you have it, the PayPal transaction number. You can use these words:\n\n> I want to cancel my CMEQbank plan for [exam], bought on [date], and have my payment refunded. My name is [name] and my account email is [email].\n\nWe will confirm that we have your request. We pay approved refunds within 14 days of your request, to the PayPal account or card you paid with. We do not charge a fee for a refund. Your access to the plan ends when the refund is made.\n\n## Trials, free tests and renewals\n\nThe free trial and free tests cost nothing, so there is nothing to refund. Paid plans end by themselves and do not renew, so you do not need to cancel to avoid another charge.\n\n## School and hospital plans\n\nRefunds for an organisation’s plan are set out in its signed agreement with us.\n\n## Your legal rights\n\nThis policy adds to your rights under consumer law. It does not replace them. You can also use PayPal’s own dispute process, but please write to us first, as it is usually quicker."
}$copy$::jsonb, '2026-12-28T12:00:00Z'),
('disclaimer', 1, $copy${
  "title": "Exam Disclaimer",
  "description": "CMEQbank is an independent study service, not affiliated with any examination body. What our predictions and scores do and do not mean.",
  "body": "CMEQbank is an independent study service. We are not affiliated with, endorsed by or approved by any examination body, and our questions are not official exam questions.\n\n## Exam names\n\nWe use exam names only to say which exam our study material is for. They belong to their owners.\n\n| Exam | Run by |\n| --- | --- |\n| USMLE® | A joint program of the Federation of State Medical Boards and the National Board of Medical Examiners |\n| NCLEX-RN® | National Council of State Boards of Nursing |\n| PLAB | General Medical Council (UK) |\n| CAMC | Caribbean Association of Medical Councils |\n| MBBS exit exams | The university or authority that sets each exam |\n\nNone of these organisations sponsors, reviews or endorses CMEQbank.\n\n## Predictions are not promises\n\nWhen we say a topic is “predicted” or “likely”, we mean that we think it is worth studying, based on published exam outlines and similar public information. **Predictions are study guidance, not a guarantee.** We do not know what will be in any exam. Your exam may include topics we did not predict and leave out topics we did.\n\nStudy the whole syllabus. Do not rely only on our predictions.\n\n## Scores are not results\n\nPractice scores, readiness scores and AI marks for OSCE stations show how you did on our material. They are not official marks and do not tell you whether you will pass. Reviews describe one person’s experience, and yours may be different.\n\n## AI and medical content\n\nSome material may be prepared with the help of AI, and the AI tutor’s answers are written by a machine. Mistakes can happen and guidelines change. If you find an error, tell us at {{email}} and we will check it.\n\nOur content is for exam study. It is not medical advice and must not be used to treat patients."
}$copy$::jsonb, '2026-12-28T12:00:00Z'),
('privacy', 1, $copy${
  "title": "Privacy Policy",
  "description": "What CMEQbank collects when you use the site, why, who else handles it, how long we keep it, and what you can ask us to do.",
  "body": "This policy explains what we collect when you use cmeqbank.com, why, who else handles it, and what you can ask us to do. We do not sell your personal data.\n\n## 1. Who is responsible\n\nComplete Medical Exams (CME) Prep Inc, trading as CMEQbank, decides how your data is used. For any privacy question, email {{email}}.\n\nIf your school or hospital gave you access, section 8 also applies.\n\n## 2. What we collect\n\n| What | Details |\n| --- | --- |\n| Account | Your name, email address and password. The password is stored only in hashed form, so we cannot read it. |\n| Google sign-in | If you choose “Continue with Google”, Google gives us your name, email address and basic profile details. We do not get your Google password. |\n| Study activity | Tests, answers, time spent, scores, bookmarks, notes, weak topics and readiness scores |\n| Free tests | Your email address, score, weak topics and the link that brought you to the test |\n| AI tutor and OSCE answers | The questions and answers you type, and the replies and marks you get |\n| Purchases | Your plan, exam, access dates and the PayPal transaction reference. PayPal handles your card and bank details. We never see them. |\n| Messages | What you send us by email, contact form, WhatsApp or social media |\n| Exam results and reviews | Only what you choose to tell us, such as whether you passed |\n| Technical records | Records needed to run and protect the site, such as your internet address and the time of a request |\n\nPlease do not send us health information about yourself, or anything that could identify a patient. This includes text you type into the AI tutor and OSCE stations.\n\n## 3. Why we use it\n\n| Purpose | Our legal reason |\n| --- | --- |\n| Run your account, tests, results and paid plan | Our contract with you |\n| Send your free test result when you ask for it | Your request |\n| Run the AI tutor and mark OSCE answers | Our contract with you |\n| Send account emails, such as password resets and changes to our terms | Our contract with you and our legal duties |\n| Send study tips and offers | Your consent, which you can withdraw at any time |\n| Fix faults, improve questions and prevent misuse | Our legitimate interest in a safe and accurate service |\n| Publish a review or exam result with your name | Your consent |\n| Keep purchase and tax records | Our legal duties |\n\nWe may use combined figures that do not identify anyone, such as the average score on a question or the share of users who told us that they passed.\n\nScores and readiness figures are worked out automatically to guide your study. We do not use them to make decisions that have a legal or similarly serious effect on you.\n\n## 4. The AI tutor and AI marking\n\nWhen you use the AI tutor or submit an OSCE answer, the text you type is sent to OpenAI, which produces the reply. We send only what is needed for that.\n\n## 5. Marketing emails\n\nWe send study tips and offers only if you tick the box to ask for them. Every marketing email has a way to stop, or you can write to {{email}}. We stop within 10 business days at the latest. You will still get emails you need, such as payment confirmations.\n\n## 6. Cookies and tracking\n\nWe set only the cookies needed to log you in and keep you logged in. We use Vercel Web Analytics to count page visits, and it does not use cookies. We do not use advertising cookies or tracking pixels. If this changes, we will update this policy first and ask for your consent where the law requires it.\n\n## 7. Who else handles your data\n\n| Company | What it does for us |\n| --- | --- |\n| Supabase | Database, logins and image storage |\n| Vercel | Website hosting |\n| PayPal | Payments, under its own privacy policy |\n| OpenAI | AI tutor replies and OSCE feedback |\n| Resend | Account emails, test results and, if you agree, marketing emails |\n| Google | Sign-in, only if you choose it |\n| WhatsApp | Messages, only if you contact us there. In a WhatsApp group, other members can see your phone number. |\n\nWe may also share data with our professional advisers, with authorities when the law requires it, or with a buyer if the business is sold. A buyer would have to respect this policy.\n\nThese companies may store or process data in other countries, including the United States. Where the law requires it, we use recognised safeguards for these transfers, such as standard contractual clauses. You can ask us for details.\n\n## 8. If your school or hospital gave you access\n\nYour organisation decides who gets a place on its plan. Its administrators can see your name, email address, activity, scores and readiness score. They cannot see your password. For this data, we act on your organisation’s instructions, so ask your organisation first about access, correction or deletion. We will help it to respond.\n\n## 9. How long we keep it\n\n| Data | How long |\n| --- | --- |\n| Account and study history | While your account is open. Deleted within 30 days after you ask us to close it. |\n| Unused accounts | Deleted after 3 years without a login. We email you first. |\n| Free test details | 12 months, or until you unsubscribe if you agreed to marketing |\n| Support messages | 2 years after the matter is closed |\n| Purchase records | 7 years, for accounting and tax |\n\nIf you unsubscribe, we keep your email address on a short “do not contact” list so that we do not write to you again.\n\n## 10. Your rights\n\nWherever you live, you can ask us to:\n\n- give you a copy of your data, in a form you can move elsewhere\n- correct it or delete it\n- limit how we use it, or stop using it for marketing\n- explain an automatic score.\n\nYou can also withdraw consent at any time, and object to any use that relies on our legitimate interest. Email {{email}} from the address on your account. It is free, and we reply within one month. If a request is complex, we may need up to two more months and will tell you why. Deleting your account ends any paid access, and your study history cannot be restored.\n\nIf you are not happy with our answer, you can complain to the data protection authority where you live. In the UK, this is the Information Commissioner’s Office.\n\n## 11. Security\n\nThe site uses an encrypted connection. Passwords are hashed, and database rules let you read only your own records. No system is perfectly safe. If a breach is likely to put you at high risk, we will tell you without undue delay and explain what to do.\n\n## 12. Children\n\nCMEQbank is for students and qualified staff in medicine and nursing. You must be 18 or over to open your own account. A school may give access to a student under 18 only if it has the permission the law requires. If you think a child has given us data without that permission, tell us and we will delete it.\n\n## 13. Changes\n\nWe will post changes here with a new date. We will email you about important changes before they take effect."
}$copy$::jsonb, '2026-12-28T12:00:00Z')
on conflict (key, version) do nothing;
