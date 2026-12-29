import { describe, expect, it } from "vitest";
import {
  checkGuide,
  EMPTY_GUIDE,
  guideDate,
  guideIsStale,
  guideLabel,
  hasUnpublishedChanges,
  type GuideStatus,
} from "@/lib/exam-guides-core";

const NOW = new Date("2026-12-29T12:00:00Z");
const FULL = {
  subtitle: "UK Medical Boards Exam",
  about: "Apply [here](https://www.gmc-uk.org).",
  questionsHelp: "Practise in sets of 60.",
  checkedOn: "2026-12-24",
};
const errorsFor = (raw: unknown, intent: "draft" | "publish" = "publish") =>
  Object.keys(checkGuide(raw, intent, NOW).errors);

describe("checkGuide", () => {
  it("accepts a complete guide, and one without a subtitle", () => {
    expect(checkGuide(FULL, "publish", NOW)).toEqual({ value: FULL, errors: {} });
    expect(errorsFor({ ...FULL, subtitle: "" })).toEqual([]);
  });

  it("lets a draft be empty but names each part publishing needs", () => {
    expect(errorsFor(EMPTY_GUIDE, "draft")).toEqual([]);
    expect(errorsFor(EMPTY_GUIDE)).toEqual(["about", "questionsHelp", "checkedOn"]);
    expect(errorsFor({ ...FULL, about: " \n " })).toEqual(["about"]);
  });

  it.each(["2026-02-30", "24/12/2026", "2026-1-1", "soon"])(
    "refuses %s as a date, even in a draft",
    (checkedOn) => {
      expect(errorsFor({ ...FULL, checkedOn }, "draft")).toEqual(["checkedOn"]);
    }
  );

  it("allows today anywhere in the world, but not a later day", () => {
    expect(errorsFor({ ...FULL, checkedOn: "2026-12-29" })).toEqual([]);
    expect(errorsFor({ ...FULL, checkedOn: "2026-12-30" })).toEqual([]);
    expect(errorsFor({ ...FULL, checkedOn: "2026-12-31" })).toEqual(["checkedOn"]);
  });

  it("limits the length in drafts too", () => {
    const long = { ...FULL, subtitle: "x".repeat(141), about: "x".repeat(20_001) };
    expect(errorsFor(long, "draft")).toEqual(["subtitle", "about"]);
  });

  it("reads anything that isn't text as empty", () => {
    for (const raw of [null, undefined, 3, [], { about: 1, checkedOn: {} }]) {
      expect(checkGuide(raw, "draft", NOW).value).toEqual(EMPTY_GUIDE);
    }
  });
});

describe("staleness", () => {
  it("starts after 90 full days", () => {
    expect(guideIsStale("2026-01-01", new Date("2026-04-01T23:59:59Z"))).toBe(false);
    expect(guideIsStale("2026-01-01", new Date("2026-04-02T00:00:00Z"))).toBe(true);
  });
});

describe("status", () => {
  const live = { version: 2, checkedOn: "2026-12-24" };
  const status = (s: Partial<GuideStatus>): GuideStatus => ({
    latestVersion: 2,
    latestState: "published",
    live,
    ...s,
  });

  it("labels each state", () => {
    expect(guideLabel(undefined, NOW)).toBe("No guide");
    expect(guideLabel(status({}), NOW)).toBe("Published");
    expect(guideLabel(status({ latestState: "draft", live: null }), NOW)).toBe("Draft");
    expect(guideLabel(status({ latestState: "withdrawn", live: null }), NOW)).toBe("Unpublished");
    expect(guideLabel(status({ live: { ...live, checkedOn: "2026-09-01" } }), NOW)).toBe("Check facts");
  });

  it("stays published while a newer draft waits", () => {
    const drafted = status({ latestVersion: 3, latestState: "draft" });
    expect(guideLabel(drafted, NOW)).toBe("Published");
    expect(hasUnpublishedChanges(drafted)).toBe(true);
    expect(hasUnpublishedChanges(status({}))).toBe(false);
  });
});

it("shows the date as written, whatever the timezone", () => {
  expect(guideDate("2026-12-24")).toBe("24 December 2026");
});
