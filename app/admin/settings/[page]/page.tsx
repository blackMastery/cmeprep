import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { ContentEditor } from "@/components/admin/content-editor";
import { Button } from "@/components/ui/button";
import { one } from "@/lib/admin/question-filters-core";
import {
  HISTORY_LIMIT,
  listContentVersions,
  loadContentVersion,
} from "@/lib/admin/site-content";
import { requireAdmin } from "@/lib/auth";
import { getContact, loadStoredContent } from "@/lib/site-content";
import {
  contentPage,
  isContentKey,
  placeholderValues,
  policyDate,
} from "@/lib/site-content-core";

export async function generateMetadata(
  props: PageProps<"/admin/settings/[page]">
): Promise<Metadata> {
  const { page } = await props.params;
  return { title: isContentKey(page) ? contentPage(page).title : "Settings" };
}

export default async function AdminSettingsEditorPage(
  props: PageProps<"/admin/settings/[page]">
) {
  await requireAdmin();
  const { page: key } = await props.params;
  if (!isContentKey(key)) notFound();

  // ?version=N opens an earlier version in the editor; saving restores it.
  const asked = one((await props.searchParams).version);
  const wanted = asked && /^\d{1,6}$/.test(asked) ? Number(asked) : null;

  const [current, versions, contact] = await Promise.all([
    loadStoredContent(key),
    listContentVersions(key),
    getContact(),
  ]);
  const older =
    wanted !== null && wanted !== current.version
      ? await loadContentVersion(key, wanted)
      : null;
  if (wanted !== null && wanted !== current.version && !older) notFound();

  const page = contentPage(key);
  const base = `/admin/settings/${key}`;
  const history = [
    ...versions.map((v) => ({
      version: v.version,
      label: `Version ${v.version}`,
      detail: `${policyDate(v.savedAt)}${v.savedBy ? `, ${v.savedBy}` : ""}`,
    })),
    { version: 0, label: "Original", detail: "The text built into the site" },
  ];
  const shown = older ? wanted : current.version;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:py-12">
      <Link
        href="/admin/settings"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Settings
      </Link>
      <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">
            {page.title}
          </h1>
          <p className="mt-1 text-muted-foreground">{page.summary}</p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <a href={page.path} target="_blank" rel="noopener noreferrer">
            View page
            <ExternalLink data-icon="inline-end" aria-hidden="true" />
          </a>
        </Button>
      </header>

      {page.section === "Policies" && (
        <p className="mb-6 rounded-xl border border-sun/60 bg-sun/15 px-4 py-3 text-sm">
          Saving sets &ldquo;Last updated&rdquo; to today. It does not email
          anyone, so if the change is important, tell your users yourself.
          {key === "terms" &&
            " The terms promise at least 14 days' notice of important changes."}
        </p>
      )}

      {older && (
        <p
          role="status"
          className="mb-6 rounded-xl border border-border bg-secondary/50 px-4 py-3 text-sm"
        >
          You are looking at{" "}
          {wanted === 0 ? "the original text" : `version ${wanted}`}. The site
          still shows the current one. Save to put this one back, or{" "}
          <Link href={base} className="underline underline-offset-2">
            return to the current version
          </Link>
          .
        </p>
      )}

      {/* Remounted when another version is loaded or a save lands, so the
          boxes always start from what the server sent. */}
      <ContentEditor
        key={`${key}:${current.version}:${shown}`}
        contentKey={key}
        groups={page.groups}
        baseVersion={current.version}
        saved={current.value}
        initial={older ?? current.value}
        placeholders={key === "contact" ? null : placeholderValues(contact)}
        variant={page.section === "Policies" ? "policy" : "page"}
      />

      <section className="mt-10" aria-labelledby="history">
        <h2 id="history" className="font-display text-lg font-semibold">
          Earlier versions
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Open one to read it or put it back.
          {versions.length === HISTORY_LIMIT &&
            ` The last ${HISTORY_LIMIT} are listed.`}
        </p>
        <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-card text-sm">
          {history.map((v) => (
            <li key={v.version} className="flex items-center gap-3 px-4 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="font-medium">{v.label}</span>{" "}
                <span className="text-muted-foreground">{v.detail}</span>
              </span>
              {v.version === current.version && (
                <span className="text-muted-foreground">On the site now</span>
              )}
              {v.version !== shown && (
                <Button variant="ghost" size="sm" asChild>
                  <Link
                    href={
                      v.version === current.version
                        ? base
                        : `${base}?version=${v.version}`
                    }
                    aria-label={`Open ${v.label.toLowerCase()}`}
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
