import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { lastSavedByPage } from "@/lib/admin/site-content";
import { requireAdmin } from "@/lib/auth";
import {
  CONTENT_KEYS,
  contentPage,
  policyDate,
  type ContentPage,
} from "@/lib/site-content-core";

export const metadata: Metadata = { title: "Settings" };

const SECTIONS: ContentPage["section"][] = ["General", "Guides", "Pages", "Policies"];

export default async function AdminSettingsPage() {
  await requireAdmin();
  const saved = await lastSavedByPage(CONTENT_KEYS);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:py-12">
      <header className="mb-8">
        <h1 className="font-display text-3xl font-semibold tracking-tight">
          Settings
        </h1>
        <p className="mt-1 text-muted-foreground">
          Write free guides, and edit your contact details, policies and the text on
          the public pages.
        </p>
      </header>

      <div className="space-y-8">
        {SECTIONS.map((section) => (
          <section key={section} aria-labelledby={`settings-${section}`}>
            <h2
              id={`settings-${section}`}
              className="mb-3 font-display text-lg font-semibold"
            >
              {section}
            </h2>
            <ul className="divide-y divide-border rounded-xl border border-border bg-card">
              {section === "Guides" && (
                <li>
                  <Link
                    href="/admin/settings/guides"
                    className="flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-secondary/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">Free guides</span>
                      <span className="block text-sm text-muted-foreground">
                        Guides that anyone who signs in can read.
                      </span>
                    </span>
                    <ChevronRight
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              )}
              {CONTENT_KEYS.filter(
                (key) => contentPage(key).section === section
              ).map((key) => {
                const page = contentPage(key);
                const at = saved.get(key);
                return (
                  <li key={key}>
                    <Link
                      href={`/admin/settings/${key}`}
                      className="flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-secondary/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{page.title}</span>
                        <span className="block text-sm text-muted-foreground">
                          {page.summary}
                        </span>
                      </span>
                      {at && (
                        <span className="hidden shrink-0 text-sm text-muted-foreground sm:block">
                          Updated {policyDate(at)}
                        </span>
                      )}
                      <ChevronRight
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
