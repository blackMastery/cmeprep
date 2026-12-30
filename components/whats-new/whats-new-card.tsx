"use client";

import Link from "next/link";
import { ArrowRight, Sparkles, X } from "lucide-react";
import { useWhatsNew } from "@/components/whats-new/whats-new-provider";
import { FEATURES } from "@/lib/whats-new-core";

/** Dashboard card listing the new features this person hasn't opened yet. */
export function WhatsNewCard() {
  const { unseen, dismissAll } = useWhatsNew();
  const features = FEATURES.filter((f) => unseen.includes(f.key));
  if (features.length === 0) return null;

  return (
    <section
      aria-labelledby="whats-new"
      className="mb-6 rounded-xl border border-primary/25 bg-accent/50 px-4 py-3"
    >
      <div className="flex items-center gap-2">
        <Sparkles className="size-4 shrink-0 text-primary" aria-hidden />
        <h2 id="whats-new" className="flex-1 text-sm font-semibold">
          What&rsquo;s new
        </h2>
        <button
          type="button"
          onClick={dismissAll}
          aria-label="Dismiss what's new"
          className="rounded-sm p-1 text-muted-foreground hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <ul className="mt-1 grid gap-x-6 sm:grid-cols-2">
        {features.map(({ key, title, description, href }) => (
          <li key={key}>
            <Link
              href={href}
              className="-mx-2 flex h-full items-center gap-2 rounded-lg px-2 py-2 text-sm transition-colors hover:bg-muted/60"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{title}</span>
                <span className="block text-xs text-muted-foreground">
                  {description}
                </span>
              </span>
              <ArrowRight
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
