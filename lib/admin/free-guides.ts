import "server-only";

import { guideTableMissing } from "@/lib/exam-guides";
import { freeGuideContent } from "@/lib/free-guides";
import {
  FREE_GUIDE_LIMITS,
  slugFrom,
  type FreeGuideContent,
  type GuideState,
} from "@/lib/free-guides-core";
import { GUIDE_FILE_BUCKET, GUIDE_IMAGE_BUCKET } from "@/lib/storage";
import { createAdminClient } from "@/lib/supabase/admin";
import type { FreeGuideStatusRow } from "@/lib/supabase/types";

/**
 * Writing free guides (/admin/settings/guides). Service-role throughout, so
 * callers run requireAdmin() first.
 */

export const FREE_GUIDE_HISTORY_LIMIT = 30;

const UNIQUE_VIOLATION = "23505";

export type FreeGuideForEditing = {
  status: FreeGuideStatusRow;
  latest: FreeGuideContent;
};

/** Null when there is no such guide. Throws on a failed read. */
export async function loadFreeGuideForEditing(
  guideId: string
): Promise<FreeGuideForEditing | null> {
  const { data: status, error } = await createAdminClient()
    .from("free_guide_status")
    .select("*")
    .eq("guide_id", guideId)
    .maybeSingle();
  if (error) {
    if (guideTableMissing(error)) return null;
    throw new Error(`free_guide_status: ${error.message}`);
  }
  if (!status) return null;
  const latest = await loadFreeGuideVersion(guideId, status.latest_version);
  if (!latest) throw new Error("free_guide_versions: latest version not found");
  return { status, latest };
}

export async function loadFreeGuideVersion(
  guideId: string,
  version: number
): Promise<FreeGuideContent | null> {
  const { data, error } = await createAdminClient()
    .from("free_guide_versions")
    .select("*")
    .eq("guide_id", guideId)
    .eq("version", version)
    .maybeSingle();
  if (error) throw new Error(`free_guide_versions: ${error.message}`);
  return data && freeGuideContent(data);
}

export type FreeGuideVersion = {
  version: number;
  state: GuideState;
  savedAt: string;
  savedBy: string | null;
};

export async function listFreeGuideVersions(
  guideId: string
): Promise<FreeGuideVersion[]> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("free_guide_versions")
    .select("version, state, created_at, created_by")
    .eq("guide_id", guideId)
    .order("version", { ascending: false })
    .limit(FREE_GUIDE_HISTORY_LIMIT);
  const rows = data ?? [];
  const ids = [...new Set(rows.flatMap((r) => r.created_by ?? []))];
  const { data: people } =
    ids.length > 0
      ? await admin.from("profiles").select("id, full_name").in("id", ids)
      : { data: [] };
  const names = new Map((people ?? []).map((p) => [p.id, p.full_name]));
  return rows.map((r) => ({
    version: r.version,
    state: r.state,
    savedAt: r.created_at,
    savedBy: (r.created_by && names.get(r.created_by)) || null,
  }));
}

/** Insert the version after `baseVersion`. The primary key is the concurrency
 * check: if someone saved in between, that number is taken. */
export async function insertFreeGuideVersion(
  guideId: string,
  baseVersion: number,
  state: GuideState,
  content: FreeGuideContent,
  adminId: string
): Promise<"saved" | "conflict" | "failed"> {
  const { error } = await createAdminClient().from("free_guide_versions").insert({
    guide_id: guideId,
    version: baseVersion + 1,
    state,
    title: content.title,
    summary: content.summary,
    body: content.body,
    exam_id: content.examId || null,
    checked_on: content.checkedOn || null,
    files: content.files,
    created_by: adminId,
  });
  if (!error) return "saved";
  if (error.code === UNIQUE_VIOLATION) return "conflict";
  console.error("free_guide_save_failed", { guideId, error });
  return "failed";
}

/** A new draft with an address made from its title. Returns its id. */
export async function createFreeGuideDraft(
  content: FreeGuideContent,
  adminId: string
): Promise<string | null> {
  const admin = createAdminClient();
  const base = slugFrom(content.title);
  for (let n = 1; n <= 20; n++) {
    const suffix = n === 1 ? "" : `-${n}`;
    const slug =
      base.slice(0, FREE_GUIDE_LIMITS.slug - suffix.length).replace(/-+$/, "") +
      suffix;
    const { data, error } = await admin
      .from("free_guides")
      .insert({ slug, created_by: adminId })
      .select("id")
      .single();
    if (error?.code === UNIQUE_VIOLATION) continue;
    if (error) {
      console.error("free_guide_create_failed", { error });
      return null;
    }
    const saved = await insertFreeGuideVersion(data.id, 0, "draft", content, adminId);
    if (saved === "saved") return data.id;
    // A guide without a version would be invisible but keep its address.
    await admin.from("free_guides").delete().eq("id", data.id);
    return null;
  }
  return null;
}

export async function setFreeGuideSlug(
  guideId: string,
  slug: string
): Promise<"saved" | "taken" | "failed"> {
  const { error } = await createAdminClient()
    .from("free_guides")
    .update({ slug })
    .eq("id", guideId);
  if (!error) return "saved";
  if (error.code === UNIQUE_VIOLATION) return "taken";
  console.error("free_guide_slug_failed", { guideId, error });
  return "failed";
}

/** Delete a guide for good: every version, then its images and files. */
export async function deleteFreeGuide(guideId: string): Promise<boolean> {
  const admin = createAdminClient();
  const { error } = await admin.from("free_guides").delete().eq("id", guideId);
  if (error) {
    console.error("free_guide_delete_failed", { guideId, error });
    return false;
  }
  // The row went first: an object nobody can find is better than a guide with
  // missing pictures.
  for (const bucket of [GUIDE_IMAGE_BUCKET, GUIDE_FILE_BUCKET]) {
    const storage = admin.storage.from(bucket);
    for (;;) {
      const { data, error: listError } = await storage.list(guideId, { limit: 100 });
      if (listError || !data || data.length === 0) break;
      const { data: removed, error: removeError } = await storage.remove(
        data.map((object) => `${guideId}/${object.name}`)
      );
      if (removeError || !removed || removed.length === 0) {
        console.error("free_guide_files_left", { guideId, bucket, error: removeError });
        break;
      }
    }
  }
  return true;
}
