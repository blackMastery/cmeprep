"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/admin/audit";
import {
  insertGuideVersion,
  loadGuideForEditing,
  type GuideForEditing,
} from "@/lib/admin/exam-guides";
import { requireAdmin } from "@/lib/auth";
import {
  checkGuide,
  sameGuide,
  type GuideContent,
  type GuideErrors,
  type GuideState,
} from "@/lib/exam-guides-core";
import { uuid } from "@/lib/validation";

export type GuideResult =
  | { ok: true }
  | { ok: false; error: string; fieldErrors?: GuideErrors };

const STALE =
  "Someone else saved this guide while you were editing. Copy anything you need, then reload to get their version.";
const FAILED = "Could not save. Try again in a moment.";
const fail = (error: string): GuideResult => ({ ok: false, error });

/*
 * requireAdmin() first in every action and outside any try/catch: layouts do
 * not gate Server Actions, and the guard signals by throwing NEXT_REDIRECT.
 *
 * `baseVersion` is the newest version when the admin opened the page, so no
 * save silently replaces someone else's.
 */

/** Save the guide as a draft, or publish it. */
export async function saveGuide(
  examId: string,
  baseVersion: number,
  intent: "draft" | "publish",
  raw: unknown
): Promise<GuideResult> {
  const user = await requireAdmin();

  if (intent !== "draft" && intent !== "publish") return fail("Invalid request");
  const { value, errors } = checkGuide(raw, intent, new Date());
  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      error: "Check the highlighted boxes and try again.",
      fieldErrors: errors,
    };
  }
  const publishing = intent === "publish";
  return addVersion(user.id, examId, baseVersion, (guide) => {
    // Publishing an untouched draft is a change; publishing what is already
    // live, with nothing newer, is not.
    const unchanged =
      sameGuide(value, guide.latest.content) &&
      (!publishing || guide.live?.version === guide.latest.version);
    return unchanged
      ? "Nothing has changed since the last save."
      : { state: publishing ? "published" : "draft", content: value };
  });
}

/** Take the guide away from students. The newest text stays in the editor. */
export async function unpublishGuide(
  examId: string,
  baseVersion: number
): Promise<GuideResult> {
  const user = await requireAdmin();
  return addVersion(user.id, examId, baseVersion, (guide) =>
    guide.live
      ? { state: "withdrawn", content: guide.latest.content }
      : "This guide isn't published."
  );
}

const AUDIT_ACTION = {
  draft: "exam_guide.save_draft",
  published: "exam_guide.publish",
  withdrawn: "exam_guide.unpublish",
} as const;

async function addVersion(
  adminId: string,
  examId: string,
  baseVersion: number,
  next: (
    guide: GuideForEditing
  ) => { state: GuideState; content: GuideContent } | string
): Promise<GuideResult> {
  if (
    !uuid().safeParse(examId).success ||
    !Number.isInteger(baseVersion) ||
    baseVersion < 0
  ) {
    return fail("Invalid request");
  }
  const guide = await loadGuideForEditing(examId).catch(() => null);
  if (!guide?.ready) return fail(FAILED);
  if (guide.latest.version !== baseVersion) return fail(STALE);

  const change = next(guide);
  if (typeof change === "string") return fail(change);

  const outcome = await insertGuideVersion(
    examId,
    baseVersion,
    change.state,
    change.content,
    adminId
  );
  if (outcome === "conflict") return fail(STALE);
  if (outcome === "failed") return fail(FAILED);

  await audit(adminId, AUDIT_ACTION[change.state], examId, {
    version: baseVersion + 1,
  });
  revalidatePath("/admin/exams");
  revalidatePath("/admin/exams/[id]", "page");
  revalidatePath("/admin/exams/[id]/guide", "page");
  revalidatePath("/resources", "layout");
  revalidatePath("/dashboard");
  return { ok: true };
}
