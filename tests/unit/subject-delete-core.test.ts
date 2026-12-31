import { describe, expect, it } from "vitest";
import {
  purgeResult,
  subjectDeleteBlocker,
} from "@/lib/admin/subject-delete-core";

describe("subjectDeleteBlocker", () => {
  it("allows a subject with no questions at all", () => {
    expect(subjectDeleteBlocker(0, 0)).toBeNull();
  });

  it("never tells an admin to delete questions that are already deleted", () => {
    const message = subjectDeleteBlocker(0, 3);
    expect(message).toContain("3 deleted questions still belong to it");
    expect(message).toContain("Permanently delete them first");
    expect(message).not.toMatch(/move/i);
  });

  it("names live and deleted questions separately", () => {
    const message = subjectDeleteBlocker(1, 2);
    expect(message).toContain("1 question, plus 2 deleted questions");
  });

  it("blocks on live questions alone", () => {
    expect(subjectDeleteBlocker(2, 0)).toContain("still has 2 questions");
  });
});

describe("purgeResult", () => {
  it("reports a clean removal", () => {
    expect(purgeResult(1, 0)).toEqual({
      success: "1 question permanently deleted.",
    });
  });

  it("says when some were kept and what that means", () => {
    const { success } = purgeResult(4, 2);
    expect(success).toContain("4 questions permanently deleted.");
    expect(success).toContain("2 questions kept because students have used them");
  });

  it("is an error when nothing was removed", () => {
    expect(purgeResult(0, 1).error).toContain("students have used it");
    expect(purgeResult(0, 0).error).toBeDefined();
  });
});
