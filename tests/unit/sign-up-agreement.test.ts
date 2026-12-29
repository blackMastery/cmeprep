import { describe, expect, it } from "vitest";
import { signUpAgreementSchema } from "@/lib/validation";

describe("signUpAgreementSchema", () => {
  it("accepts a ticked box", () => {
    expect(signUpAgreementSchema.safeParse("on").success).toBe(true);
  });

  it("refuses an unticked or tampered box with a readable message", () => {
    for (const value of [null, undefined, "", "off", "true"]) {
      const result = signUpAgreementSchema.safeParse(value);
      expect(result.success).toBe(false);
      expect(result.error?.issues[0].message).toMatch(/18 or over/);
    }
  });
});
