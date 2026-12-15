"use client";

import type { Editor } from "@tiptap/core";
import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCaret from "@tiptap/extension-collaboration-caret";
import Underline from "@tiptap/extension-underline";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  Edit3,
  GitPullRequest,
  Heading1,
  Heading2,
  Italic,
  List,
  ListOrdered,
  MessageSquarePlus,
  Underline as UnderlineIcon,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { countTextStats } from "@/lib/format";
import type { DogollabRealtimeProvider } from "@/lib/realtime-client";
import {
  CommentHighlightMark,
  SuggestionDeleteMark,
  SuggestionInsertMark,
  SuggestionModeExtension,
  type SuggestionActivityPayload,
} from "@/lib/tiptap-collaboration-marks";
import type { EditorMode } from "@/types/dogollab";

interface TiptapEditorProps {
  provider: DogollabRealtimeProvider;
  canDirectEdit: boolean;
  canSuggest: boolean;
  canComment: boolean;
  editorMode: EditorMode;
  onEditorModeChange: (mode: EditorMode) => void;
  seedHtml: string | null;
  onSeedCompleted: () => void;
  onStatsChange?: (stats: { words: number; chars: number }) => void;
  onRegisterHtmlGetter?: (getter: () => string) => void;
  onEditorReady?: (editor: Editor) => void;
  onRequestComment?: (quote: string) => void;
  onCommentMarkClicked?: (commentId: string) => void;
  onSuggestionTouched?: (payload: SuggestionActivityPayload) => void;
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
  canDirectEdit,
  canSuggest,
  canComment,
  editorMode,
  onEditorModeChange,
  seedHtml,
  onSeedCompleted,
  onStatsChange,
  onRegisterHtmlGetter,
  onEditorReady,
  onRequestComment,
  onCommentMarkClicked,
  onSuggestionTouched,
}: TiptapEditorProps) {
  const canWrite = canDirectEdit || canSuggest;
  const effectiveMode: EditorMode = canDirectEdit
    ? editorMode
    : canSuggest
      ? "suggesting"
      : "editing";
  const onStatsRef = useRef(onStatsChange);
  const onSeedCompletedRef = useRef(onSeedCompleted);
  const onSuggestionTouchedRef = useRef(onSuggestionTouched);
  const onCommentMarkClickedRef = useRef(onCommentMarkClicked);
  const seededRef = useRef(false);

  useEffect(() => {
    onStatsRef.current = onStatsChange;
  }, [onStatsChange]);

  useEffect(() => {
    onSeedCompletedRef.current = onSeedCompleted;
  }, [onSeedCompleted]);

  useEffect(() => {
    onSuggestionTouchedRef.current = onSuggestionTouched;
  }, [onSuggestionTouched]);

  useEffect(() => {
    onCommentMarkClickedRef.current = onCommentMarkClicked;
  }, [onCommentMarkClicked]);

  const editor = useEditor(
    {
      extensions: [
        StarterKit.configure({
          undoRedo: false,
        }),
        Underline,
        CommentHighlightMark,
        SuggestionInsertMark,
        SuggestionDeleteMark,
        SuggestionModeExtension.configure({
          getConfig: () => provider.getSuggestionConfig(),
        }),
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
      editable: canWrite,
      immediatelyRender: false,
      editorProps: {
        handleClick: (_view, _pos, event) => {
          const target = event.target as HTMLElement | null;
          const markEl = target?.closest?.("mark[data-comment-id]");
          const commentId = markEl?.getAttribute("data-comment-id");
          if (commentId) {
            onCommentMarkClickedRef.current?.(commentId);
          }
          return false;
        },
      },
      onCreate: ({ editor: currentEditor }) => {
        onStatsRef.current?.(countTextStats(currentEditor.getText()));
        onRegisterHtmlGetter?.(() => currentEditor.getHTML());
        onEditorReady?.(currentEditor);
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
    editor.setEditable(canWrite);
  }, [editor, canWrite]);

  useEffect(() => {
    provider.setSuggestionConfig({
      enabled: canSuggest && effectiveMode === "suggesting",
      userId: provider.user.id,
      userName: provider.user.name,
      onSuggestionTouched: (payload) => {
        onSuggestionTouchedRef.current?.(payload);
      },
    });
  }, [provider, canSuggest, effectiveMode]);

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

    if (canWrite) {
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
  }, [editor, canWrite, provider, seedHtml]);

  function handleRequestCommentClick() {
    if (!editor) {
      onRequestComment?.("");
      return;
    }
    const { from, to } = editor.state.selection;
    const selectedText =
      from < to ? editor.state.doc.textBetween(from, to, " ").trim() : "";
    onRequestComment?.(selectedText.slice(0, 300));
  }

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
    <div className="dogollab-print-sheet overflow-hidden rounded-2xl border border-[#E3E6F0] bg-white shadow-xs">
      <div
        role="toolbar"
        aria-label="Formatting and collaboration toolbar"
        className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-[#E3E6F0] bg-[#F7F8FC]/90 px-4 py-2"
      >
        {canDirectEdit ? (
          <div className="flex flex-wrap items-center gap-1">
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
        ) : canSuggest ? (
          <span className="text-xs font-medium text-emerald-700">
            Suggesting mode — edits are tracked for review
          </span>
        ) : canComment ? (
          <span className="text-xs font-medium text-[#5B6275]">
            Select any text to leave a comment
          </span>
        ) : (
          <span className="text-xs font-medium text-[#5B6275]">
            Read-only access
          </span>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {canComment && (
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={handleRequestCommentClick}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E3E6F0] bg-white px-2.5 py-1 text-xs font-medium text-[#0E152B] transition-colors hover:border-amber-300 hover:bg-amber-50/70 hover:text-amber-800"
            >
              <MessageSquarePlus className="h-3.5 w-3.5 text-amber-600" />
              Comment
            </button>
          )}

          {canDirectEdit && (
            <div
              role="group"
              aria-label="Editor mode"
              className="inline-flex items-center rounded-lg border border-[#E3E6F0] bg-white p-0.5"
            >
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onEditorModeChange("editing")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  effectiveMode === "editing"
                    ? "bg-[#625efd] text-white shadow-2xs"
                    : "text-[#5B6275] hover:text-[#0E152B]"
                }`}
              >
                <Edit3 className="h-3 w-3" />
                Editing
              </button>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onEditorModeChange("suggesting")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  effectiveMode === "suggesting"
                    ? "bg-emerald-600 text-white shadow-2xs"
                    : "text-[#5B6275] hover:text-[#0E152B]"
                }`}
              >
                <GitPullRequest className="h-3 w-3" />
                Suggesting
              </button>
            </div>
          )}

          {!canDirectEdit && canSuggest && (
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white shadow-2xs">
              <GitPullRequest className="h-3 w-3" />
              Suggesting
            </span>
          )}
        </div>
      </div>

      <div
        data-lenis-prevent
        className="dogollab-editor px-8 py-9 sm:px-14 sm:py-12"
      >
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
