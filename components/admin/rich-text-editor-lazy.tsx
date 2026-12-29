"use client";

import dynamic from "next/dynamic";

/** The formatting editor is large, so it loads only where a page shows one. */
export const LazyRichTextEditor = dynamic(
  () => import("@/components/admin/rich-text-editor"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-52 items-center justify-center rounded-lg border border-input text-sm text-muted-foreground">
        Loading the editor…
      </div>
    ),
  }
);
