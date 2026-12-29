import {
  PolicyPage,
  policyMetadata,
  type PolicySection,
} from "@/components/marketing/policy-page";

const TITLE = "Exam Disclaimer";
const LAST_UPDATED = "28 December 2026";

export const metadata = policyMetadata({
  path: "/disclaimer",
  title: TITLE,
  description:
    "CMEQbank is an independent study service, not affiliated with any examination body. What our predictions and scores do and do not mean.",
});

const SECTIONS: readonly PolicySection[] = [
  {
    blocks: [
      {
        p: "CMEQbank is an independent study service. We are not affiliated with, endorsed by or approved by any examination body, and our questions are not official exam questions."
      }
    ]
  },
  {
    heading: "Exam names",
    blocks: [
      {
        p: "We use exam names only to say which exam our study material is for. They belong to their owners."
      },
      {
        table: {
          head: [
            "Exam",
            "Run by"
          ],
          rows: [
            [
              "USMLE®",
              "A joint program of the Federation of State Medical Boards and the National Board of Medical Examiners"
            ],
            [
              "NCLEX-RN®",
              "National Council of State Boards of Nursing"
            ],
            [
              "PLAB",
              "General Medical Council (UK)"
            ],
            [
              "CAMC",
              "Caribbean Association of Medical Councils"
            ],
            [
              "MBBS exit exams",
              "The university or authority that sets each exam"
            ]
          ]
        }
      },
      {
        p: "None of these organisations sponsors, reviews or endorses CMEQbank."
      }
    ]
  },
  {
    heading: "Predictions are not promises",
    blocks: [
      {
        p: "When we say a topic is “predicted” or “likely”, we mean that we think it is worth studying, based on published exam outlines and similar public information. **Predictions are study guidance, not a guarantee.** We do not know what will be in any exam. Your exam may include topics we did not predict and leave out topics we did."
      },
      {
        p: "Study the whole syllabus. Do not rely only on our predictions."
      }
    ]
  },
  {
    heading: "Scores are not results",
    blocks: [
      {
        p: "Practice scores, readiness scores and AI marks for OSCE stations show how you did on our material. They are not official marks and do not tell you whether you will pass. Reviews describe one person’s experience, and yours may be different."
      }
    ]
  },
  {
    heading: "AI and medical content",
    blocks: [
      {
        p: "Some material may be prepared with the help of AI, and the AI tutor’s answers are written by a machine. Mistakes can happen and guidelines change. If you find an error, tell us at info@cmeqbank.com and we will check it."
      },
      {
        p: "Our content is for exam study. It is not medical advice and must not be used to treat patients."
      }
    ]
  }
];

export default function DisclaimerPage() {
  return (
    <PolicyPage
      path="/disclaimer"
      title={TITLE}
      lastUpdated={LAST_UPDATED}
      sections={SECTIONS}
    />
  );
}
