import type { ChartPanel } from "@/lib/nclex-core";
import type { NgnContent, SlotMap } from "@/lib/ngn-core";

/**
 * Made-up questions for the how-to guides. Their answers ship to the browser,
 * so NEVER copy one from the question bank. tests/unit/guide-samples.test.ts
 * checks each one is a valid item with a valid key.
 */

export type ChoiceSample = {
  kind: "choice";
  stem: string;
  multi: boolean;
  options: { id: string; label: string }[];
  correct: string[];
  explanation: string;
};

export type NgnSample = {
  kind: "ngn";
  stem: string;
  content: NgnContent;
  key: SlotMap;
  explanation: string;
};

export const CHOICE_SAMPLES = {
  single: {
    kind: "choice",
    multi: false,
    stem: "What is the best way to confirm a client's identity before giving a medicine?",
    options: [
      { id: "a", label: "Check the name on the door of the room" },
      { id: "b", label: "Ask for the client's full name and date of birth, and compare them with the wristband" },
      { id: "c", label: "Ask, “Are you Mr Smith?”" },
      { id: "d", label: "Ask the person in the next bed" },
    ],
    correct: ["b"],
    explanation:
      "Two identifiers, such as full name and date of birth, are compared with the wristband. A room number or a yes-or-no question can lead to a mistake.",
  },
  multi: {
    kind: "choice",
    multi: true,
    stem: "Which actions help to prevent falls in hospital? Select all that apply.",
    options: [
      { id: "a", label: "Keep the call bell within reach" },
      { id: "b", label: "Give the client non-slip footwear" },
      { id: "c", label: "Leave the bed in its highest position" },
      { id: "d", label: "Keep the floor clear and dry" },
    ],
    correct: ["a", "b", "d"],
    explanation:
      "A call bell within reach, non-slip footwear and a clear floor all lower the risk. The bed should be kept low, not high.",
  },
} satisfies Record<string, ChoiceSample>;

export const NGN_SAMPLES = {
  highlight: {
    kind: "ngn",
    stem: "Highlight the findings that suggest an infection.",
    content: {
      format: "highlight",
      blocks: [
        {
          segments: [
            { text: "Two days after abdominal surgery, the client's " },
            { text: "temperature is 102°F (38.9°C)", id: "h1" },
            { text: " and " },
            { text: "blood pressure is 118/76 mm Hg", id: "h2" },
            { text: ". The incision is " },
            { text: "red and draining yellow fluid", id: "h3" },
            { text: ". The client is " },
            { text: "walking in the hallway", id: "h4" },
            { text: "." },
          ],
        },
      ],
    },
    key: { text: ["h1", "h3"] },
    explanation:
      "Fever and a red, draining incision suggest infection. The blood pressure is normal, and walking is expected.",
  },
  matrix: {
    kind: "ngn",
    stem: "For each situation, choose the right way to clean your hands.",
    content: {
      format: "matrix",
      rows: [
        { id: "r1", label: "After caring for a client with C. difficile diarrhoea" },
        { id: "r2", label: "Hands look clean, before checking a pulse" },
        { id: "r3", label: "Hands are visibly dirty" },
      ],
      columns: [
        { id: "soap", label: "Soap and water" },
        { id: "rub", label: "Alcohol hand rub" },
      ],
    },
    key: { r1: ["soap"], r2: ["rub"], r3: ["soap"] },
    explanation:
      "Alcohol does not kill C. difficile spores and doesn't remove visible dirt, so both need soap and water. Hand rub is suitable when hands look clean.",
  },
  dropdown: {
    kind: "ngn",
    stem: "Complete the sentence by choosing from the lists.",
    content: {
      format: "dropdown",
      template: "The client is at higher risk of [1] because of [2].",
      slots: [
        {
          id: "s1",
          choices: [
            { id: "a1", label: "a fall" },
            { id: "a2", label: "sunburn" },
            { id: "a3", label: "hearing loss" },
          ],
        },
        {
          id: "s2",
          choices: [
            { id: "b1", label: "a good appetite" },
            { id: "b2", label: "dizziness on standing" },
            { id: "b3", label: "a normal temperature" },
          ],
        },
      ],
    },
    key: { s1: ["a1"], s2: ["b2"] },
    explanation: "Dizziness on standing makes a fall more likely.",
  },
  dragdrop: {
    kind: "ngn",
    stem: "Drag the word choices to fill in each blank.",
    content: {
      format: "dragdrop",
      template: "Blood pressure that is too high is called [1]. A heart rate that is too slow is called [2].",
      banks: [
        {
          id: "bank",
          label: "Word choices",
          choices: [
            { id: "w1", label: "hypotension" },
            { id: "w2", label: "bradycardia" },
            { id: "w3", label: "hypertension" },
            { id: "w4", label: "tachycardia" },
          ],
        },
      ],
      slots: [
        { id: "d1", bankId: "bank" },
        { id: "d2", bankId: "bank" },
      ],
    },
    key: { d1: ["w3"], d2: ["w2"] },
    explanation:
      "Hyper- means high and hypo- means low. Brady- means slow and tachy- means fast.",
  },
  grouped: {
    kind: "ngn",
    stem: "For each body system, select the findings that are normal in a healthy adult at rest.",
    content: {
      format: "grouped",
      groups: [
        {
          id: "g1",
          label: "Breathing",
          choices: [
            { id: "x1", label: "Respiratory rate 16/min" },
            { id: "x2", label: "Wheezing" },
            { id: "x3", label: "Oxygen saturation 98%" },
          ],
        },
        {
          id: "g2",
          label: "Circulation",
          choices: [
            { id: "y1", label: "Heart rate 76/min" },
            { id: "y2", label: "Capillary refill 6 seconds" },
            { id: "y3", label: "Blood pressure 116/74 mm Hg" },
          ],
        },
      ],
    },
    key: { g1: ["x1", "x3"], g2: ["y1", "y3"] },
    explanation: "Wheezing and a capillary refill of 6 seconds are not normal findings.",
  },
  bowtie: {
    kind: "ngn",
    stem: "A client with known asthma is wheezing and short of breath, with an oxygen saturation of 90%. Complete the diagram.",
    content: {
      format: "bowtie",
      actions: [
        { id: "a1", label: "Help the client to sit upright" },
        { id: "a2", label: "Lay the client flat" },
        { id: "a3", label: "Give the prescribed quick-relief inhaler" },
        { id: "a4", label: "Apply heat to the abdomen" },
      ],
      conditions: [
        { id: "c1", label: "Migraine" },
        { id: "c2", label: "Asthma attack" },
        { id: "c3", label: "Urinary tract infection" },
      ],
      parameters: [
        { id: "p1", label: "Oxygen saturation" },
        { id: "p2", label: "Urine colour" },
        { id: "p3", label: "Breath sounds" },
        { id: "p4", label: "Abdominal girth" },
      ],
    },
    key: { actions: ["a1", "a3"], condition: ["c2"], parameters: ["p1", "p3"] },
    explanation:
      "The findings point to an asthma attack. Sitting upright and the inhaler help breathing, and oxygen saturation and breath sounds show whether it is working.",
  },
  numeric: {
    kind: "ngn",
    stem: "The prescription is for 375 mg by mouth. The bottle is labelled 250 mg per 5 mL. How many mL should the nurse give?",
    content: { format: "numeric", unit: "mL", roundTo: "tenth" },
    key: { value: ["7.5"] },
    explanation: "375 ÷ 250 × 5 = 7.5 mL.",
  },
} satisfies Record<string, NgnSample>;

/** A short case: three questions, where a real one has six. */
export const CASE_SAMPLE: { panels: ChartPanel[]; questions: NgnSample[] } = {
  panels: [
    {
      id: "p1",
      visibleFrom: 1,
      title: "Nurses' Notes, 0830",
      bodyMd:
        "A 58-year-old client with type 2 diabetes took their usual insulin at 0730 and has not eaten since. The client is awake, able to swallow, shaky and sweating.\n\n**Vital signs:** BP 124/78 mm Hg, HR 104/min, SpO2 98%\n\n**Blood glucose:** 52 mg/dL (2.9 mmol/L)",
    },
    {
      id: "p2",
      visibleFrom: 3,
      title: "Nurses' Notes, 0850",
      bodyMd:
        "15 minutes after drinking 4 oz (120 mL) of juice: blood glucose 94 mg/dL (5.2 mmol/L). The client is no longer shaky. The client has still not eaten a meal.",
    },
  ],
  questions: [
    {
      kind: "ngn",
      stem: "Highlight the findings that need follow-up now.",
      content: {
        format: "highlight",
        blocks: [
          {
            segments: [
              { text: "The client " },
              { text: "has not eaten since taking insulin", id: "f1" },
              { text: " and is " },
              { text: "shaky and sweating", id: "f2" },
              { text: ". " },
              { text: "BP 124/78 mm Hg", id: "f3" },
              { text: ", " },
              { text: "SpO2 98%", id: "f4" },
              { text: ", " },
              { text: "blood glucose 52 mg/dL", id: "f5" },
              { text: "." },
            ],
          },
        ],
      },
      key: { text: ["f1", "f2", "f5"] },
      explanation:
        "Insulin without food, shakiness and sweating, and a glucose below 70 mg/dL all need action. The blood pressure and oxygen saturation are normal.",
    },
    {
      kind: "ngn",
      stem: "Complete the sentence by choosing from the lists.",
      content: {
        format: "dropdown",
        template: "The client most likely has [1], so the nurse should first [2].",
        slots: [
          {
            id: "s1",
            choices: [
              { id: "a1", label: "high blood glucose" },
              { id: "a2", label: "low blood glucose" },
              { id: "a3", label: "fluid overload" },
            ],
          },
          {
            id: "s2",
            choices: [
              { id: "b1", label: "give 15 g of fast-acting carbohydrate" },
              { id: "b2", label: "give another dose of insulin" },
              { id: "b3", label: "stop all food and drink" },
            ],
          },
        ],
      },
      key: { s1: ["a2"], s2: ["b1"] },
      explanation:
        "The glucose is low, and the client is awake and can swallow, so fast-acting carbohydrate by mouth comes first.",
    },
    {
      kind: "ngn",
      stem: "The chart has been updated. For each finding, choose whether it shows improvement or still needs follow-up.",
      content: {
        format: "matrix",
        rows: [
          { id: "r1", label: "Blood glucose 94 mg/dL" },
          { id: "r2", label: "No longer shaky" },
          { id: "r3", label: "Has not eaten a meal" },
        ],
        columns: [
          { id: "better", label: "Improved" },
          { id: "follow", label: "Needs follow-up" },
        ],
      },
      key: { r1: ["better"], r2: ["better"], r3: ["follow"] },
      explanation:
        "Glucose and symptoms have improved. The client still needs to eat, or the glucose may drop again.",
    },
  ],
};
