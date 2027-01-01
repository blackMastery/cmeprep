import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/lib/auth";
import {
  examDocumentAccessFor,
  type OrgGrantContext,
  type SubscriptionScope,
} from "@/lib/entitlements-core";

/**
 * getExamGuideFor is the only way guide text reaches a student, so this runs
 * it for each kind of reader, with the real access rule and a fake database.
 */
const PLAB = "e0000000-0000-0000-0000-000000000001";
const PRIVATE = "e0000000-0000-0000-0000-000000000002";
const RETIRED = "e0000000-0000-0000-0000-000000000003";
const DRAFT = "e0000000-0000-0000-0000-000000000004";
const OTHER = "e0000000-0000-0000-0000-000000000005";
const ORG = "a0000000-0000-0000-0000-000000000001";
const SECRET = "Apply through GMC Online";

const db = vi.hoisted(() => ({ textReads: 0, error: null as null | { code: string; message: string } }));
const reader = vi.hoisted(() => ({ access: null as unknown }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/catalog", () => ({
  listExamCatalog: async () =>
    [
      [PLAB, null, true],
      [PRIVATE, ORG, true],
      [RETIRED, null, false],
      [DRAFT, null, true],
      [OTHER, null, true],
    ].map(([id, orgId, isActive]) => ({ id, name: `Exam ${id}`, orgId, isActive })),
}));
vi.mock("@/lib/entitlements", () => ({
  getExamDocumentAccess: async () => reader.access,
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table === "exam_guide_status") {
        const live = (exam_id: string, version: number | null) => ({
          exam_id,
          latest_version: 1,
          latest_state: version ? "published" : "draft",
          live_version: version,
          live_checked_on: version ? "2026-12-24" : null,
        });
        const data = [live(PLAB, 1), live(PRIVATE, 1), live(RETIRED, 1), live(DRAFT, null)];
        return { select: async () => (db.error ? { data: null, error: db.error } : { data, error: null }) };
      }
      db.textReads++;
      const query = {
        select: () => query,
        eq: () => query,
        single: async () => ({
          data: { subtitle: "Subtitle", about: SECRET, questions_help: "Help", checked_on: "2026-12-24" },
          error: null,
        }),
      };
      return query;
    },
  }),
}));

const { getExamGuideFor, listGuideStatuses } = await import("@/lib/exam-guides");

const NOW = new Date();
const inDays = (n: number) => new Date(NOW.getTime() + n * 86_400_000).toISOString();
const sub = (exam_id: string | null, days = 30): SubscriptionScope => ({
  status: "active",
  current_period_end: inDays(days),
  exam_id,
});

async function read(
  role: "trial" | "student" | "admin",
  subs: SubscriptionScope[],
  examId = PLAB,
  org: OrgGrantContext | null = null
) {
  reader.access = examDocumentAccessFor(role, subs, org, NOW);
  const page = await getExamGuideFor({} as SessionUser, examId);
  if (page?.access !== "open") {
    // Not even loaded, let alone returned.
    expect(db.textReads).toBe(0);
    expect(JSON.stringify(page)).not.toContain("Subtitle");
  } else expect(page.guide.about).toBe(SECRET);
  return page?.access ?? "missing";
}

beforeEach(() => {
  db.textReads = 0;
  db.error = null;
});

describe("getExamGuideFor", () => {
  it("opens for people who paid, and for admins", async () => {
    expect(await read("student", [sub(PLAB)])).toBe("open");
    expect(await read("student", [sub(null)])).toBe("open");
    expect(await read("admin", [])).toBe("open");
    // Bought, but the role has not caught up yet.
    expect(await read("trial", [sub(PLAB)])).toBe("open");
  });

  it("stays locked for everyone else", async () => {
    expect(await read("trial", [])).toBe("locked");
    expect(await read("student", [sub(OTHER)])).toBe("locked");
    expect(await read("student", [sub(PLAB, -1)])).toBe("locked");
  });

  it("keeps a withdrawn exam's guide for buyers only", async () => {
    expect(await read("student", [sub(RETIRED)], RETIRED)).toBe("open");
    db.textReads = 0;
    expect(await read("student", [sub(PLAB)], RETIRED)).toBe("missing");
    expect(await read("trial", [], RETIRED)).toBe("missing");
    expect(await read("admin", [], RETIRED)).toBe("missing");
  });

  it("shows a private exam only to that organisation", async () => {
    expect(await read("student", [sub(PLAB)], PRIVATE)).toBe("missing");
    expect(await read("student", [sub(null)], PRIVATE)).toBe("missing");
    const member = { org_id: ORG, suspended_at: null, subs: [sub(PLAB)] };
    expect(await read("trial", [], PRIVATE, member)).toBe("open");
    // And the public exam the organisation bought.
    expect(await read("trial", [], PLAB, member)).toBe("open");
  });

  it("does not exist without a published version, even for admins", async () => {
    expect(await read("admin", [], DRAFT)).toBe("missing");
    expect(await read("admin", [], OTHER)).toBe("missing");
  });
});

describe("reading the statuses", () => {
  it("treats a missing table as no guides", async () => {
    db.error = { code: "PGRST205", message: "no table" };
    expect((await listGuideStatuses()).size).toBe(0);
    expect(await read("admin", [])).toBe("missing");
  });

  it("hides guides from lists on a failed read, but reports it on the page", async () => {
    db.error = { code: "08006", message: "down" };
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await listGuideStatuses()).size).toBe(0);
    log.mockRestore();
    await expect(read("admin", [])).rejects.toThrow("down");
  });
});
