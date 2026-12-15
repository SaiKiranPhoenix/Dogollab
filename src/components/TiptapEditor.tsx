"use client";

import Underline from "@tiptap/extension-underline";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  Heading1,
  Heading2,
  Italic,
  List,
  ListOrdered,
  Underline as UnderlineIcon,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { countTextStats } from "@/lib/format";

interface TiptapEditorProps {
  documentId: string;
  content: string;
  editable: boolean;
  onChange: (html: string) => void;
  onStatsChange?: (stats: { words: number; chars: number }) => void;
}

interface ToolbarButtonProps {
  label: string;
  tooltip: string;
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

function ToolbarButton({
  label,
  tooltip,
  active,
  disabled = false,
  onClick,
  children,
}: ToolbarButtonProps) {
  return (
    <button
      type="button"
      title={tooltip}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-sm transition-colors duration-150 ${
        active
          ? "bg-[#625efd]/12 text-[#625efd]"
          : "text-[#6B7280] hover:bg-neutral-100 hover:text-[#111827]"
      } disabled:cursor-not-allowed disabled:opacity-40`}
    >
      {children}
    </button>
  );
}

export function TiptapEditor({
  documentId,
  content,
  editable,
  onChange,
  onStatsChange,
}: TiptapEditorProps) {
  const onChangeRef = useRef(onChange);
  const onStatsRef = useRef(onStatsChange);
  const suppressUpdateRef = useRef(false);
  const lastDocIdRef = useRef(documentId);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    onStatsRef.current = onStatsChange;
  }, [onStatsChange]);

  const editor = useEditor({
    extensions: [StarterKit, Underline],
    content,
    editable,
    immediatelyRender: false,
    onCreate: ({ editor: currentEditor }) => {
      onStatsRef.current?.(countTextStats(currentEditor.getText()));
    },
    onUpdate: ({ editor: currentEditor }) => {
      onStatsRef.current?.(countTextStats(currentEditor.getText()));
      if (suppressUpdateRef.current) {
        return;
      }
      onChangeRef.current(currentEditor.getHTML());
    },
  });

  useEffect(() => {
    if (!editor) {
      return;
    }
    editor.setEditable(editable);
  }, [editor, editable]);

  useEffect(() => {
    if (!editor) {
      return;
    }
    const docChanged = lastDocIdRef.current !== documentId;
    if (docChanged || (!editor.isFocused && content !== editor.getHTML())) {
      lastDocIdRef.current = documentId;
      suppressUpdateRef.current = true;
      editor.commands.setContent(content || "<p></p>", { emitUpdate: false });
      suppressUpdateRef.current = false;
      onStatsRef.current?.(countTextStats(editor.getText()));
    }
  }, [editor, documentId, content]);

  if (!editor) {
    return (
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-10">
        <div className="h-6 w-48 animate-pulse rounded bg-neutral-100" />
        <div className="mt-4 h-4 w-full animate-pulse rounded bg-neutral-100" />
        <div className="mt-2 h-4 w-3/4 animate-pulse rounded bg-neutral-100" />
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
      {editable && (
        <div
          role="toolbar"
          aria-label="Formatting toolbar"
          className="flex flex-wrap items-center gap-1 border-b border-[#E5E7EB] bg-[#FAFAFA]/90 px-4 py-2"
        >
          <div className="flex items-center gap-0.5" role="group" aria-label="Text style">
            <ToolbarButton
              label="Bold"
              tooltip="Bold (⌘B)"
              active={editor.isActive("bold")}
              onClick={() => editor.chain().focus().toggleBold().run()}
            >
              <Bold className="h-4 w-4" />
            </ToolbarButton>

            <ToolbarButton
              label="Italic"
              tooltip="Italic (⌘I)"
              active={editor.isActive("italic")}
              onClick={() => editor.chain().focus().toggleItalic().run()}
            >
              <Italic className="h-4 w-4" />
            </ToolbarButton>

            <ToolbarButton
              label="Underline"
              tooltip="Underline (⌘U)"
              active={editor.isActive("underline")}
              onClick={() => editor.chain().focus().toggleUnderline().run()}
            >
              <UnderlineIcon className="h-4 w-4" />
            </ToolbarButton>
          </div>

          <span className="mx-1.5 h-4 w-px bg-[#E5E7EB]" aria-hidden="true" />

          <div className="flex items-center gap-0.5" role="group" aria-label="Headings">
            <ToolbarButton
              label="Heading 1"
              tooltip="Heading 1"
              active={editor.isActive("heading", { level: 1 })}
              onClick={() =>
                editor.chain().focus().toggleHeading({ level: 1 }).run()
              }
            >
              <Heading1 className="h-4 w-4" />
            </ToolbarButton>

            <ToolbarButton
              label="Heading 2"
              tooltip="Heading 2"
              active={editor.isActive("heading", { level: 2 })}
              onClick={() =>
                editor.chain().focus().toggleHeading({ level: 2 }).run()
              }
            >
              <Heading2 className="h-4 w-4" />
            </ToolbarButton>
          </div>

          <span className="mx-1.5 h-4 w-px bg-[#E5E7EB]" aria-hidden="true" />

          <div className="flex items-center gap-0.5" role="group" aria-label="Lists">
            <ToolbarButton
              label="Bullet List"
              tooltip="Bullet List"
              active={editor.isActive("bulletList")}
              onClick={() => editor.chain().focus().toggleBulletList().run()}
            >
              <List className="h-4 w-4" />
            </ToolbarButton>

            <ToolbarButton
              label="Numbered List"
              tooltip="Numbered List"
              active={editor.isActive("orderedList")}
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
            >
              <ListOrdered className="h-4 w-4" />
            </ToolbarButton>
          </div>
        </div>
      )}

      <div
        data-lenis-prevent
        className="dogollab-editor px-8 py-9 sm:px-14 sm:py-12"
      >
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
