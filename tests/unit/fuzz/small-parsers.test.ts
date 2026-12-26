import fc from "fast-check";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { questionFiltersFromSearchParams } from "@/lib/admin/question-filters-core";
import { translationFiltersFromSearchParams } from "@/lib/admin/translation-filters-core";
import {
  CALCULATOR_START,
  calculatorDisplay,
  keyFromKeyboard,
  pressKey,
  type CalculatorKey,
} from "@/lib/calculator-core";
import {
  certificateFilename,
  formatCertificateCode,
  parseCertificateCode,
  toPrintableText,
} from "@/lib/certificates-core";
import { stemExcerpt } from "@/lib/email-core";
import { examDocumentPathExamId, isCourseObjectPath, isExamDocumentPath, isImportObjectPath } from "@/lib/storage";
import { anyText, FUZZ_TIMEOUT, isStorable, nasty, runs } from "./support";

describe("fuzz: small parsers", { timeout: FUZZ_TIMEOUT }, () => {
  it("calculator: any key sequence shows a number or an error", () => {
    const key = fc.constantFrom<CalculatorKey>(..."0123456789.=+-*/".split("") as CalculatorKey[], "9", "*", "clear", "back");
    // Long products as well: random keys reset themselves long before they
    // multiply up to an overflow.
    const products = fc.array(fc.constantFrom("9999999999*", "9999999999=*", "7*"), { minLength: 30, maxLength: 60 });
    const sequence = fc
      .tuple(fc.oneof({ weight: 5, arbitrary: fc.constant([]) }, { weight: 1, arbitrary: products }), fc.array(key, { maxLength: 120 }))
      .map(([product, rest]) => [...(product.join("").split("") as CalculatorKey[]), ...rest]);
    fc.assert(
      fc.property(sequence, (keys) => {
        let state = CALCULATOR_START;
        for (const k of keys) {
          state = pressKey(state, k);
          expect(Number.isFinite(state.value)).toBe(true);
          if (state.error === null) expect(Number.isFinite(Number(calculatorDisplay(state)))).toBe(true);
        }
      }),
      runs(5)
    );
  });

  it("calculator: takes only its own keyboard keys", () => {
    fc.assert(
      fc.property(fc.oneof(nasty, fc.string({ maxLength: 2 })), (k) => {
        const key = keyFromKeyboard(k);
        if (key !== null) expect(typeof key).toBe("string");
      }),
      runs()
    );
  });

  it("certificate codes survive being copied by hand", () => {
    const bytes = fc.uint8Array({ minLength: 10, maxLength: 16 });
    const slips = fc.array(fc.tuple(fc.nat(2), fc.constantFrom("", "", " ", "-", " - ")), { minLength: 20, maxLength: 20 });
    fc.assert(
      fc.property(bytes, slips, fc.boolean(), (b, typed, prefix) => {
        const code = formatCertificateCode(b);
        const copied = [...(prefix ? code : code.slice(4))]
          .map((c, i) => {
            const [variant, gap] = typed[i];
            const same = { "0": ["0", "O", "o"], "1": ["1", "I", "l"] }[c] ?? [c, c.toLowerCase(), c];
            return same[variant] + gap;
          })
          .join("");
        expect(parseCertificateCode(copied)).toBe(code);
      }),
      runs(3)
    );
  });

  it("certificate codes: anything else is refused, or already in the stored form", () => {
    fc.assert(
      fc.property(anyText, (raw) => {
        const code = parseCertificateCode(raw);
        if (code !== null) expect(parseCertificateCode(code)).toBe(code);
      }),
      runs()
    );
  });

  it("certificate names can always be drawn by the PDF font", async () => {
    const font = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
    fc.assert(
      fc.property(anyText, (name) => {
        font.encodeText(toPrintableText(name));
        expect(certificateFilename(name, "CME-1")).toMatch(/^[a-z0-9-]+-CME-1\.pdf$/);
      }),
      runs(10)
    );
  });

  it("storage paths: one changed character is refused", () => {
    const id = "0a1b2c3d-0000-4000-8000-000000000001";
    const paths: [(p: string) => boolean, string][] = [
      [isExamDocumentPath, `exams/${id}/${id}.pdf`],
      [isCourseObjectPath, `courses/${id}/cover/${id}.png`],
      [isImportObjectPath, `imports/${id}.xlsx`],
    ];
    const text = fc.oneof(nasty, fc.constantFrom("/", "../", "%2e", ".", "\n", "?", "#"));
    fc.assert(
      fc.property(fc.constantFrom(...paths), fc.nat(), text, ([accepts, path], where, extra) => {
        expect(accepts(path)).toBe(true);
        const at = where % (path.length + 1);
        const changed = path.slice(0, at) + extra + path.slice(at);
        expect(accepts(changed)).toBe(false);
        expect(examDocumentPathExamId(changed)).toBeNull();
      }),
      runs(5)
    );
  });

  it("list filters: any query string gives a page the database accepts", () => {
    const value = fc.oneof(anyText, fc.double().map(String), fc.constantFrom("1e21", "0x10", "-3", "2.7", "99999999999999999999"));
    const param = fc.option(fc.oneof(value, fc.array(value, { maxLength: 2 })), { nil: undefined });
    fc.assert(
      fc.property(fc.record({ page: param, perPage: param, type: param, q: param }), (sp) => {
        for (const f of [questionFiltersFromSearchParams(sp), translationFiltersFromSearchParams(sp)]) {
          expect([20, 50, 100]).toContain(f.pageSize);
          expect(f.page).toBeGreaterThanOrEqual(1);
          expect(Number.isSafeInteger(f.page! * f.pageSize!)).toBe(true);
        }
      }),
      runs(3)
    );
  });

  it("email excerpts never cut a character in half", () => {
    const stem = fc.array(fc.constantFrom("a", "😀", " ", "é"), { maxLength: 30 }).map((p) => p.join(""));
    fc.assert(
      fc.property(stem, fc.integer({ min: 2, max: 20 }), (s, max) => {
        const out = stemExcerpt(s, max);
        expect(isStorable(out)).toBe(true);
        expect([...out].length).toBeLessThanOrEqual(max);
      }),
      runs(3)
    );
  });
});
