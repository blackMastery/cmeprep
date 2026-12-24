import { describe, expect, it } from "vitest";
import { caseBlocker, publishBlocker, type PublishCandidate } from "@/lib/admin/publish-gate";

function candidate(overrides: Partial<PublishCandidate> = {}): PublishCandidate {
  return {
    type: "mcq_single",
    image_path: null,
    optionCount: 4,
    correctCount: 1,
    hasModelAnswer: false,
    ngn: null,
    ...overrides,
  };
}

describe("publishBlocker", () => {
  it("clears a well-formed single-answer question", () => {
    expect(publishBlocker(candidate())).toBeNull();
  });

  it("clears a multi-answer question with two correct options", () => {
    expect(
      publishBlocker(candidate({ type: "mcq_multi", correctCount: 2 }))
    ).toBeNull();
  });

  it("clears an image question that has an image", () => {
    expect(
      publishBlocker(candidate({ type: "image_based", image_path: "q/a.png" }))
    ).toBeNull();
  });

  it("blocks a question with fewer than two options", () => {
    expect(publishBlocker(candidate({ optionCount: 1 }))).toBe(
      "Add at least two options before publishing."
    );
  });

  it("blocks a question with no options at all", () => {
    expect(publishBlocker(candidate({ optionCount: 0, correctCount: 0 }))).toBe(
      "Add at least two options before publishing."
    );
  });

  it("blocks a multi-answer question with only one correct option", () => {
    expect(
      publishBlocker(candidate({ type: "mcq_multi", correctCount: 1 }))
    ).toBe("Multi-answer questions need at least two correct options.");
  });

  it("blocks a single-answer question with no correct option", () => {
    expect(publishBlocker(candidate({ correctCount: 0 }))).toBe(
      "Mark exactly one option correct before publishing."
    );
  });

  it("blocks a single-answer question with two correct options", () => {
    expect(publishBlocker(candidate({ correctCount: 2 }))).toBe(
      "Mark exactly one option correct before publishing."
    );
  });

  it("treats image_based as single-answer, not multi", () => {
    expect(
      publishBlocker(
        candidate({ type: "image_based", image_path: "q/a.png", correctCount: 2 })
      )
    ).toBe("Mark exactly one option correct before publishing.");
  });

  it("blocks an image question with no image", () => {
    expect(
      publishBlocker(candidate({ type: "image_based", image_path: null }))
    ).toBe("Image questions need an image before publishing.");
  });

  // Option problems are reported first: fixing the answer key is the harder
  // job, and an image upload is meaningless while the key is still broken.
  it("reports the option problem before the missing image", () => {
    expect(
      publishBlocker(
        candidate({ type: "image_based", image_path: null, optionCount: 1 })
      )
    ).toBe("Add at least two options before publishing.");
  });

  describe("osce", () => {
    it("clears an OSCE question with a model answer and no options", () => {
      expect(
        publishBlocker(
          candidate({
            type: "osce",
            optionCount: 0,
            correctCount: 0,
            hasModelAnswer: true,
          })
        )
      ).toBeNull();
    });

    it("blocks an OSCE question without a model answer", () => {
      expect(
        publishBlocker(
          candidate({
            type: "osce",
            optionCount: 0,
            correctCount: 0,
            hasModelAnswer: false,
          })
        )
      ).toBe("OSCE questions need a model answer before publishing.");
    });

    // Leftover options from a converted MCQ must not block publishing —
    // the OSCE key is the model answer, nothing else.
    it("ignores option counts entirely for OSCE", () => {
      expect(
        publishBlocker(
          candidate({
            type: "osce",
            optionCount: 4,
            correctCount: 2,
            hasModelAnswer: true,
          })
        )
      ).toBeNull();
    });
  });

  describe("ngn", () => {
    const version = {
      format: "matrix",
      scoring_rule: "zero_one" as const,
      cause_slot: null,
      content: {
        format: "matrix",
        rows: [{ id: "r1", label: "Fever" }],
        columns: [
          { id: "c1", label: "Expected" },
          { id: "c2", label: "Unexpected" },
        ],
      },
      answer_key: { r1: ["c2"] },
    };
    const ngn = (over: Partial<PublishCandidate> = {}) =>
      candidate({ type: "ngn", optionCount: 0, correctCount: 0, ngn: version, ...over });

    it("clears an item with a valid version, without any options", () => {
      expect(publishBlocker(ngn())).toBeNull();
    });

    it("blocks a question that has no version", () => {
      expect(publishBlocker(ngn({ ngn: null }))).toMatch(/no content/);
    });

    it("blocks an incomplete, missing or impossible key", () => {
      for (const answer_key of [{}, null, { r1: ["c1", "c2"] }, { r1: ["zz"] }]) {
        expect(publishBlocker(ngn({ ngn: { ...version, answer_key } }))).toMatch(
          /^Fix the NGN item/
        );
      }
    });

    it("blocks a format column that disagrees with the content", () => {
      expect(publishBlocker(ngn({ ngn: { ...version, format: "bowtie" } }))).toMatch(
        /format/
      );
    });
  });
});

describe("caseBlocker", () => {
  const items = [1, 2, 3, 4, 5, 6].map((position) => ({
    position,
    blocker: null as string | null,
  }));

  it("clears six sound questions with a chart from question 1", () => {
    expect(caseBlocker({ items, panels: [3, 1] })).toBeNull();
    expect(caseBlocker({ items: [...items].reverse(), panels: [1] })).toBeNull();
  });

  it("blocks a case without exactly six questions in places 1 to 6", () => {
    expect(caseBlocker({ items: items.slice(0, 5), panels: [1] })).toMatch(/has 5/);
    expect(caseBlocker({ items: [], panels: [1] })).toMatch(/has 0/);
  });

  it("names the first question that can't go live", () => {
    const broken = items.map((i) =>
      i.position >= 4 ? { ...i, blocker: "Add options." } : i
    );
    expect(caseBlocker({ items: broken.reverse(), panels: [1] })).toBe(
      "Question 4: Add options."
    );
  });

  it("blocks a case whose first question would have no chart", () => {
    expect(caseBlocker({ items, panels: [2] })).toMatch(/question 1/);
    expect(caseBlocker({ items, panels: [] })).toMatch(/question 1/);
  });
});
