"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { AdminState } from "@/app/admin/subjects/actions";
import { audit } from "@/lib/admin/audit";
import {
  createFreeGuideDraft,
  deleteFreeGuide,
  insertFreeGuideVersion,
  loadFreeGuideForEditing,
  setFreeGuideSlug,
  type FreeGuideForEditing,
} from "@/lib/admin/free-guides";
import { requireAdmin } from "@/lib/auth";
import { listGuideExams } from "@/lib/free-guides";
import {
  checkFreeGuide,
  guideFileProblem,
  isSlug,
  sameFreeGuide,
  type FreeGuideErrors,
} from "@/lib/free-guides-core";
import { cancelAnnouncement, scheduleAnnouncement } from "@/lib/guide-announcements";
import {
  ALLOWED_IMAGE_TYPES,
  examDocumentExtensionForType,
  extensionForType,
  GUIDE_FILE_BUCKET,
  GUIDE_IMAGE_BUCKET,
  guideImageSrc,
  MAX_IMAGE_BYTES,
  parseGuideFilePath,
  parseGuideImageSrc,
} from "@/lib/storage";
import { createAdminClient } from "@/lib/supabase/admin";
import { uuid } from "@/lib/validation";

export type FreeGuideResult =
  | { ok: true; warning?: string }
  | { ok: false; error: string; fieldErrors?: FreeGuideErrors };

const STALE =
  "Someone else saved this guide while you were editing. Copy anything you need, then reload to get their version.";
const FAILED = "Could not save. Try again in a moment.";
const fail = (error: string, fieldErrors?: FreeGuideErrors) =>
  ({ ok: false, error, fieldErrors }) as const;

/*
 * requireAdmin() first in every action and outside any try/catch: layouts do
 * not gate Server Actions, and the guard signals by throwing NEXT_REDIRECT.
 */

function revalidateGuides() {
  revalidatePath("/admin/settings/guides", "layout");
  revalidatePath("/guides", "layout");
  revalidatePath("/resources");
}

async function isPublicExam(examId: string): Promise<boolean> {
  return (await listGuideExams()).some((exam) => exam.id === examId);
}

/** Start a guide. It is saved at once so that uploads have somewhere to go. */
export async function createFreeGuide(
  _prev: AdminState,
  formData: FormData
): Promise<AdminState> {
  const user = await requireAdmin();
  const { value, errors } = checkFreeGuide(
    { title: formData.get("title"), examId: formData.get("examId"), files: [] },
    "",
    "draft",
    new Date()
  );
  if (errors.title) return { error: errors.title };
  if (value.examId && !(await isPublicExam(value.examId))) {
    return { error: "Choose an exam from the list." };
  }
  const id = await createFreeGuideDraft(value, user.id);
  if (!id) return { error: "Could not create the guide. Try again in a moment." };
  await audit(user.id, "free_guide.create", id, { title: value.title });
  revalidateGuides();
  redirect(`/admin/settings/guides/${id}`);
}

/** The guide, if this admin is still looking at its newest version. */
async function loadCurrent(
  guideId: string,
  baseVersion: number
): Promise<FreeGuideForEditing | { ok: false; error: string }> {
  if (!uuid().safeParse(guideId).success || !Number.isInteger(baseVersion)) {
    return fail("Invalid request");
  }
  let guide;
  try {
    guide = await loadFreeGuideForEditing(guideId);
  } catch (error) {
    console.error("free_guide_load_failed", { guideId, error });
    return fail(FAILED);
  }
  if (!guide) return fail("This guide no longer exists.");
  return guide.status.latest_version === baseVersion ? guide : fail(STALE);
}

/** Save the guide as a draft, or publish it. */
export async function saveFreeGuide(
  guideId: string,
  baseVersion: number,
  intent: "draft" | "publish",
  raw: unknown,
  rawSlug: string,
  announce: boolean
): Promise<FreeGuideResult> {
  const user = await requireAdmin();
  if (intent !== "draft" && intent !== "publish") return fail("Invalid request");

  const guide = await loadCurrent(guideId, baseVersion);
  if ("ok" in guide) return guide;
  const { status, latest } = guide;

  const { value, errors } = checkFreeGuide(raw, guideId, intent, new Date());
  if (value.examId && !(await isPublicExam(value.examId))) {
    errors.examId = "This exam can't be linked. Choose another.";
  }
  // Fixed once published: people may have shared the link.
  const slug =
    status.first_published_at === null && typeof rawSlug === "string"
      ? rawSlug.trim()
      : status.slug;
  if (!isSlug(slug)) {
    errors.slug = "Use small letters, numbers and single hyphens, up to 80 characters.";
  }
  if (Object.keys(errors).length > 0) {
    return fail("Check the highlighted boxes and try again.", errors);
  }

  const publishing = intent === "publish";
  const sameText = sameFreeGuide(value, latest);
  const slugChanged = slug !== status.slug;
  const emailing = publishing && announce === true && status.announced_at === null;
  // Emailing about a guide that is already live needs no new version.
  const needsVersion =
    !sameText || (publishing && status.live_version !== status.latest_version);
  if (!needsVersion && !slugChanged && !emailing) {
    return fail("Nothing has changed since the last save.");
  }

  if (slugChanged) {
    const outcome = await setFreeGuideSlug(guideId, slug);
    if (outcome === "failed") return fail(FAILED);
    if (outcome === "taken") {
      return fail("Check the highlighted boxes and try again.", {
        slug: "Another guide already has this address.",
      });
    }
  }
  if (needsVersion) {
    const outcome = await insertFreeGuideVersion(
      guideId,
      baseVersion,
      publishing ? "published" : "draft",
      value,
      user.id
    );
    if (outcome === "conflict") return fail(STALE);
    if (outcome === "failed") return fail(FAILED);
  }

  let warning: string | undefined;
  if (emailing && !(await scheduleAnnouncement(guideId))) {
    warning = "The guide is published, but the email could not be scheduled.";
  }
  await audit(
    user.id,
    publishing ? "free_guide.publish" : "free_guide.save_draft",
    guideId,
    { version: baseVersion + (needsVersion ? 1 : 0), emailing }
  );
  revalidateGuides();
  return { ok: true, warning };
}

/** Take the guide away from students. The newest text stays in the editor. */
export async function unpublishFreeGuide(
  guideId: string,
  baseVersion: number
): Promise<FreeGuideResult> {
  const user = await requireAdmin();
  const guide = await loadCurrent(guideId, baseVersion);
  if ("ok" in guide) return guide;
  if (guide.status.live_version === null) return fail("This guide isn't published.");

  const outcome = await insertFreeGuideVersion(
    guideId,
    baseVersion,
    "withdrawn",
    guide.latest,
    user.id
  );
  if (outcome === "conflict") return fail(STALE);
  if (outcome === "failed") return fail(FAILED);
  const cancelled = await cancelAnnouncement(guideId);
  await audit(user.id, "free_guide.unpublish", guideId, { version: baseVersion + 1 });
  revalidateGuides();
  return {
    ok: true,
    warning: cancelled
      ? undefined
      : "The guide is unpublished, but emails about it could not be stopped.",
  };
}

/** Delete a guide that isn't published, with its history, images and files. */
export async function removeFreeGuide(
  guideId: string,
  baseVersion: number
): Promise<FreeGuideResult> {
  const user = await requireAdmin();
  const guide = await loadCurrent(guideId, baseVersion);
  if ("ok" in guide) return guide;
  if (guide.status.live_version !== null) {
    return fail("Unpublish the guide before you delete it.");
  }
  await cancelAnnouncement(guideId);
  if (!(await deleteFreeGuide(guideId))) {
    return fail("Could not delete the guide. Try again in a moment.");
  }
  await audit(user.id, "free_guide.delete", guideId, { title: guide.latest.title });
  revalidateGuides();
  // Here rather than in the browser, where this page would first show a 404.
  redirect("/admin/settings/guides");
}

export type GuideUpload =
  | { ok: true; path: string; token: string }
  | { ok: false; error: string };

/** A one-time address to upload an image or a file to, so the bytes go
 * straight from the browser to Storage. */
export async function createGuideUploadUrl(
  guideId: string,
  upload:
    | { kind: "image"; type: string; size: number; width: number; height: number }
    | { kind: "file"; type: string; size: number }
): Promise<GuideUpload> {
  await requireAdmin();
  if (!uuid().safeParse(guideId).success) return fail("Invalid request");

  let path: string;
  if (upload.kind === "image") {
    if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(upload.type)) {
      return fail("Choose a PNG, JPEG or WebP image.");
    }
    if (!(upload.size > 0 && upload.size <= MAX_IMAGE_BYTES)) {
      return fail("Images must be 5 MB or smaller.");
    }
    path = `${guideId}/${crypto.randomUUID()}-${upload.width}x${upload.height}.${extensionForType(upload.type)}`;
    if (!parseGuideImageSrc(guideImageSrc(path), guideId)) {
      return fail("That image can't be used.");
    }
  } else {
    const problem = guideFileProblem(upload.type, upload.size);
    if (problem) return fail(problem);
    path = `${guideId}/${crypto.randomUUID()}.${examDocumentExtensionForType(upload.type)}`;
    if (!parseGuideFilePath(path)) return fail("Invalid request");
  }

  const admin = createAdminClient();
  const { data: guide } = await admin
    .from("free_guides")
    .select("id")
    .eq("id", guideId)
    .maybeSingle();
  if (!guide) return fail("This guide no longer exists.");

  const { data, error } = await admin.storage
    .from(upload.kind === "image" ? GUIDE_IMAGE_BUCKET : GUIDE_FILE_BUCKET)
    .createSignedUploadUrl(path);
  if (error || !data) return fail("Could not start the upload.");
  return { ok: true, path: data.path, token: data.token };
}
