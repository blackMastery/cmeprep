import "server-only";

import type { SessionUser } from "@/lib/auth";
import { listExamCatalog } from "@/lib/catalog";
import { getExamDocumentAccess } from "@/lib/entitlements";
import { visibleExamsFor } from "@/lib/entitlements-core";
import { listGuideStatuses } from "@/lib/exam-guides";
import { listFreeGuidesOrNone } from "@/lib/free-guides";
import { createAdminClient } from "@/lib/supabase/admin";
import { featuresSince, type FeatureKey } from "@/lib/whats-new-core";

/** Whether this reader would find an exam guide listed on /resources. */
async function hasExamGuide(user: SessionUser): Promise<boolean> {
  const [catalog, access, guides] = await Promise.all([
    listExamCatalog(),
    getExamDocumentAccess(user),
    listGuideStatuses(),
  ]);
  return visibleExamsFor(catalog, access).some((e) => guides.get(e.id)?.live);
}

/**
 * The new features to point out to this person. Runs in the app layout, so it
 * reads as little as it can, and any failure (the table not existing yet
 * included) means no announcements rather than a broken app.
 */
export async function getUnseenFeatures(
  user: SessionUser
): Promise<FeatureKey[]> {
  const candidates = featuresSince(user.profile.created_at);
  if (candidates.length === 0) return [];
  try {
    const { data, error } = await createAdminClient()
      .from("feature_views")
      .select("feature")
      .eq("user_id", user.id);
    if (error) throw new Error(`feature_views: ${error.message}`);
    const seen = new Set(data.map((row) => row.feature));
    const unseen = candidates.filter((key) => !seen.has(key));

    // Don't send anyone to a page with nothing on it yet.
    const [examGuides, freeGuides] = await Promise.all([
      unseen.includes("exam-guides") && hasExamGuide(user),
      unseen.includes("free-guides") &&
        listFreeGuidesOrNone(user).then((guides) => guides.length > 0),
    ]);
    return unseen.filter(
      (key) =>
        (key !== "exam-guides" || examGuides) &&
        (key !== "free-guides" || freeGuides)
    );
  } catch (error) {
    console.error("whats_new_read_failed", { error });
    return [];
  }
}

/** The caller has checked who `userId` is. Seeing something twice is fine. */
export async function markFeaturesSeen(
  userId: string,
  features: FeatureKey[]
): Promise<boolean> {
  const { error } = await createAdminClient()
    .from("feature_views")
    .upsert(
      [...new Set(features)].map((feature) => ({ user_id: userId, feature })),
      { onConflict: "user_id,feature", ignoreDuplicates: true }
    );
  if (error) console.error("whats_new_write_failed", { error });
  return !error;
}
