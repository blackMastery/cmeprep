import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { GuideEditor } from "@/components/admin/guide-editor";
import { Button } from "@/components/ui/button";
import {
  GUIDE_HISTORY_LIMIT,
  listGuideVersions,
  loadGuideForEditing,
  loadGuideVersion,
} from "@/lib/admin/exam-guides";
import { one } from "@/lib/admin/question-filters-core";
import { requireAdmin } from "@/lib/auth";
import {
  guideDate,
  guideIsStale,
  guidePath,
  type GuideState,
} from "@/lib/exam-guides-core";
import { getSiteContent } from "@/lib/site-content";
import { policyDate } from "@/lib/site-content-core";
import { createAdminClient } from "@/lib/supabase/admin";
import { uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Exam guide" };

const STATE_LABEL: Record<GuideState, string> = {
  draft: "Draft",
  published: "Published",
  withdrawn: "Unpublished",
};

export default async function AdminExamGuidePage(
  props: PageProps<"/admin/exams/[id]/guide">
) {
  await requireAdmin();
  const { id } = await props.params;
  if (!uuid().safeParse(id).success) notFound();
  const { data: exam } = await createAdminClient()
    .from("exams")
    .select("id, name, is_active")
    .eq("id", id)
    .maybeSingle();
  if (!exam) notFound();

  // ?version=N opens an earlier version in the editor.
  const asked = one((await props.searchParams).version);
  const wanted = asked && /^[1-9]\d{0,5}$/.test(asked) ? Number(asked) : null;

  const [{ ready, latest, live }, versions, notice] = await Promise.all([
    loadGuideForEditing(exam.id),
    listGuideVersions(exam.id),
    getSiteContent("guideNotice"),
  ]);
  const older =
    wanted !== null && wanted !== latest.version
      ? await loadGuideVersion(exam.id, wanted)
      : null;
  if (wanted !== null && wanted !== latest.version && !older) notFound();

  const base = `/admin/exams/${exam.id}/guide`;
  const shown = older ? wanted : latest.version;
  const liveIsStale =
    live !== null && guideIsStale(live.content.checkedOn, new Date());

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:py-12">
      <Link
        href={`/admin/exams/${exam.id}`}
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {exam.name}
      </Link>
      <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">
            Exam guide
          </h1>
          <p className="mt-1 text-muted-foreground">
            {live === null
              ? "Students don't see a guide for this exam yet."
              : live.version === latest.version
                ? "Published. Students with paid access can read it."
                : "Published, with newer changes that students can't see yet."}
          </p>
        </div>
        {/* The student page hides an exam that isn't for sale, even from admins. */}
        {live && exam.is_active && (
          <Button variant="outline" size="sm" asChild>
            <a href={guidePath(exam.id)} target="_blank" rel="noopener noreferrer">
              View published guide
              <ExternalLink data-icon="inline-end" aria-hidden="true" />
            </a>
          </Button>
        )}
      </header>

      {!ready && (
        <p
          role="alert"
          className="mb-6 rounded-xl border border-sun/60 bg-sun/15 px-4 py-3 text-sm"
        >
          Guides can&apos;t be saved yet, because the database hasn&apos;t been
          updated for them.
        </p>
      )}

      {liveIsStale && (
        <p className="mb-6 rounded-xl border border-sun/60 bg-sun/15 px-4 py-3 text-sm">
          The published facts were last checked on{" "}
          {guideDate(live.content.checkedOn)}. Check the fees, dates and links,
          then change the date and publish.
          {live.version !== latest.version && (
            <>
              {" "}
              To leave your draft out,{" "}
              <Link
                href={`${base}?version=${live.version}`}
                className="underline underline-offset-2"
              >
                open the published version
              </Link>{" "}
              and publish that with the new date.
            </>
          )}
        </p>
      )}

      {older && (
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

      {/* Remounted when another version is loaded or a save lands, so the
          boxes always start from what the server sent. */}
      <GuideEditor
        key={`${latest.version}:${shown}`}
        examId={exam.id}
        examName={exam.name}
        baseVersion={latest.version}
        saved={latest.content}
        initial={older ?? latest.content}
        latestIsLive={live?.version === latest.version}
        isPublished={live !== null}
        ready={ready}
        notice={notice}
      />

      {versions.length > 0 && (
        <section className="mt-10" aria-labelledby="history">
          <h2 id="history" className="font-display text-lg font-semibold">
            Earlier versions
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Open one to read it or bring it back.
            {versions.length === GUIDE_HISTORY_LIMIT &&
              ` The last ${GUIDE_HISTORY_LIMIT} are listed.`}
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
                {v.version === live?.version && (
                  <span className="text-muted-foreground">Students see this</span>
                )}
                {v.version !== shown && (
                  <Button variant="ghost" size="sm" asChild>
                    <Link
                      href={
                        v.version === latest.version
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
      )}
    </div>
  );
}
