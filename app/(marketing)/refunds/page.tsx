import {
  PolicyPage,
  policyMetadata,
  type PolicySection,
} from "@/components/marketing/policy-page";

const TITLE = "Refund Policy";
const LAST_UPDATED = "28 December 2026";

export const metadata = policyMetadata({
  path: "/refunds",
  title: TITLE,
  description:
    "When you can get your money back for a CMEQbank plan, how to ask, and how long a refund takes.",
});

const SECTIONS: readonly PolicySection[] = [
  {
    blocks: [
      {
        p: "You can get a full refund within 7 days of paying if you have answered no more than 100 questions on that plan. Consumers in the UK and the European Economic Area have 14 days, with no question limit. Email info@cmeqbank.com. You do not have to give a reason."
      }
    ]
  },
  {
    heading: "When we refund you",
    blocks: [
      {
        table: {
          head: [
            "Situation",
            "What you get back"
          ],
          rows: [
            [
              "You ask within 7 days of paying and have answered 100 questions or fewer",
              "Full refund"
            ],
            [
              "You are a consumer in the UK or the European Economic Area and you cancel within 14 days of buying",
              "Full refund, however many questions you have answered"
            ],
            [
              "You were charged twice or by mistake",
              "Full refund of the extra payment"
            ],
            [
              "You paid but we could not give you access",
              "Full refund"
            ],
            [
              "The service has a serious fault or is not as described, and we cannot fix it within a reasonable time",
              "Refund for the unused time, or more where the law gives you more"
            ],
            [
              "We stop offering your plan or your exam while your access is running",
              "Refund for the unused time"
            ]
          ]
        }
      },
      {
        p: "“Unused time” means the days left on your plan divided by the total days, multiplied by what you paid."
      }
    ]
  },
  {
    heading: "When we normally do not",
    blocks: [
      {
        p: "Outside the situations above, we do not normally refund a plan because:"
      },
      {
        list: [
          "you did not pass, or did not get the score you wanted",
          "your exam date changed, or you decided not to sit the exam",
          "you did not use the plan",
          "we closed your account because you seriously broke the [terms of use](/terms)."
        ]
      },
      {
        p: "If you have had an illness, bereavement or similar difficulty, write to us anyway. We will look at it individually."
      }
    ]
  },
  {
    heading: "How to ask",
    blocks: [
      {
        p: "Email info@cmeqbank.com from the address on your account. Tell us the plan, the date you paid and, if you have it, the PayPal transaction number. You can use these words:"
      },
      {
        quote: "I want to cancel my CMEQbank plan for [exam], bought on [date], and have my payment refunded. My name is [name] and my account email is [email]."
      },
      {
        p: "We will confirm that we have your request. We pay approved refunds within 14 days of your request, to the PayPal account or card you paid with. We do not charge a fee for a refund. Your access to the plan ends when the refund is made."
      }
    ]
  },
  {
    heading: "Trials, free tests and renewals",
    blocks: [
      {
        p: "The free trial and free tests cost nothing, so there is nothing to refund. Paid plans end by themselves and do not renew, so you do not need to cancel to avoid another charge."
      }
    ]
  },
  {
    heading: "School and hospital plans",
    blocks: [
      {
        p: "Refunds for an organisation’s plan are set out in its signed agreement with us."
      }
    ]
  },
  {
    heading: "Your legal rights",
    blocks: [
      {
        p: "This policy adds to your rights under consumer law. It does not replace them. You can also use PayPal’s own dispute process, but please write to us first, as it is usually quicker."
      }
    ]
  }
];

export default function RefundsPage() {
  return (
    <PolicyPage
      path="/refunds"
      title={TITLE}
      lastUpdated={LAST_UPDATED}
      sections={SECTIONS}
    />
  );
}
