import "server-only";

import { enqueueEmails } from "@/lib/email";
import { dedupeKey } from "@/lib/email-core";
import { guideTableMissing } from "@/lib/exam-guides";
import { fetchAllRows } from "@/lib/fetch-all";
import { ANNOUNCE_DELAY_MS, guideAudience, type GuideReader } from "@/lib/free-guides-core";
import { createAdminClient } from "@/lib/supabase/admin";
import type { FreeGuideStatusRow } from "@/lib/supabase/types";

/**
 * The optional "new guide" email. Publishing only sets a time; the
 * five-minute email job queues the messages once it has passed, so an
 * unpublish in between means nobody is emailed.
 */

type AdminClient = ReturnType<typeof createAdminClient>;

/** Returns false if it could not be scheduled. A guide is announced once. */
export async function scheduleAnnouncement(guideId: string): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from("free_guides")
    .update({ announce_at: new Date(Date.now() + ANNOUNCE_DELAY_MS).toISOString() })
    .eq("id", guideId)
    .is("announced_at", null)
    .select("id");
  if (error) console.error("guide_announcement_schedule_failed", { guideId, error });
  return !error && data.length > 0;
}

/** Stop an announcement: the ones not queued yet, and any not sent yet. */
export async function cancelAnnouncement(guideId: string): Promise<boolean> {
  const admin = createAdminClient();
  const { error } = await admin
    .from("free_guides")
    .update({ announce_at: null })
    .eq("id", guideId);
  const { error: queueError } = await admin
    .from("email_outbox")
    .update({
      status: "skipped",
      skip_reason: "guide_unpublished",
      updated_at: new Date().toISOString(),
    })
    .eq("template", "guide_published")
    .eq("status", "queued")
    .eq("payload->>guideId", guideId);
  if (error || queueError) {
    console.error("guide_announcement_cancel_failed", { guideId, error, queueError });
    return false;
  }
  return true;
}

/** Queue every announcement that is due. Safe to repeat: the dedupe key allows
 * one email per person per guide. */
export async function queueDueAnnouncements(): Promise<number> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("free_guide_status")
    .select("*")
    .lte("announce_at", new Date().toISOString())
    .is("announced_at", null)
    .order("announce_at")
    .limit(5);
  if (error) {
    if (guideTableMissing(error)) return 0;
    throw new Error(`free_guide_status: ${error.message}`);
  }
  let queued = 0;
  for (const guide of data) queued += await queueOne(admin, guide);
  return queued;
}

async function queueOne(
  admin: AdminClient,
  guide: FreeGuideStatusRow
): Promise<number> {
  const guideId = guide.guide_id;
  if (guide.live_version === null) {
    await cancelAnnouncement(guideId);
    return 0;
  }
  const readers = await optedInReaders(admin, guide.live_exam_id);
  const userIds = guideAudience(readers, guide.live_exam_id);

  let examName: string | null = null;
  if (guide.live_exam_id) {
    const { data } = await admin
      .from("exams")
      .select("name")
      .eq("id", guide.live_exam_id)
      .is("org_id", null)
      // An exam that isn't for sale is never named to everyone.
      .eq("is_active", true)
      .maybeSingle();
    examName = data?.name ?? null;
  }

  const written = await enqueueEmails(
    admin,
    userIds.map((userId) => ({
      userId,
      template: "guide_published" as const,
      payload: {
        guideId,
        slug: guide.slug,
        title: guide.live_title ?? "",
        summary: guide.live_summary ?? "",
        examName,
      },
      dedupeKey: dedupeKey.guidePublished(guideId, userId),
    })),
    { sendNow: false }
  );

  // enqueueEmails logs a failed chunk and carries on, so count the rows. Short
  // means the next run tries again.
  const { count, error } = await admin
    .from("email_outbox")
    .select("id", { count: "exact", head: true })
    .eq("template", "guide_published")
    .eq("payload->>guideId", guideId);
  if (error || (count ?? 0) < userIds.length) {
    console.error("guide_announcement_incomplete", { guideId, count, error });
    return written;
  }

  const { data: marked, error: markError } = await admin
    .from("free_guides")
    .update({ announced_at: new Date().toISOString() })
    .eq("id", guideId)
    .not("announce_at", "is", null)
    .select("id");
  // Unpublished while this was queueing: take back what was just added.
  if (!markError && marked.length === 0) await cancelAnnouncement(guideId);
  return written;
}

const IN_CHUNK = 200;

type ReadError = { message: string };

async function all<T>(
  what: string,
  page: (
    from: number,
    to: number
  ) => PromiseLike<{ data: T[] | null; error: ReadError | null }>
): Promise<T[]> {
  const { data, error } = await fetchAllRows(page);
  // A partial list would mark the guide announced with people missed out.
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
}

/** Everyone who asked for these emails, and whether they have had the exam. */
async function optedInReaders(
  admin: AdminClient,
  examId: string | null
): Promise<GuideReader[]> {
  const optedIn = await all("notification_preferences", (from, to) =>
    admin
      .from("notification_preferences")
      .select("user_id")
      .eq("new_guides", true)
      .order("user_id")
      .range(from, to)
  );
  const orgIds = examId
    ? new Set(
        (
          await all("org_subscriptions", (from, to) =>
            admin
              .from("org_subscriptions")
              .select("id, org_id")
              .or(`exam_id.eq.${examId},exam_id.is.null`)
              .order("id")
              .range(from, to)
          )
        ).map((s) => s.org_id)
      )
    : new Set<string>();

  const readers: GuideReader[] = [];
  for (let i = 0; i < optedIn.length; i += IN_CHUNK) {
    const ids = optedIn.slice(i, i + IN_CHUNK).map((p) => p.user_id);
    const [profiles, subscriptions, members] = await Promise.all([
      all("profiles", (from, to) =>
        admin
          .from("profiles")
          .select("id, role, banned_at")
          .in("id", ids)
          .order("id")
          .range(from, to)
      ),
      examId
        ? // Any status: past students of the exam are included.
          all("subscriptions", (from, to) =>
            admin
              .from("subscriptions")
              .select("id, user_id")
              .in("user_id", ids)
              .or(`exam_id.eq.${examId},exam_id.is.null`)
              .order("id")
              .range(from, to)
          )
        : [],
      orgIds.size > 0
        ? all("org_members", (from, to) =>
            admin
              .from("org_members")
              .select("user_id, org_id")
              .in("user_id", ids)
              .order("user_id")
              .range(from, to)
          )
        : [],
    ]);
    const had = new Set([
      ...subscriptions.map((s) => s.user_id),
      ...members.filter((m) => orgIds.has(m.org_id)).map((m) => m.user_id),
    ]);
    for (const p of profiles) {
      readers.push({
        id: p.id,
        role: p.role,
        banned: p.banned_at !== null,
        hadExam: had.has(p.id),
      });
    }
  }
  return readers;
}
