"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/admin/audit";
import { insertContentVersion } from "@/lib/admin/site-content";
import { requireAdmin } from "@/lib/auth";
import { loadStoredContent } from "@/lib/site-content";
import {
  changedFields,
  checkContent,
  isContentKey,
  type ContentErrors,
} from "@/lib/site-content-core";

export type SaveContentResult =
  | { ok: true }
  | { ok: false; error: string; fieldErrors?: ContentErrors };

const STALE =
  "Someone else saved this page while you were editing. Copy anything you need, then reload to get their version.";

/**
 * Save a page's copy as a new version. `baseVersion` is the version the admin
 * was editing, so a save never silently replaces someone else's.
 *
 * requireAdmin() first and outside any try/catch: layouts do not gate Server
 * Actions, and the guard signals by throwing NEXT_REDIRECT.
 */
export async function saveContentAction(
  key: string,
  baseVersion: number,
  raw: unknown
): Promise<SaveContentResult> {
  const user = await requireAdmin();

  if (!isContentKey(key) || !Number.isInteger(baseVersion) || baseVersion < 0) {
    return { ok: false, error: "Invalid request" };
  }
  const { value, errors } = checkContent(key, raw);
  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      error: "Check the highlighted boxes and save again.",
      fieldErrors: errors,
    };
  }

  const current = await loadStoredContent(key).catch(() => null);
  if (!current) {
    return { ok: false, error: "Could not save. Try again in a moment." };
  }
  if (current.version !== baseVersion) return { ok: false, error: STALE };
  // A policy's "Last updated" is the day it was last saved, so a save that
  // changes nothing must not move it.
  const changed = changedFields(current.value, value);
  if (changed.length === 0) {
    return { ok: false, error: "Nothing has changed since the last save." };
  }

  const outcome = await insertContentVersion(key, baseVersion, value, user.id);
  if (outcome === "conflict") return { ok: false, error: STALE };
  if (outcome === "failed") {
    return { ok: false, error: "Could not save. Try again in a moment." };
  }
  await audit(user.id, "site_content.update", null, {
    page: key,
    version: baseVersion + 1,
    changed,
  });

  // The contact details and the footer are on every page.
  revalidatePath("/", "layout");
  return { ok: true };
}
