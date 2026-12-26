import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  checkCaptureAmount,
  currencyMatches,
  isEffectivelyFullRefund,
  nextPaymentStatus,
  nextRefundedCents,
  parseCaptureAmount,
  readRefundAmounts,
  resolveRefundTargets,
  valueToCents,
} from "@/lib/payments-core";
import { centsToValue } from "@/lib/subscriptions-core";
import { anyJson, anyText, damaged, FUZZ_TIMEOUT, runs } from "./support";

const cents = fc.integer({ min: 0, max: 100_000_000 });

describe("fuzz: payment amounts", { timeout: FUZZ_TIMEOUT }, () => {
  it("turns cents into a PayPal amount and back", () => {
    fc.assert(
      fc.property(cents, (n) => {
        expect(valueToCents(centsToValue(n))).toBe(n);
      }),
      runs(5)
    );
  });

  it("reads an amount exactly or not at all", () => {
    const amount = fc.oneof(anyText, fc.stringMatching(/^-?[0-9]{0,13}[.,]?[0-9]{0,4}$/), fc.double().map(String));
    fc.assert(
      fc.property(amount, (raw) => {
        const n = valueToCents(raw);
        if (n === null) return;
        expect(Number.isSafeInteger(n) && n >= 0).toBe(true);
        const [whole, fraction = ""] = raw.trim().split(".");
        expect(String(n).padStart(3, "0")).toBe(
          `${BigInt(whole)}${fraction.slice(0, 2).padEnd(2, "0")}`.padStart(3, "0").replace(/^0+(?=\d{3})/, "")
        );
      }),
      runs(5)
    );
  });

  it("survives any webhook payload", () => {
    const refund = {
      id: "R1",
      amount: { currency_code: "USD", value: "10.00" },
      seller_payable_breakdown: { total_refunded_amount: { currency_code: "USD", value: "10.00" } },
      links: [{ rel: "up", href: "https://api.test/v2/payments/captures/C1" }],
      supplementary_data: { related_ids: { order_id: "O1" } },
    };
    fc.assert(
      fc.property(fc.oneof(anyJson, damaged(fc.constant(refund))), (raw) => {
        const amounts = readRefundAmounts(raw as never);
        currencyMatches("USD", amounts);
        checkCaptureAmount({
          ...parseCaptureAmount((raw as typeof refund | null)?.amount),
          planPriceCents: 1000,
          expectedCurrency: "USD",
        });
        resolveRefundTargets(raw as never);
      }),
      runs(5)
    );
  });

  it("only ever raises the refunded total, up to what was paid", () => {
    const delivery = fc.record({ refund: fc.option(cents), total: fc.option(cents) });
    fc.assert(
      fc.property(cents, fc.array(delivery, { maxLength: 6 }), (paid, deliveries) => {
        let refunded = 0;
        for (const { refund, total } of deliveries) {
          const amounts = { currencyCode: "USD", refundCents: refund, totalRefundedCents: total, totalCurrencyCode: "USD" };
          const step = (current: number) => nextRefundedCents({ currentRefundedCents: current, amountCents: paid, amounts });
          const next = step(refunded);
          expect(next).toBeGreaterThanOrEqual(refunded);
          expect(next).toBeLessThanOrEqual(paid);
          // PayPal's own running total makes a replayed webhook harmless.
          if (total !== null) expect(step(next)).toBe(next);
          refunded = next;
        }
        expect(nextPaymentStatus("captured", refunded, paid) === "refunded").toBe(isEffectivelyFullRefund(refunded, paid));
        expect(nextPaymentStatus("reversed", refunded, paid)).toBe("reversed");
      }),
      runs(3)
    );
  });
});
