import {
  PolicyPage,
  policyMetadata,
  type PolicySection,
} from "@/components/marketing/policy-page";

const TITLE = "Privacy Policy";
const LAST_UPDATED = "28 December 2026";

export const metadata = policyMetadata({
  path: "/privacy",
  title: TITLE,
  description:
    "What CMEQbank collects when you use the site, why, who else handles it, how long we keep it, and what you can ask us to do.",
});

/**
 * Keep this in step with the code: what is stored, which companies handle it
 * and which cookies and analytics run are all checkable against
 * supabase/migrations, lib/ and app/layout.tsx.
 *
 * Left out until the details are settled, because a [PLACEHOLDER] must never
 * reach a visitor: registered address, database region, how long AI tutor and
 * OSCE text and backups are kept, and whether the AI provider trains on it.
 */
const SECTIONS: readonly PolicySection[] = [
  {
    blocks: [
      {
        p: "This policy explains what we collect when you use cmeqbank.com, why, who else handles it, and what you can ask us to do. We do not sell your personal data."
      }
    ]
  },
  {
    heading: "1. Who is responsible",
    blocks: [
      {
        p: "Complete Medical Exams (CME) Prep Inc, trading as CMEQbank, decides how your data is used. For any privacy question, email info@cmeqbank.com."
      },
      {
        p: "If your school or hospital gave you access, section 8 also applies."
      }
    ]
  },
  {
    heading: "2. What we collect",
    blocks: [
      {
        table: {
          head: [
            "What",
            "Details"
          ],
          rows: [
            [
              "Account",
              "Your name, email address and password. The password is stored only in hashed form, so we cannot read it."
            ],
            [
              "Google sign-in",
              "If you choose “Continue with Google”, Google gives us your name, email address and basic profile details. We do not get your Google password."
            ],
            [
              "Study activity",
              "Tests, answers, time spent, scores, bookmarks, notes, weak topics and readiness scores"
            ],
            [
              "Free tests",
              "Your email address, score, weak topics and the link that brought you to the test"
            ],
            [
              "AI tutor and OSCE answers",
              "The questions and answers you type, and the replies and marks you get"
            ],
            [
              "Purchases",
              "Your plan, exam, access dates and the PayPal transaction reference. PayPal handles your card and bank details. We never see them."
            ],
            [
              "Messages",
              "What you send us by email, contact form, WhatsApp or social media"
            ],
            [
              "Exam results and reviews",
              "Only what you choose to tell us, such as whether you passed"
            ],
            [
              "Technical records",
              "Records needed to run and protect the site, such as your internet address and the time of a request"
            ]
          ]
        }
      },
      {
        p: "Please do not send us health information about yourself, or anything that could identify a patient. This includes text you type into the AI tutor and OSCE stations."
      }
    ]
  },
  {
    heading: "3. Why we use it",
    blocks: [
      {
        table: {
          head: [
            "Purpose",
            "Our legal reason"
          ],
          rows: [
            [
              "Run your account, tests, results and paid plan",
              "Our contract with you"
            ],
            [
              "Send your free test result when you ask for it",
              "Your request"
            ],
            [
              "Run the AI tutor and mark OSCE answers",
              "Our contract with you"
            ],
            [
              "Send account emails, such as password resets and changes to our terms",
              "Our contract with you and our legal duties"
            ],
            [
              "Send study tips and offers",
              "Your consent, which you can withdraw at any time"
            ],
            [
              "Fix faults, improve questions and prevent misuse",
              "Our legitimate interest in a safe and accurate service"
            ],
            [
              "Publish a review or exam result with your name",
              "Your consent"
            ],
            [
              "Keep purchase and tax records",
              "Our legal duties"
            ]
          ]
        }
      },
      {
        p: "We may use combined figures that do not identify anyone, such as the average score on a question or the share of users who told us that they passed."
      },
      {
        p: "Scores and readiness figures are worked out automatically to guide your study. We do not use them to make decisions that have a legal or similarly serious effect on you."
      }
    ]
  },
  {
    heading: "4. The AI tutor and AI marking",
    blocks: [
      {
        p: "When you use the AI tutor or submit an OSCE answer, the text you type is sent to OpenAI, which produces the reply. We send only what is needed for that."
      }
    ]
  },
  {
    heading: "5. Marketing emails",
    blocks: [
      {
        p: "We send study tips and offers only if you tick the box to ask for them. Every marketing email has a way to stop, or you can write to info@cmeqbank.com. We stop within 10 business days at the latest. You will still get emails you need, such as payment confirmations."
      }
    ]
  },
  {
    heading: "6. Cookies and tracking",
    blocks: [
      {
        p: "We set only the cookies needed to log you in and keep you logged in. We use Vercel Web Analytics to count page visits, and it does not use cookies. We do not use advertising cookies or tracking pixels. If this changes, we will update this policy first and ask for your consent where the law requires it."
      }
    ]
  },
  {
    heading: "7. Who else handles your data",
    blocks: [
      {
        table: {
          head: [
            "Company",
            "What it does for us"
          ],
          rows: [
            [
              "Supabase",
              "Database, logins and image storage"
            ],
            [
              "Vercel",
              "Website hosting"
            ],
            [
              "PayPal",
              "Payments, under its own privacy policy"
            ],
            [
              "OpenAI",
              "AI tutor replies and OSCE feedback"
            ],
            [
              "Resend",
              "Account emails, test results and, if you agree, marketing emails"
            ],
            [
              "Google",
              "Sign-in, only if you choose it"
            ],
            [
              "WhatsApp",
              "Messages, only if you contact us there. In a WhatsApp group, other members can see your phone number."
            ]
          ]
        }
      },
      {
        p: "We may also share data with our professional advisers, with authorities when the law requires it, or with a buyer if the business is sold. A buyer would have to respect this policy."
      },
      {
        p: "These companies may store or process data in other countries, including the United States. Where the law requires it, we use recognised safeguards for these transfers, such as standard contractual clauses. You can ask us for details."
      }
    ]
  },
  {
    heading: "8. If your school or hospital gave you access",
    blocks: [
      {
        p: "Your organisation decides who gets a place on its plan. Its administrators can see your name, email address, activity, scores and readiness score. They cannot see your password. For this data, we act on your organisation’s instructions, so ask your organisation first about access, correction or deletion. We will help it to respond."
      }
    ]
  },
  {
    heading: "9. How long we keep it",
    blocks: [
      {
        table: {
          head: [
            "Data",
            "How long"
          ],
          rows: [
            [
              "Account and study history",
              "While your account is open. Deleted within 30 days after you ask us to close it."
            ],
            [
              "Unused accounts",
              "Deleted after 3 years without a login. We email you first."
            ],
            [
              "Free test details",
              "12 months, or until you unsubscribe if you agreed to marketing"
            ],
            [
              "Support messages",
              "2 years after the matter is closed"
            ],
            [
              "Purchase records",
              "7 years, for accounting and tax"
            ]
          ]
        }
      },
      {
        p: "If you unsubscribe, we keep your email address on a short “do not contact” list so that we do not write to you again."
      }
    ]
  },
  {
    heading: "10. Your rights",
    blocks: [
      {
        p: "Wherever you live, you can ask us to:"
      },
      {
        list: [
          "give you a copy of your data, in a form you can move elsewhere",
          "correct it or delete it",
          "limit how we use it, or stop using it for marketing",
          "explain an automatic score."
        ]
      },
      {
        p: "You can also withdraw consent at any time, and object to any use that relies on our legitimate interest. Email info@cmeqbank.com from the address on your account. It is free, and we reply within one month. If a request is complex, we may need up to two more months and will tell you why. Deleting your account ends any paid access, and your study history cannot be restored."
      },
      {
        p: "If you are not happy with our answer, you can complain to the data protection authority where you live. In the UK, this is the Information Commissioner’s Office."
      }
    ]
  },
  {
    heading: "11. Security",
    blocks: [
      {
        p: "The site uses an encrypted connection. Passwords are hashed, and database rules let you read only your own records. No system is perfectly safe. If a breach is likely to put you at high risk, we will tell you without undue delay and explain what to do."
      }
    ]
  },
  {
    heading: "12. Children",
    blocks: [
      {
        p: "CMEQbank is for students and qualified staff in medicine and nursing. You must be 18 or over to open your own account. A school may give access to a student under 18 only if it has the permission the law requires. If you think a child has given us data without that permission, tell us and we will delete it."
      }
    ]
  },
  {
    heading: "13. Changes",
    blocks: [
      {
        p: "We will post changes here with a new date. We will email you about important changes before they take effect."
      }
    ]
  }
];

export default function PrivacyPage() {
  return (
    <PolicyPage
      path="/privacy"
      title={TITLE}
      lastUpdated={LAST_UPDATED}
      sections={SECTIONS}
    />
  );
}
