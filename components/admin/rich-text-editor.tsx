"use client";

import { useRef, useState } from "react";
import { Extension, type Editor } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import {
  Bold,
  Braces,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Quote,
  Redo2,
  Table as TableIcon,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import { GuideImageTool } from "@/components/admin/guide-image-tool";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  countForeignImages,
  guideImageExtension,
  linkHref,
  normalizePastedHeadings,
  RICH_TEXT_EXTENSIONS,
  tidyMarkdown,
} from "@/lib/rich-text-core";
import { PLACEHOLDERS, type PlaceholderValues } from "@/lib/site-content-core";
import { cn } from "@/lib/utils";

/** Tints {{placeholders}} so they read as something the site fills in. The
 * text itself is untouched: this only draws over it. */
const PlaceholderHighlight = Extension.create({
  name: "placeholderHighlight",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          decorations(state) {
            const found: Decoration[] = [];
            state.doc.descendants((node, pos) => {
              if (!node.isText || !node.text) return;
              for (const match of node.text.matchAll(/\{\{[^{}]*\}\}/g)) {
                const from = pos + match.index;
                found.push(
                  Decoration.inline(from, from + match[0].length, {
                    class: "rounded bg-accent px-1 text-primary",
                  })
                );
              }
            });
            return DecorationSet.create(state.doc, found);
          },
        },
      }),
    ];
  },
});

const EXTENSIONS = [...RICH_TEXT_EXTENSIONS, PlaceholderHighlight];

/** Where pasted or dropped pictures go: nowhere, and the admin is told. */
function reportSkippedImages(count: number) {
  if (count === 0) return;
  toast.warning(
    `${count} picture${count === 1 ? " was" : "s were"} left out. Add ${count === 1 ? "it" : "them"} with the image button.`
  );
}

const imageCount = (files: FileList | undefined) =>
  [...(files ?? [])].filter((file) => file.type.startsWith("image/")).length;

/**
 * Formatting editor for a Markdown field. `value` is read once, when it
 * mounts; after that the editor holds the text and reports it as Markdown.
 */
export default function RichTextEditor({
  id,
  value,
  disabled,
  invalid,
  placeholders,
  imagesFor,
  onChange,
}: {
  /** The visible label is `${id}-label` and the note under it `${id}-note`. */
  id: string;
  value: string;
  disabled: boolean;
  invalid: boolean;
  placeholders: PlaceholderValues | null;
  /** A free guide's id. Without it the text can't hold images. */
  imagesFor?: string;
  onChange: (markdown: string) => void;
}) {
  // The editor writes some Markdown differently (table spacing, escapes).
  // Undoing back to the start has to give the stored text itself, or the page
  // would claim unsaved changes when nothing differs.
  const start = useRef({ stored: value, written: "" });

  const [extensions] = useState(() =>
    imagesFor ? [...EXTENSIONS, guideImageExtension(imagesFor)] : EXTENSIONS
  );

  const editor = useEditor({
    extensions,
    content: value,
    contentType: "markdown",
    immediatelyRender: false,
    editable: !disabled,
    onCreate: ({ editor }) => {
      start.current.written = tidyMarkdown(editor.getMarkdown());
    },
    onUpdate: ({ editor }) => {
      const markdown = tidyMarkdown(editor.getMarkdown());
      const { stored, written } = start.current;
      onChange(markdown === written ? stored : markdown);
    },
    editorProps: {
      transformPastedHTML: (html) => {
        if (imagesFor) reportSkippedImages(countForeignImages(html));
        return normalizePastedHeadings(html);
      },
      handlePaste: (_, event) => {
        // A copied picture. Text from Word carries a picture of itself too,
        // so this is only for a paste with no text.
        const data = event.clipboardData;
        const count = imageCount(data?.files);
        if (!imagesFor || count === 0 || data?.types.includes("text/html")) {
          return false;
        }
        reportSkippedImages(count);
        return true;
      },
      handleDrop: (_, event) => {
        const count = imageCount(event.dataTransfer?.files);
        if (!imagesFor || count === 0) return false;
        event.preventDefault();
        reportSkippedImages(count);
        return true;
      },
      attributes: {
        id,
        role: "textbox",
        "aria-multiline": "true",
        "aria-labelledby": `${id}-label`,
        "aria-describedby": `${id}-note`,
        "aria-invalid": String(invalid),
        class:
          "markdown-body rich-text-input min-h-40 px-4 py-3 outline-none",
      },
    },
  });

  return (
    <div
      className={cn(
        "overflow-hidden rounded-lg border border-input bg-background focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50",
        invalid && "border-destructive",
        disabled && "opacity-50"
      )}
    >
      {editor ? (
        <>
          <Toolbar
            editor={editor}
            disabled={disabled}
            placeholders={placeholders}
            imagesFor={imagesFor}
          />
          <EditorContent
            editor={editor}
            className="max-h-[60svh] overflow-y-auto"
          />
        </>
      ) : (
        <div className="min-h-52" />
      )}
    </div>
  );
}

function Toolbar({
  editor,
  disabled,
  placeholders,
  imagesFor,
}: {
  editor: Editor;
  disabled: boolean;
  placeholders: PlaceholderValues | null;
  imagesFor?: string;
}) {
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      style: editor.isActive("heading", { level: 3 })
        ? "3"
        : editor.isActive("heading")
          ? "2"
          : "0",
      bold: editor.isActive("bold"),
      italic: editor.isActive("italic"),
      bullets: editor.isActive("bulletList"),
      numbers: editor.isActive("orderedList"),
      quote: editor.isActive("blockquote"),
      link: editor.isActive("link"),
      table: editor.isActive("table"),
      // A Markdown table always has a heading row, so it can't be deleted.
      headerRow: editor.isActive("tableHeader"),
      canUndo: editor.can().undo(),
      canRedo: editor.can().redo(),
    }),
  });

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      className="flex flex-wrap items-center gap-1 border-b border-border bg-secondary/40 p-1.5"
    >
      <select
        aria-label="Text style"
        disabled={disabled || state.table}
        value={state.style}
        onChange={(event) => {
          const chain = editor.chain().focus();
          if (event.target.value === "2") chain.setHeading({ level: 2 }).run();
          else if (event.target.value === "3") chain.setHeading({ level: 3 }).run();
          else chain.setParagraph().run();
        }}
        className="h-8 rounded-lg border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
      >
        <option value="0">Normal text</option>
        <option value="2">Heading</option>
        <option value="3">Small heading</option>
      </select>
      <Tool
        label="Bold"
        icon={Bold}
        active={state.bold}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleBold().run()}
      />
      <Tool
        label="Italic"
        icon={Italic}
        active={state.italic}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      />
      <LinkTool editor={editor} active={state.link} disabled={disabled} />
      {imagesFor && (
        <GuideImageTool
          editor={editor}
          guideId={imagesFor}
          disabled={disabled || state.table}
        />
      )}
      {/* Lists, quotes and tables can't go inside a Markdown table cell. */}
      <Tool
        label="Bulleted list"
        icon={List}
        active={state.bullets}
        disabled={disabled || state.table}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      />
      <Tool
        label="Numbered list"
        icon={ListOrdered}
        active={state.numbers}
        disabled={disabled || state.table}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
      />
      <Tool
        label="Quote"
        icon={Quote}
        active={state.quote}
        disabled={disabled || state.table}
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
      />
      {state.table ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="secondary" size="sm" disabled={disabled}>
              <TableIcon data-icon="inline-start" />
              Table
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-48">
            <DropdownMenuItem onSelect={() => editor.chain().focus().addRowAfter().run()}>
              Add row below
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => editor.chain().focus().addColumnAfter().run()}>
              Add column to the right
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={state.headerRow}
              onSelect={() => editor.chain().focus().deleteRow().run()}
            >
              Delete row
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => editor.chain().focus().deleteColumn().run()}>
              Delete column
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => editor.chain().focus().deleteTable().run()}>
              Delete table
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <Tool
          label="Insert table"
          icon={TableIcon}
          disabled={disabled}
          onClick={() =>
            editor
              .chain()
              .focus()
              .insertTable({ rows: 3, cols: 2, withHeaderRow: true })
              .run()
          }
        />
      )}
      {placeholders && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" size="sm" disabled={disabled}>
              <Braces data-icon="inline-start" />
              Insert detail
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-72">
            {Object.entries(PLACEHOLDERS).map(([name, label]) => (
              <DropdownMenuItem
                key={name}
                // insertContent would read a string as Markdown; a text node
                // goes in exactly as written.
                onSelect={() =>
                  editor
                    .chain()
                    .focus()
                    .insertContent({ type: "text", text: `{{${name}}}` })
                    .run()
                }
              >
                <span>
                  {label}
                  <span className="block text-xs text-muted-foreground">
                    {placeholders[name as keyof PlaceholderValues]}
                  </span>
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <div className="ml-auto flex gap-1">
        <Tool
          label="Undo"
          icon={Undo2}
          disabled={disabled || !state.canUndo}
          onClick={() => editor.chain().focus().undo().run()}
        />
        <Tool
          label="Redo"
          icon={Redo2}
          disabled={disabled || !state.canRedo}
          onClick={() => editor.chain().focus().redo().run()}
        />
      </div>
    </div>
  );
}

function Tool({
  label,
  icon: Icon,
  active,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "children"> & {
  label: string;
  icon: React.ComponentType;
  /** Omit for a button that does something once, such as Undo. */
  active?: boolean;
}) {
  return (
    <Button
      type="button"
      variant={active ? "secondary" : "ghost"}
      size="icon-sm"
      aria-label={label}
      aria-pressed={active}
      title={label}
      {...props}
    >
      <Icon />
    </Button>
  );
}

function LinkTool({
  editor,
  active,
  disabled,
}: {
  editor: Editor;
  active: boolean;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [address, setAddress] = useState("");
  const [error, setError] = useState(false);

  function apply() {
    const href = linkHref(address);
    if (!href) {
      setError(true);
      return;
    }
    const chain = editor.chain().focus();
    if (active) chain.extendMarkRange("link").setLink({ href }).run();
    else if (editor.state.selection.empty) {
      // Nothing selected: the address becomes the text.
      chain
        .insertContent({
          type: "text",
          text: address.trim(),
          marks: [{ type: "link", attrs: { href } }],
        })
        .run();
    } else chain.setLink({ href }).run();
    setOpen(false);
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setAddress(editor.getAttributes("link").href ?? "");
          setError(false);
        }
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant={active ? "secondary" : "ghost"}
          size="icon-sm"
          aria-label="Link"
          title="Link"
          disabled={disabled}
        >
          <LinkIcon />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-80 space-y-3"
        // The text keeps the focus, so typing can go straight on.
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          editor.commands.focus();
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="rich-text-link">Link to</Label>
          <Input
            id="rich-text-link"
            value={address}
            onChange={(event) => {
              setAddress(event.target.value);
              setError(false);
            }}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              apply();
            }}
            aria-invalid={error || undefined}
            aria-describedby="rich-text-link-note"
          />
          <p
            id="rich-text-link-note"
            className={cn("text-xs", error ? "text-destructive" : "text-muted-foreground")}
          >
            {error
              ? "Enter a web address, an email address or a page like /refunds."
              : "A web address, an email address or a page like /refunds."}
          </p>
        </div>
        <div className="flex gap-2">
          <Button type="button" size="sm" onClick={apply}>
            {active ? "Change link" : "Add link"}
          </Button>
          {active && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                editor.chain().focus().extendMarkRange("link").unsetLink().run();
                setOpen(false);
              }}
            >
              Remove link
            </Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
