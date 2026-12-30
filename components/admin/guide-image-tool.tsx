"use client";

import { useRef, useState } from "react";
import type { Editor } from "@tiptap/core";
import { ImagePlus } from "lucide-react";
import { createGuideUploadUrl } from "@/app/admin/settings/guides/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cleanAlt, FREE_GUIDE_LIMITS } from "@/lib/free-guides-core";
import {
  ALLOWED_IMAGE_TYPES,
  GUIDE_IMAGE_BUCKET,
  guideImageSrc,
  MAX_IMAGE_BYTES,
} from "@/lib/storage";
import { createClient } from "@/lib/supabase/client";

async function upload(guideId: string, file: File): Promise<{ src: string } | { error: string }> {
  // Checked again on the server; here it saves a wait.
  if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return { error: "Choose a PNG, JPEG or WebP image." };
  }
  if (file.size > MAX_IMAGE_BYTES) return { error: "Images must be 5 MB or smaller." };
  let size: { width: number; height: number };
  try {
    const bitmap = await createImageBitmap(file);
    size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
  } catch {
    return { error: "That image can't be opened. Try another." };
  }
  try {
    const signed = await createGuideUploadUrl(guideId, {
      kind: "image",
      type: file.type,
      size: file.size,
      ...size,
    });
    if (!signed.ok) return { error: signed.error };
    const { error } = await createClient()
      .storage.from(GUIDE_IMAGE_BUCKET)
      .uploadToSignedUrl(signed.path, signed.token, file);
    return error ? { error: "Upload failed. Try again." } : { src: guideImageSrc(signed.path) };
  } catch {
    return { error: "Upload failed. Try again." };
  }
}

/** Toolbar button that uploads an image and puts it at the cursor. */
export function GuideImageTool({
  editor,
  guideId,
  disabled,
}: {
  editor: Editor;
  guideId: string;
  disabled: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [alt, setAlt] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function add() {
    const file = fileRef.current?.files?.[0];
    const description = cleanAlt(alt);
    if (!file) return setError("Choose an image.");
    if (!description) return setError("Describe the image.");
    setBusy(true);
    setError(null);
    const result = await upload(guideId, file);
    setBusy(false);
    if ("error" in result) return setError(result.error);
    editor
      .chain()
      .focus()
      // With a line after it for the cursor. On its own the new image would
      // stay selected, and the next key typed would replace it.
      .insertContent([
        { type: "image", attrs: { src: result.src, alt: description } },
        { type: "paragraph" },
      ])
      .run();
    setOpen(false);
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        // Closing mid-upload would hide a failure.
        if (busy) return;
        setAlt("");
        setError(null);
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Add image"
          title="Add image"
          disabled={disabled}
        >
          <ImagePlus />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-80 space-y-3"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          editor.commands.focus();
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="guide-image-file">Image</Label>
          <Input
            ref={fileRef}
            id="guide-image-file"
            type="file"
            accept={ALLOWED_IMAGE_TYPES.join(",")}
            disabled={busy}
            onChange={() => setError(null)}
          />
          <p className="text-xs text-muted-foreground">PNG, JPEG or WebP, up to 5 MB.</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="guide-image-alt">Description</Label>
          <Input
            id="guide-image-alt"
            value={alt}
            maxLength={FREE_GUIDE_LIMITS.alt}
            disabled={busy}
            aria-describedby="guide-image-note"
            onChange={(event) => {
              setAlt(event.target.value);
              setError(null);
            }}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              void add();
            }}
          />
          <p id="guide-image-note" className="text-xs text-muted-foreground">
            What the image shows, for readers who can&apos;t see it.
          </p>
        </div>
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
        <Button type="button" size="sm" disabled={busy} aria-busy={busy} onClick={() => void add()}>
          {busy ? "Uploading…" : "Add image"}
        </Button>
      </PopoverContent>
    </Popover>
  );
}
