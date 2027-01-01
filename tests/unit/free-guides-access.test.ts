import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/lib/auth";
import type { ExamAccess } from "@/lib/entitlements-core";

/** What reaches a reader: the live version only, and no private exam's name. */
const GUIDE = "a0000000-0000-4000-8000-000000000001";
const HIDDEN = "a0000000-0000-4000-8000-000000000002";
const LIVE_FILE = "b0000000-0000-4000-8000-000000000001";
const DRAFT_FILE = "b0000000-0000-4000-8000-000000000002";
const EXAM = "e0000000-0000-4000-8000-000000000001";
const PRIVATE = "e0000000-0000-4000-8000-000000000002";

const file = (id: string) => ({ path: `${GUIDE}/${id}.pdf`, name: `${id}.pdf`, size: 1, type: "application/pdf" });
const version = (n: number, body: string, files: object[]) => ({
  guide_id: GUIDE, version: n, state: "draft", title: "T", summary: "S", body,
  exam_id: null, checked_on: null, files,
});
const status = (guide_id: string, slug: string, over = {}) => ({
  guide_id, slug, latest_version: 2, latest_state: "draft", latest_title: "Draft title", latest_exam_id: null,
  live_version: 1, live_title: "Live title", live_summary: "S", live_exam_id: EXAM, live_checked_on: null,
  live_at: "2026-12-30T00:00:00Z", first_published_at: "2026-12-29T00:00:00Z", announce_at: null, announced_at: null,
  ...over,
});

const db = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  error: null as null | { code: string; message: string },
}));

const reader = vi.hoisted(() => ({ access: null as unknown }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/entitlements", () => ({
  getExamDocumentAccess: async () => reader.access,
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      let rows = [...(db.tables[table] ?? [])];
      const result = (data: unknown) => (db.error ? { data: null, error: db.error } : { data, error: null });
      const query = {
        select: () => query,
        eq: (key: string, value: unknown) => ((rows = rows.filter((r) => r[key] === value)), query),
        is: (key: string, value: unknown) => ((rows = rows.filter((r) => r[key] === value)), query),
        order: () => query,
        range: async () => result(rows),
        single: async () => result(rows[0]),
        maybeSingle: async () => result(rows[0] ?? null),
        then: (done: (value: unknown) => unknown) => Promise.resolve(result(rows)).then(done),
      };
      return query;
    },
  }),
}));

const { getFreeGuide, getFreeGuideFile, listFreeGuides, listFreeGuidesOrNone } = await import("@/lib/free-guides");

const as = (role: string) => ({ id: "u", profile: { role } }) as unknown as SessionUser;

const NO_ACCESS: ExamAccess = { kind: "none", org: null };

beforeEach(() => {
  reader.access = NO_ACCESS;
  db.error = null;
  db.tables = {
    exams: [
      { id: EXAM, name: "PLAB 1", is_active: true, org_id: null },
      { id: PRIVATE, name: "Secret exam", is_active: true, org_id: "org" },
    ],
    free_guide_status: [
      status(GUIDE, "live"),
      status(HIDDEN, "hidden", { live_version: null, live_title: null }),
    ],
    free_guide_versions: [
      version(2, "UNFINISHED", [file(LIVE_FILE), file(DRAFT_FILE)]),
      version(1, "Published text", [file(LIVE_FILE)]),
    ],
  };
});

describe("reading free guides", () => {
  it.each(["trial", "student", "admin"])("serves the live version to a %s", async (role) => {
    const guide = await getFreeGuide(as(role), "live");
    expect(guide?.title).toBe("Live title");
    expect(guide?.exam?.name).toBe("PLAB 1");
    expect(guide?.content.body).toBe("Published text");
  });

  it("shows no trace of an unpublished guide", async () => {
    expect((await listFreeGuides(as("student"))).map((g) => g.slug)).toEqual(["live"]);
    expect(await getFreeGuide(as("admin"), "hidden")).toBeNull();
  });

  it("never names a private exam", async () => {
    db.tables.free_guide_status = [status(GUIDE, "live", { live_exam_id: PRIVATE })];
    expect(JSON.stringify(await listFreeGuides(as("student")))).not.toContain("Secret");
  });

  it("names an exam that is not for sale only to people who hold it", async () => {
    db.tables.exams = [{ id: EXAM, name: "PLAB 1", is_active: false, org_id: null }];
    const [guide] = await listFreeGuides(as("student"));
    expect(guide.title).toBe("Live title");
    expect(guide.exam).toBeNull();
    reader.access = { kind: "all", reason: "admin", org: null } satisfies ExamAccess;
    expect((await listFreeGuides(as("admin")))[0].exam).toBeNull();
    reader.access = { kind: "scoped", examIds: [EXAM], org: null } satisfies ExamAccess;
    expect((await listFreeGuides(as("student")))[0].exam?.name).toBe("PLAB 1");
  });

  it("acts as if there are none before the migration, and on Resources after a failure", async () => {
    db.tables.exams = [];
    db.error = { code: "XX000", message: "down" };
    expect(await listFreeGuidesOrNone(as("student"))).toEqual([]);
    await expect(listFreeGuides(as("student"))).rejects.toThrow("down");
  });
});

describe("downloading a file", () => {
  it("gives a student only what the live version lists", async () => {
    expect((await getFreeGuideFile(as("trial"), GUIDE, LIVE_FILE))?.path).toContain(LIVE_FILE);
    expect(await getFreeGuideFile(as("trial"), GUIDE, DRAFT_FILE)).toBeNull();
    expect(await getFreeGuideFile(as("trial"), HIDDEN, LIVE_FILE)).toBeNull();
  });

  it("gives nobody but an admin a file once the guide is unpublished", async () => {
    db.tables.free_guide_status = [status(GUIDE, "live", { live_version: null })];
    expect(await getFreeGuideFile(as("student"), GUIDE, LIVE_FILE)).toBeNull();
    expect(await getFreeGuideFile(as("admin"), GUIDE, LIVE_FILE)).not.toBeNull();
  });

  it("lets an admin check a file in a draft", async () => {
    expect(await getFreeGuideFile(as("admin"), GUIDE, DRAFT_FILE)).not.toBeNull();
  });
});
