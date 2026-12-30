import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  changedFields,
  checkContent,
  CONTENT_KEYS,
  fillContent,
  isContentKey,
  placeholderValues,
  policyDate,
  readContent,
  socialLinks,
  termsVersion,
  whatsappHref,
} from "@/lib/site-content-core";
import { SITE_CONTENT_DEFAULTS } from "@/lib/site-content-defaults";

const contact = SITE_CONTENT_DEFAULTS.contact;
const home = SITE_CONTENT_DEFAULTS.home;

describe("built-in copy", () => {
  it.each(CONTENT_KEYS)("%s passes its own check unchanged", (key) => {
    const { value, errors } = checkContent(key, SITE_CONTENT_DEFAULTS[key]);
    expect(errors).toEqual({});
    expect(value).toEqual(SITE_CONTENT_DEFAULTS[key]);
  });

  it.each(CONTENT_KEYS)("%s has no placeholder left once filled", (key) => {
    const filled = fillContent(
      SITE_CONTENT_DEFAULTS[key],
      placeholderValues(contact)
    );
    expect(JSON.stringify(filled)).not.toContain("{{");
  });
});

describe("seed migration", () => {
  const sql = readFileSync(
    "supabase/migrations/20261229000002_site_content_seed.sql",
    "utf8"
  );
  const rows = [...sql.matchAll(/\('(\w+)', 1, \$copy\$([\s\S]*?)\$copy\$::jsonb/g)];

  it("stores every page once, in a form the site accepts", () => {
    // Pages added after the seed start from their built-in copy.
    const later = ["guideNotice", "freeGuideNotice"];
    expect(rows.map(([, key]) => key).sort()).toEqual(
      CONTENT_KEYS.filter((key) => !later.includes(key)).sort()
    );
    for (const [, key, json] of rows) {
      if (!isContentKey(key)) throw new Error(key);
      expect(checkContent(key, JSON.parse(json)).errors, key).toEqual({});
    }
  });
});

describe("checkContent", () => {
  it("names the exact box that is wrong", () => {
    const { errors } = checkContent("home", {
      ...home,
      headline: "  ",
      features: [home.features[0], { ...home.features[1], icon: "skull" }],
    });
    expect(Object.keys(errors)).toEqual(["headline", "features.1.icon"]);
  });

  it("drops unknown fields and treats wrong types as empty", () => {
    const { value, errors } = checkContent("contact", {
      ...contact,
      email: { a: 1 },
      role: "admin",
    });
    expect(value).not.toHaveProperty("role");
    expect(errors).toHaveProperty("email");
    expect(checkContent("contact", null).errors).toHaveProperty("whatsapp");
  });

  it("holds lists to their size", () => {
    expect(checkContent("home", { ...home, stats: [] }).errors).toHaveProperty("stats");
    expect(checkContent("home", { ...home, tutorPoints: [] }).errors).toHaveProperty(
      "tutorPoints"
    );
  });

  it("refuses a misspelt placeholder", () => {
    const bad = { ...home, closingText: "Write to {{e-mail}}" };
    expect(checkContent("home", bad).errors.closingText).toContain("{{e-mail}}");
  });

  it("checks contact details", () => {
    const errorsFor = (patch: object) =>
      Object.keys(checkContent("contact", { ...contact, ...patch }).errors);
    expect(errorsFor({ instagram: "", facebook: "" })).toEqual([]);
    expect(errorsFor({ email: "info@" })).toEqual(["email"]);
    expect(errorsFor({ whatsapp: "641 9483" })).toEqual(["whatsapp"]);
    expect(errorsFor({ instagram: "javascript:alert(1)" })).toEqual(["instagram"]);
    expect(errorsFor({ facebook: "https://facebook.com.evil.test/x" })).toEqual([
      "facebook",
    ]);
  });
});

describe("readContent", () => {
  it("falls back only for the field that no longer passes", () => {
    const stored = { ...contact, email: "new@example.com", whatsapp: undefined };
    expect(readContent("contact", stored, contact)).toEqual({
      ...contact,
      email: "new@example.com",
    });
  });
});

describe("changedFields", () => {
  it("ignores key order, which jsonb does not keep", () => {
    const reordered = {
      ...home,
      stats: home.stats.map(({ note, label, value }) => ({ note, label, value })),
    };
    expect(changedFields(home, reordered)).toEqual([]);
    expect(changedFields(home, { ...home, badge: "x" })).toEqual(["badge"]);
  });
});

describe("contact links", () => {
  it("gives wa.me digits only and hides an empty profile", () => {
    expect(whatsappHref(contact)).toBe("https://wa.me/5926419483");
    expect(
      socialLinks({ ...contact, facebook: "" }).map((l) => l.platform)
    ).toEqual(["instagram", "whatsapp"]);
  });
});

describe("policy dates", () => {
  it("uses Guyana's day and tells same-day terms apart", () => {
    expect(policyDate(null)).toBe("28 December 2026");
    expect(policyDate("2026-12-30T02:00:00Z")).toBe("29 December 2026");
    expect(termsVersion(0, null)).toBe("28 December 2026");
    expect(termsVersion(3, "2026-12-29T15:00:00Z")).toBe(
      "29 December 2026 (version 3)"
    );
  });
});
