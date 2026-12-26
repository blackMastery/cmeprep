import ExcelJS from "exceljs";
import fc from "fast-check";
import JSZip from "jszip";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { FUZZ_TIMEOUT, hostileText, runs } from "./support";

vi.mock("server-only", () => ({}));
const { workbookToMatrix } = await import("@/lib/admin/import");

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
);

async function goodWorkbook(): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Questions");
  ws.addRow(["Subject", "Stem", "Explanation", "Option A", "Option B", "Correct", "Image"]);
  ws.addRow(["Medicine", "Stem one", "Explanation one", "A", "B", "A", ""]);
  const id = wb.addImage({ buffer: PNG as unknown as ExcelJS.Image["buffer"], extension: "png" });
  ws.addImage(id, { tl: { col: 6, row: 1 }, ext: { width: 80, height: 80 } });
  return new Uint8Array((await wb.xlsx.writeBuffer()) as unknown as Uint8Array);
}

const load = (bytes: Uint8Array) => workbookToMatrix(new Uint8Array(bytes).buffer);

describe("fuzz: damaged .xlsx uploads", { timeout: FUZZ_TIMEOUT }, () => {
  let good: Uint8Array;
  let parts: string[];
  // An unreadable file is logged on purpose; hundreds of them are noise.
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  beforeAll(async () => {
    good = await goodWorkbook();
    const zip = await JSZip.loadAsync(good);
    parts = Object.keys(zip.files).filter((p) => !zip.files[p].dir);
  });
  afterAll(() => log.mockRestore());

  async function check(bytes: Uint8Array) {
    const result = await load(bytes);
    if (result.ok) expect(result.matrix.header.length).toBeGreaterThan(0);
    else expect(result.error).not.toBe("");
  }

  it("answers a truncated or overwritten file", async () => {
    const hit = fc.tuple(fc.nat(), fc.nat(255));
    await fc.assert(
      fc.asyncProperty(fc.nat(), fc.boolean(), fc.array(hit, { maxLength: 6 }), async (end, cut, hits) => {
        const bytes = Uint8Array.from(cut ? good.slice(0, end % good.length) : good);
        for (const [at, value] of hits) if (bytes.length > 0) bytes[at % bytes.length] = value;
        await check(bytes);
      }),
      runs(0.3)
    );
  });

  it("answers a workbook with a part missing, garbled or cut short", async () => {
    await fc.assert(
      fc.asyncProperty(fc.nat(), fc.constantFrom("remove", "garble", "cut"), hostileText, fc.nat(), async (which, how, text, at) => {
        const zip = await JSZip.loadAsync(good);
        const part = parts[which % parts.length];
        if (how === "remove") zip.remove(part);
        else {
          const xml = await zip.file(part)!.async("string");
          const cut = at % (xml.length + 1);
          zip.file(part, how === "cut" ? xml.slice(0, cut) : xml.slice(0, cut) + text + xml.slice(cut));
        }
        await check(await zip.generateAsync({ type: "uint8array" }));
      }),
      runs(0.3)
    );
  });
});
