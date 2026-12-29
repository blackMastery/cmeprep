import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import {
  readContent,
  type ContentKey,
  type LooseContent,
} from "@/lib/site-content-core";
import { SITE_CONTENT_DEFAULTS } from "@/lib/site-content-defaults";

/**
 * Saving and version history for /admin/settings. Service-role throughout, so
 * callers run requireAdmin() first.
 */

export const HISTORY_LIMIT = 20;

export type ContentVersion = {
  version: number;
  savedAt: string;
  savedBy: string | null;
};

export async function listContentVersions(
  key: ContentKey
): Promise<ContentVersion[]> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("site_content_versions")
    .select("version, created_at, created_by")
    .eq("key", key)
    .order("version", { ascending: false })
    .limit(HISTORY_LIMIT);
  const rows = data ?? [];
  const ids = [...new Set(rows.flatMap((r) => r.created_by ?? []))];
  const { data: people } =
    ids.length > 0
      ? await admin.from("profiles").select("id, full_name").in("id", ids)
      : { data: [] };
  const names = new Map((people ?? []).map((p) => [p.id, p.full_name]));
  return rows.map((r) => ({
    version: r.version,
    savedAt: r.created_at,
    savedBy: (r.created_by && names.get(r.created_by)) || null,
  }));
}

/** An earlier version's text. 0 is the built-in copy. */
export async function loadContentVersion(
  key: ContentKey,
  version: number
): Promise<LooseContent | null> {
  const defaults = SITE_CONTENT_DEFAULTS[key];
  if (version === 0) return defaults;
  const { data } = await createAdminClient()
    .from("site_content_versions")
    .select("value")
    .eq("key", key)
    .eq("version", version)
    .maybeSingle();
  return data ? readContent(key, data.value, defaults) : null;
}

/** When each saved page was last changed, for the settings index. */
export async function lastSavedByPage(
  keys: readonly ContentKey[]
): Promise<Map<ContentKey, string>> {
  const admin = createAdminClient();
  const rows = await Promise.all(
    keys.map(async (key) => {
      const { data } = await admin
        .from("site_content_versions")
        .select("created_at")
        .eq("key", key)
        .order("version", { ascending: false })
        .limit(1)
        .maybeSingle();
      return [key, data?.created_at] as const;
    })
  );
  return new Map(rows.flatMap(([key, at]) => (at ? [[key, at] as const] : [])));
}

/**
 * Insert the version after `baseVersion`, the one the admin was looking at.
 * The primary key makes this the whole concurrency check: if someone saved in
 * between, that version number is taken.
 */
export async function insertContentVersion(
  key: ContentKey,
  baseVersion: number,
  value: LooseContent,
  adminId: string
): Promise<"saved" | "conflict" | "failed"> {
  const { error } = await createAdminClient().from("site_content_versions").insert({
    key,
    version: baseVersion + 1,
    value,
    created_by: adminId,
  });
  if (!error) return "saved";
  if (error.code === "23505") return "conflict";
  console.error("site_content_save_failed", { key, error });
  return "failed";
}
