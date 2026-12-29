import "server-only";

import { cache } from "react";
import { connection } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  fillContent,
  placeholderValues,
  policyDate,
  readContent,
  type Contact,
  type ContentKey,
  type PolicyKey,
  type SiteContent,
} from "@/lib/site-content-core";
import { SITE_CONTENT_DEFAULTS } from "@/lib/site-content-defaults";

/**
 * Loads the copy an admin edits in /admin/settings. The rules are in
 * lib/site-content-core.ts.
 *
 * Reads go through the service-role client because site_content_versions is closed to
 * client roles. Only the newest version's text leaves this file, and that is
 * public copy, so there is no caller to verify.
 */

export type StoredContent<K extends ContentKey> = {
  /** 0 until the page is first saved. */
  version: number;
  savedAt: string | null;
  value: SiteContent[K];
};

/** Postgres and PostgREST's codes for a table that isn't there. */
const TABLE_MISSING = new Set(["42P01", "PGRST205"]);

/**
 * The live version, placeholders unfilled. Throws if it can't be read, so
 * nobody edits the original copy believing it is the current one. A missing
 * table means nothing has been saved: the site keeps working if the code is
 * deployed before the migration.
 */
export async function loadStoredContent<K extends ContentKey>(
  key: K
): Promise<StoredContent<K>> {
  const { data, error } = await createAdminClient()
    .from("site_content_versions")
    .select("version, value, created_at")
    .eq("key", key)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error && !TABLE_MISSING.has(error.code)) {
    throw new Error(`site_content ${key}: ${error.message}`);
  }
  const defaults = SITE_CONTENT_DEFAULTS[key];
  if (!data) return { version: 0, savedAt: null, value: defaults };
  return {
    version: data.version,
    savedAt: data.created_at,
    value: readContent(key, data.value, defaults),
  };
}

/** The built-in copy is better than no page when the read fails. */
async function loadOrDefault<K extends ContentKey>(
  key: K
): Promise<SiteContent[K]> {
  try {
    return (await loadStoredContent(key)).value;
  } catch (error) {
    console.error("site_content_read_failed", { key, error });
    return SITE_CONTENT_DEFAULTS[key];
  }
}

/** For code that runs outside a page render, such as the email worker. */
export function loadContact(): Promise<Contact> {
  return loadOrDefault("contact");
}

/**
 * Contact details for a page, read once per request.
 *
 * connection() keeps the page out of the build's prerender, where the
 * service-role key doesn't exist and today's copy would be frozen in.
 */
export const getContact = cache(async (): Promise<Contact> => {
  await connection();
  return loadContact();
});

/** One page's copy, ready to show. */
export const getSiteContent = cache(
  async <K extends ContentKey>(key: K): Promise<SiteContent[K]> => {
    await connection();
    const [value, contact] = await Promise.all([
      loadOrDefault(key),
      getContact(),
    ]);
    return fillContent(value, placeholderValues(contact));
  }
);

/**
 * A policy, ready to show. Unlike the other pages this throws when the read
 * fails: an error page is better than out-of-date terms.
 */
export const getPolicy = cache(async (key: PolicyKey) => {
  await connection();
  const [stored, contact] = await Promise.all([
    loadStoredContent(key),
    getContact(),
  ]);
  return {
    ...fillContent(stored.value, placeholderValues(contact)),
    lastUpdated: policyDate(stored.savedAt),
  };
});
