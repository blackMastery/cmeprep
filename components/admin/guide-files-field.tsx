"use client";

import { useRef, useState } from "react";
import { ArrowUp, FileUp, Loader2, X } from "lucide-react";
import { createGuideUploadUrl } from "@/app/admin/settings/guides/actions";
import { Button } from "@/components/ui/button";
import { documentKindLabel, formatFileSize } from "@/lib/exam-documents-core";
import {
  FREE_GUIDE_LIMITS,
  guideFileProblem,
  type GuideFile,
} from "@/lib/free-guides-core";
import { examDocumentContentType, GUIDE_FILE_BUCKET, GUIDE_FILE_RULES } from "@/lib/storage";
import { createClient } from "@/lib/supabase/client";

/** The downloads at the end of a free guide. Removing one only takes it out of
 * this version: an earlier version may still list it. */
export function GuideFilesField({
  guideId,
  files,
  disabled,
  onAdd,
  onChange,
}: {
  guideId: string;
  files: GuideFile[];
  disabled: boolean;
  /** Apart from onChange, because an upload can finish after other edits. */
  onAdd: (file: GuideFile) => void;
  onChange: (files: GuideFile[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const full = files.length >= FREE_GUIDE_LIMITS.files;

  async function add(file: File) {
    setError(null);
    // Browsers often report no type for Office files.
    const type = examDocumentContentType(file) ?? "";
    const problem = guideFileProblem(type, file.size);
    if (problem) return setError(problem);
    setBusy(true);
    try {
      const signed = await createGuideUploadUrl(guideId, {
        kind: "file",
        type,
        size: file.size,
      });
      if (!signed.ok) return setError(signed.error);
      // Storage takes the type from the File itself, so it has to be right there.
      const body = file.type === type ? file : new File([file], file.name, { type });
      const { error: uploadError } = await createClient()
        .storage.from(GUIDE_FILE_BUCKET)
        .uploadToSignedUrl(signed.path, signed.token, body);
      if (uploadError) return setError("Upload failed. Try again.");
      onAdd({ path: signed.path, name: file.name, size: file.size, type });
    } catch {
      setError("Upload failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      {files.length > 0 && (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {files.map((file, i) => (
            <li key={file.path} className="flex items-center gap-2 px-3 py-2">
              <span className="min-w-0 flex-1 text-sm">
                <span className="block wrap-break-word">{file.name}</span>
                <span className="block text-xs text-muted-foreground">
                  {documentKindLabel(file.type)} · {formatFileSize(file.size)}
                </span>
              </span>
              {i > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={disabled}
                  aria-label={`Move ${file.name} up`}
                  title="Move up"
                  onClick={() =>
                    onChange([
                      ...files.slice(0, i - 1),
                      file,
                      files[i - 1],
                      ...files.slice(i + 1),
                    ])
                  }
                >
                  <ArrowUp />
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={disabled}
                aria-label={`Remove ${file.name}`}
                title="Remove"
                onClick={() => onChange(files.filter((f) => f.path !== file.path))}
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Button
        type="button"
        variant="outline-muted"
        disabled={disabled || busy || full}
        aria-busy={busy}
        onClick={() => inputRef.current?.click()}
      >
        {busy ? (
          <Loader2 className="animate-spin" data-icon="inline-start" />
        ) : (
          <FileUp data-icon="inline-start" />
        )}
        {busy ? "Uploading…" : "Add a file"}
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept={GUIDE_FILE_RULES.accept}
        className="hidden"
        aria-label="File to add"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Lets the same file be chosen again after a failure.
          event.target.value = "";
          if (file) void add(file);
        }}
      />
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
