"use client";

import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCaret from "@tiptap/extension-collaboration-caret";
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
import type { DogollabRealtimeProvider } from "@/lib/realtime-client";

interface TiptapEditorProps {
  provider: DogollabRealtimeProvider;
  editable: boolean;
  seedHtml: string | null;
  onSeedCompleted: () => void;
  onStatsChange?: (stats: { words: number; chars: number }) => void;
  onRegisterHtmlGetter?: (getter: () => string) => void;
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
          : "text-[#5B6275] hover:bg-neutral-100 hover:text-[#0E152B]"
      } disabled:cursor-not-allowed disabled:opacity-40`}
    >
      {children}
    </button>
  );
}

export function TiptapEditor({
  provider,
  editable,
  seedHtml,
  onSeedCompleted,
  onStatsChange,
  onRegisterHtmlGetter,
}: TiptapEditorProps) {
  const onStatsRef = useRef(onStatsChange);
  const onSeedCompletedRef = useRef(onSeedCompleted);
  const seededRef = useRef(false);

  useEffect(() => {
    onStatsRef.current = onStatsChange;
  }, [onStatsChange]);

  useEffect(() => {
    onSeedCompletedRef.current = onSeedCompleted;
  }, [onSeedCompleted]);

  const editor = useEditor(
    {
      extensions: [
        StarterKit.configure({
          undoRedo: false,
        }),
        Underline,
        Collaboration.configure({
          document: provider.doc,
        }),
        CollaborationCaret.configure({
          provider,
          user: {
            name: provider.user.name,
            color: provider.userColor,
          },
        }),
      ],
      editable,
      immediatelyRender: false,
      onCreate: ({ editor: currentEditor }) => {
        onStatsRef.current?.(countTextStats(currentEditor.getText()));
        onRegisterHtmlGetter?.(() => currentEditor.getHTML());
      },
      onUpdate: ({ editor: currentEditor }) => {
        onStatsRef.current?.(countTextStats(currentEditor.getText()));
      },
    },
    [provider],
  );

  useEffect(() => {
    if (!editor) {
      return;
    }
    editor.setEditable(editable);
  }, [editor, editable]);

  useEffect(() => {
    if (!editor || !seedHtml || seededRef.current) {
      return;
    }

    const fragment = provider.doc.getXmlFragment("default");
    if (fragment.length > 0) {
      seededRef.current = true;
      onSeedCompletedRef.current();
      return;
    }

    seededRef.current = true;

    if (editable) {
      provider.doc.transact(() => {
        editor.commands.setContent(seedHtml || "<p></p>", { emitUpdate: false });
      }, "seed");
      void provider.commitSeed(editor.getHTML()).finally(() => {
        onSeedCompletedRef.current();
      });
    } else {
      editor.commands.setContent(seedHtml || "<p></p>", { emitUpdate: false });
      onSeedCompletedRef.current();
    }

    onStatsRef.current?.(countTextStats(editor.getText()));
  }, [editor, editable, provider, seedHtml]);

  if (!editor) {
    return (
      <div className="rounded-2xl border border-[#E3E6F0] bg-white p-10">
        <div className="h-6 w-48 animate-pulse rounded bg-neutral-100" />
        <div className="mt-4 h-4 w-full animate-pulse rounded bg-neutral-100" />
        <div className="mt-2 h-4 w-3/4 animate-pulse rounded bg-neutral-100" />
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E3E6F0] bg-white shadow-xs">
      {editable && (
        <div
          role="toolbar"
          aria-label="Formatting toolbar"
          className="flex flex-wrap items-center gap-1 border-b border-[#E3E6F0] bg-[#F7F8FC]/90 px-4 py-2"
        >
          <div
            className="flex items-center gap-0.5"
            role="group"
            aria-label="Text style"
          >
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

          <span className="mx-1.5 h-4 w-px bg-[#E3E6F0]" aria-hidden="true" />

          <div
            className="flex items-center gap-0.5"
            role="group"
            aria-label="Headings"
          >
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

          <span className="mx-1.5 h-4 w-px bg-[#E3E6F0]" aria-hidden="true" />

          <div
            className="flex items-center gap-0.5"
            role="group"
            aria-label="Lists"
          >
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
