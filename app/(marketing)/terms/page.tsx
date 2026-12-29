import {
  PolicyPage,
  policyMetadata,
  type PolicySection,
} from "@/components/marketing/policy-page";
import { TERMS_LAST_UPDATED } from "@/lib/site";

const TITLE = "Terms of Use";

export const metadata = policyMetadata({
  path: "/terms",
  title: TITLE,
  description:
    "The agreement between you and CMEQbank: accounts, plans and payment, acceptable use, the AI tutor, and how disputes are handled.",
});

const SECTIONS: readonly PolicySection[] = [
  {
    blocks: [
      {
        p: "These terms are the agreement between you and Complete Medical Exams (CME) Prep Inc (“CMEQbank”, “we”, “us”) for using cmeqbank.com. By creating an account, taking a free test or buying a plan, you agree to them. If you do not agree, please do not use the service."
      }
    ]
  },
  {
    heading: "1. Who we are",
    blocks: [
      {
        p: "CMEQbank is a trading name of Complete Medical Exams (CME) Prep Inc. You can reach us at info@cmeqbank.com or on WhatsApp at +1 (917)245 7223."
      }
    ]
  },
  {
    heading: "2. What we provide",
    blocks: [
      {
        p: "CMEQbank is an online study service for people preparing for medical and nursing examinations. Depending on your plan and exam, it includes practice questions with explanations, timed mock exams, OSCE stations, progress reports and an AI tutor."
      },
      {
        p: "We add, correct and retire questions over time. We will not take away a main feature of a plan you have already paid for unless we have to for legal, safety or security reasons. If we do, the refund policy applies."
      }
    ]
  },
  {
    heading: "3. Study help only",
    blocks: [
      {
        list: [
          "**No guarantee.** We do not promise that you will pass, reach a score, or see any question or topic in your exam. Predictions and readiness scores are study guidance. See the [exam disclaimer](/disclaimer).",
          "**Not medical advice.** Our content is for exam study. Do not use it to diagnose or treat anyone. Follow current local guidelines and your supervisors.",
          "**Check dates and rules.** Exam content, fees and dates change. The exam body’s own website is always the final word."
        ]
      }
    ]
  },
  {
    heading: "4. Your account",
    blocks: [
      {
        p: "You must be at least 18 to open an account, unless your school gives you access under an agreement with us. Give us correct details and keep your password private. One account is for one person. Tell us straight away if you think someone else has used your account."
      }
    ]
  },
  {
    heading: "5. Plans, prices and payment",
    blocks: [
      {
        list: [
          "Prices are shown in US dollars before you pay. Any tax we have to charge is shown at checkout.",
          "Each paid plan covers one examination, which you choose when you buy.",
          "You pay once, through PayPal. Access starts when payment is confirmed and lasts for the period shown for your plan.",
          "**Plans do not renew automatically.** When your access ends, we do not charge you again unless you buy another plan.",
          "Your bank or PayPal may add its own currency or card charges. We do not control these.",
          "If we change a price, the change does not affect a plan you have already bought."
        ]
      },
      {
        p: "Our [refund policy](/refunds) is part of these terms."
      }
    ]
  },
  {
    heading: "6. What you may not do",
    blocks: [
      {
        list: [
          "Share, sell or lend your account.",
          "Copy, record, download in bulk, republish or sell our questions, explanations or other content.",
          "Use automated tools to collect our content, or use it to train or build an AI system or a competing product.",
          "**Post, send or ask us for real exam questions or answers remembered from an exam.** This can break exam rules and the law. We will remove them.",
          "Enter names or details that could identify a real patient.",
          "Try to get around usage limits, break our security or disturb the service for others.",
          "Post anything unlawful, abusive or misleading, including false reviews."
        ]
      }
    ]
  },
  {
    heading: "7. The AI tutor and AI marking",
    blocks: [
      {
        p: "The tutor and the OSCE feedback are produced by artificial intelligence, not a person. They can be wrong or out of date, so check important points against the source shown or a trusted reference. OSCE marks are practice feedback, not an official result. Daily limits are shown on the plan page."
      }
    ]
  },
  {
    heading: "8. Our content and yours",
    blocks: [
      {
        p: "We, or those who license content to us, own the service and everything in it. While your access lasts, you may use it for your own personal study. You get no other rights in it."
      },
      {
        p: "You keep ownership of what you write, such as notes, OSCE answers and reviews. You allow us to store and process it to run the service. If you post a public review, you also allow us to show it on our site and in our marketing. You can ask us to remove it at any time."
      },
      {
        p: "If you believe something on our site copies your work, write to info@cmeqbank.com with a link to it and proof that it is yours."
      }
    ]
  },
  {
    heading: "9. Suspending or closing an account",
    blocks: [
      {
        p: "You can close your account at any time by emailing us. We may suspend or close an account that seriously or repeatedly breaks these terms. Where we can, we will warn you first, give the reason and let you reply. If we close a paid account without a serious breach on your side, we refund the unused part of your plan."
      }
    ]
  },
  {
    heading: "10. If something goes wrong",
    blocks: [
      {
        p: "We provide the service with reasonable care and skill, but we cannot promise that it will never have errors or interruptions. If it does not work as described, tell us so that we can fix it. If we cannot fix it within a reasonable time, the refund policy applies."
      },
      {
        p: "We are responsible for loss that you suffer because we broke these terms or did not use reasonable care, where that loss was foreseeable. We are not responsible for loss caused by events outside our reasonable control, or for exam results, exam fees, travel costs or lost earnings that follow from an exam result. Our total responsibility to you for a plan is limited to the greater of US$100 and what you paid for that plan."
      },
      {
        p: "**Nothing in these terms limits our responsibility for death or personal injury caused by our negligence, for fraud, or for anything else the law does not allow us to limit.** Your rights as a consumer are not affected."
      }
    ]
  },
  {
    heading: "11. Changes to these terms",
    blocks: [
      {
        p: "We may update these terms, for example when the law or the service changes. We will post the new version here with its date and email you about important changes at least 14 days ahead. If a change puts you at a real disadvantage during a paid plan, you may cancel and get a refund for the unused time."
      }
    ]
  },
  {
    heading: "12. Law and disputes",
    blocks: [
      {
        p: "Please contact us first, because most problems can be solved by email. We aim to reply to complaints within 14 days."
      },
      {
        p: "The law of Guyana applies to these terms, and the courts of Guyana can hear disputes. If you are a consumer living elsewhere, you also keep any protection that your own country’s law gives you and does not allow a contract to remove, including any right to use your local courts."
      }
    ]
  },
  {
    heading: "13. General",
    blocks: [
      {
        p: "If a court finds one part of these terms invalid, the rest still applies. If we delay in using a right, we do not lose it. We may transfer our business and this agreement to another company if your rights stay the same. You may not transfer your account. Schools and other organisations also need a signed agreement with us, and that agreement takes priority over these terms where the two differ."
      }
    ]
  }
];

export default function TermsPage() {
  return (
    <PolicyPage
      path="/terms"
      title={TITLE}
      lastUpdated={TERMS_LAST_UPDATED}
      sections={SECTIONS}
    />
  );
}
