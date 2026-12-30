import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { FreeGuideEditor } from "@/components/admin/free-guide-editor";
import { Button } from "@/components/ui/button";
import {
  FREE_GUIDE_HISTORY_LIMIT,
  listFreeGuideVersions,
  loadFreeGuideForEditing,
  loadFreeGuideVersion,
} from "@/lib/admin/free-guides";
import { one } from "@/lib/admin/question-filters-core";
import { requireAdmin } from "@/lib/auth";
import { guideDate, guideIsStale, type GuideState } from "@/lib/exam-guides-core";
import { listGuideExams } from "@/lib/free-guides";
import { freeGuidePath } from "@/lib/free-guides-core";
import { getSiteContent } from "@/lib/site-content";
import { policyDate } from "@/lib/site-content-core";
import { uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Free guide" };

const STATE_LABEL: Record<GuideState, string> = {
  draft: "Draft",
  published: "Published",
  withdrawn: "Unpublished",
};

export default async function AdminFreeGuidePage(
  props: PageProps<"/admin/settings/guides/[id]">
) {
  await requireAdmin();
  const { id } = await props.params;
  if (!uuid().safeParse(id).success) notFound();
  const guide = await loadFreeGuideForEditing(id);
  if (!guide) notFound();
  const { status, latest } = guide;

  // ?version=N opens an earlier version in the editor.
  const asked = one((await props.searchParams).version);
  const wanted = asked && /^[1-9]\d{0,5}$/.test(asked) ? Number(asked) : null;
  const opensOlder = wanted !== null && wanted !== status.latest_version;

  const [versions, exams, notice, older] = await Promise.all([
    listFreeGuideVersions(id),
    listGuideExams(),
    getSiteContent("freeGuideNotice"),
    opensOlder ? loadFreeGuideVersion(id, wanted) : null,
  ]);
  if (opensOlder && !older) notFound();

  const base = `/admin/settings/guides/${id}`;
  const shown = opensOlder ? wanted : status.latest_version;
  const isLive = status.live_version !== null;
  const now = new Date();

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:py-12">
      <Link
        href="/admin/settings/guides"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Free guides
      </Link>
      <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-semibold tracking-tight wrap-break-word">
            {latest.title}
          </h1>
          <p className="mt-1 text-muted-foreground">
            {!isLive
              ? "Students can't see this guide."
              : status.live_version === status.latest_version
                ? "Published. Anyone who signs in can read it."
                : "Published, with newer changes that students can't see yet."}
          </p>
        </div>
        {isLive && (
          <Button variant="outline" size="sm" asChild>
            <a
              href={freeGuidePath(status.slug)}
              target="_blank"
              rel="noopener noreferrer"
            >
              View published guide
              <ExternalLink data-icon="inline-end" aria-hidden="true" />
            </a>
          </Button>
        )}
      </header>

      {isLive && status.live_checked_on && guideIsStale(status.live_checked_on, now) && (
        <p className="mb-6 rounded-xl border border-sun/60 bg-sun/15 px-4 py-3 text-sm">
          The published facts were last checked on{" "}
          {guideDate(status.live_checked_on)}. Check them, then change the date
          and publish.
        </p>
      )}

      {opensOlder && (
        <p
          role="status"
          className="mb-6 rounded-xl border border-border bg-secondary/50 px-4 py-3 text-sm"
        >
          You are looking at version {wanted}. Save or publish it to make it the
          newest one, or{" "}
          <Link href={base} className="underline underline-offset-2">
            return to the latest version
          </Link>
          .
        </p>
      )}

      {/* Remounted when another version is loaded or a save lands, so the boxes
          always start from what the server sent. The address is saved without
          a new version, so it counts too. */}
      <FreeGuideEditor
        key={`${status.latest_version}:${shown}:${status.slug}`}
        guideId={id}
        baseVersion={status.latest_version}
        saved={latest}
        initial={older ?? latest}
        savedSlug={status.slug}
        slugFixed={status.first_published_at !== null}
        isLive={isLive}
        latestIsLive={status.live_version === status.latest_version}
        announcement={
          status.announced_at
            ? { state: "sent", at: status.announced_at }
            : status.announce_at
              ? { state: "waiting", at: status.announce_at }
              : { state: "none" }
        }
        exams={exams}
        notice={notice}
        today={now.toISOString()}
      />

      <section className="mt-10" aria-labelledby="history">
        <h2 id="history" className="font-display text-lg font-semibold">
          Earlier versions
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Open one to read it or bring it back.
          {versions.length === FREE_GUIDE_HISTORY_LIMIT &&
            ` The last ${FREE_GUIDE_HISTORY_LIMIT} are listed.`}
        </p>
        <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-card text-sm">
          {versions.map((v) => (
            <li key={v.version} className="flex items-center gap-3 px-4 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="font-medium">Version {v.version}</span>{" "}
                <span className="text-muted-foreground">
                  {STATE_LABEL[v.state]}, {policyDate(v.savedAt)}
                  {v.savedBy ? `, ${v.savedBy}` : ""}
                </span>
              </span>
              {v.version === status.live_version && (
                <span className="text-muted-foreground">Students see this</span>
              )}
              {v.version !== shown && (
                <Button variant="ghost" size="sm" asChild>
                  <Link
                    href={
                      v.version === status.latest_version
                        ? base
                        : `${base}?version=${v.version}`
                    }
                    aria-label={`Open version ${v.version}`}
                  >
                    Open
                  </Link>
                </Button>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
