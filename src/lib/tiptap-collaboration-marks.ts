import { Extension, Mark, mergeAttributes, type Editor } from "@tiptap/core";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";

export interface SuggestionActivityPayload {
  suggestionId: string;
  insertedText: string;
  deletedText: string;
  quote: string;
}

export interface SuggestionModeConfig {
  enabled: boolean;
  userId: string;
  userName: string;
  onSuggestionTouched?: (payload: SuggestionActivityPayload) => void;
}

export interface SuggestionModeOptions {
  getConfig: () => SuggestionModeConfig;
}

export interface SuggestionModeStorage {
  activeSuggestionId: string | null;
  lastActivityAt: number;
}

export const CommentHighlightMark = Mark.create({
  name: "commentHighlight",
  inclusive: false,
  spanning: true,

  addAttributes() {
    return {
      commentId: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-comment-id"),
        renderHTML: (attributes) =>
          attributes.commentId
            ? { "data-comment-id": String(attributes.commentId) }
            : {},
      },
    };
  },

  parseHTML() {
    return [{ tag: "mark[data-comment-id]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["mark", mergeAttributes(HTMLAttributes), 0];
  },
});

export const SuggestionInsertMark = Mark.create({
  name: "suggestionInsert",
  inclusive: false,
  spanning: true,

  addAttributes() {
    return {
      suggestionId: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-suggestion-id"),
        renderHTML: (attributes) =>
          attributes.suggestionId
            ? { "data-suggestion-id": String(attributes.suggestionId) }
            : {},
      },
      authorId: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-author-id"),
        renderHTML: (attributes) =>
          attributes.authorId
            ? { "data-author-id": String(attributes.authorId) }
            : {},
      },
      authorName: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-author-name"),
        renderHTML: (attributes) =>
          attributes.authorName
            ? { "data-author-name": String(attributes.authorName) }
            : {},
      },
    };
  },

  parseHTML() {
    return [{ tag: "ins[data-suggestion-id]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["ins", mergeAttributes(HTMLAttributes), 0];
  },
});

export const SuggestionDeleteMark = Mark.create({
  name: "suggestionDelete",
  inclusive: false,
  spanning: true,

  addAttributes() {
    return {
      suggestionId: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-suggestion-id"),
        renderHTML: (attributes) =>
          attributes.suggestionId
            ? { "data-suggestion-id": String(attributes.suggestionId) }
            : {},
      },
      authorId: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-author-id"),
        renderHTML: (attributes) =>
          attributes.authorId
            ? { "data-author-id": String(attributes.authorId) }
            : {},
      },
      authorName: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-author-name"),
        renderHTML: (attributes) =>
          attributes.authorName
            ? { "data-author-name": String(attributes.authorName) }
            : {},
      },
    };
  },

  parseHTML() {
    return [{ tag: "del[data-suggestion-id]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["del", mergeAttributes(HTMLAttributes), 0];
  },
});

function summarizeSuggestionInDoc(
  doc: Editor["state"]["doc"],
  suggestionId: string,
): { insertedText: string; deletedText: string } {
  let insertedText = "";
  let deletedText = "";

  doc.descendants((node) => {
    if (!node.isText || !node.text) {
      return;
    }
    const hasIns = node.marks.some(
      (m) =>
        m.type.name === "suggestionInsert" &&
        m.attrs.suggestionId === suggestionId,
    );
    const hasDel = node.marks.some(
      (m) =>
        m.type.name === "suggestionDelete" &&
        m.attrs.suggestionId === suggestionId,
    );
    if (hasIns) {
      insertedText += node.text;
    }
    if (hasDel) {
      deletedText += node.text;
    }
  });

  return {
    insertedText: insertedText.slice(0, 400),
    deletedText: deletedText.slice(0, 400),
  };
}

function getOrStartSuggestionId(storage: SuggestionModeStorage): string {
  const now = Date.now();
  if (!storage.activeSuggestionId || now - storage.lastActivityAt > 8000) {
    const rand =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID().slice(0, 8)
        : Math.random().toString(36).slice(2, 10);
    storage.activeSuggestionId = `sug_${rand}`;
  }
  storage.lastActivityAt = now;
  return storage.activeSuggestionId;
}

const suggestionPluginKey = new PluginKey("dogollabSuggestionMode");

export const SuggestionModeExtension = Extension.create<
  SuggestionModeOptions,
  SuggestionModeStorage
>({
  name: "suggestionMode",

  addOptions() {
    return {
      getConfig: () => ({
        enabled: false,
        userId: "",
        userName: "",
      }),
    };
  },

  addStorage() {
    return {
      activeSuggestionId: null,
      lastActivityAt: 0,
    };
  },

  addProseMirrorPlugins() {
    const storage = this.storage;
    const getConfig = this.options.getConfig;

    return [
      new Plugin({
        key: suggestionPluginKey,
        props: {
          handleTextInput(view, from, to, text) {
            const config = getConfig();
            if (!config.enabled || !text) {
              return false;
            }

            const { schema } = view.state;
            const insType = schema.marks.suggestionInsert;
            const delType = schema.marks.suggestionDelete;
            if (!insType || !delType) {
              return false;
            }

            const suggestionId = getOrStartSuggestionId(storage);
            const attrs = {
              suggestionId,
              authorId: config.userId,
              authorName: config.userName,
            };

            const insMark = insType.create(attrs);
            const delMark = delType.create(attrs);

            const tr = view.state.tr;
            if (from !== to) {
              tr.addMark(from, to, delMark);
              tr.insert(to, schema.text(text, [insMark]));
              const nextPos = to + text.length;
              tr.setSelection(TextSelection.create(tr.doc, nextPos));
            } else {
              tr.insert(from, schema.text(text, [insMark]));
              const nextPos = from + text.length;
              tr.setSelection(TextSelection.create(tr.doc, nextPos));
            }

            view.dispatch(tr);

            const summary = summarizeSuggestionInDoc(
              view.state.doc,
              suggestionId,
            );
            config.onSuggestionTouched?.({
              suggestionId,
              insertedText: summary.insertedText,
              deletedText: summary.deletedText,
              quote:
                summary.deletedText ||
                summary.insertedText ||
                "Inline suggestion",
            });

            return true;
          },

          handleKeyDown(view, event) {
            const config = getConfig();
            if (!config.enabled) {
              return false;
            }

            if (event.key !== "Backspace" && event.key !== "Delete") {
              return false;
            }

            const { selection, schema } = view.state;
            const delType = schema.marks.suggestionDelete;
            const insType = schema.marks.suggestionInsert;
            if (!delType || !insType) {
              return false;
            }

            let delFrom = selection.from;
            let delTo = selection.to;

            if (selection.empty) {
              if (event.key === "Backspace") {
                if (delFrom <= selection.$from.start()) {
                  return false;
                }
                delFrom = delFrom - 1;
              } else {
                if (delTo >= selection.$to.end()) {
                  return false;
                }
                delTo = delTo + 1;
              }
            }

            if (delFrom >= delTo) {
              return false;
            }

            // Allow deleting unaccepted suggested insertions directly
            let onlyOwnInsertion = true;
            view.state.doc.nodesBetween(delFrom, delTo, (node) => {
              if (node.isText) {
                const isOwnIns = node.marks.some(
                  (m) =>
                    m.type === insType &&
                    m.attrs.authorId === config.userId,
                );
                if (!isOwnIns) {
                  onlyOwnInsertion = false;
                }
              }
            });

            if (onlyOwnInsertion) {
              return false;
            }

            const suggestionId = getOrStartSuggestionId(storage);
            const delMark = delType.create({
              suggestionId,
              authorId: config.userId,
              authorName: config.userName,
            });

            const tr = view.state.tr.addMark(delFrom, delTo, delMark);
            const caretPos = event.key === "Backspace" ? delFrom : delTo;
            tr.setSelection(TextSelection.create(tr.doc, caretPos));
            view.dispatch(tr);

            const summary = summarizeSuggestionInDoc(
              view.state.doc,
              suggestionId,
            );
            config.onSuggestionTouched?.({
              suggestionId,
              insertedText: summary.insertedText,
              deletedText: summary.deletedText,
              quote:
                summary.deletedText ||
                summary.insertedText ||
                "Suggested removal",
            });

            return true;
          },
        },
      }),
    ];
  },
});

export function applySuggestionDecision(
  editor: Editor,
  suggestionId: string,
  decision: "ACCEPTED" | "REJECTED",
): void {
  const { state } = editor;
  const insType = state.schema.marks.suggestionInsert;
  const delType = state.schema.marks.suggestionDelete;

  const ops: Array<{
    from: number;
    to: number;
    kind: "insert" | "delete";
  }> = [];

  state.doc.descendants((node, pos) => {
    if (!node.isText) {
      return;
    }
    const from = pos;
    const to = pos + node.nodeSize;

    for (const mark of node.marks) {
      if (mark.attrs.suggestionId !== suggestionId) {
        continue;
      }
      if (mark.type === insType) {
        ops.push({ from, to, kind: "insert" });
      } else if (mark.type === delType) {
        ops.push({ from, to, kind: "delete" });
      }
    }
  });

  if (ops.length === 0) {
    return;
  }

  // Apply in reverse document order so offsets remain valid
  ops.sort((a, b) => b.from - a.from);
  const tr = state.tr;

  for (const op of ops) {
    if (decision === "ACCEPTED") {
      if (op.kind === "insert" && insType) {
        tr.removeMark(op.from, op.to, insType);
      } else if (op.kind === "delete") {
        tr.delete(op.from, op.to);
      }
    } else {
      if (op.kind === "insert") {
        tr.delete(op.from, op.to);
      } else if (op.kind === "delete" && delType) {
        tr.removeMark(op.from, op.to, delType);
      }
    }
  }

  editor.view.dispatch(tr);
}

export function clearCommentHighlight(editor: Editor, commentId: string): void {
  const { state } = editor;
  const highlightType = state.schema.marks.commentHighlight;
  if (!highlightType) {
    return;
  }

  const ranges: Array<{ from: number; to: number }> = [];
  state.doc.descendants((node, pos) => {
    if (!node.isText) {
      return;
    }
    const hasMatch = node.marks.some(
      (m) => m.type === highlightType && m.attrs.commentId === commentId,
    );
    if (hasMatch) {
      ranges.push({ from: pos, to: pos + node.nodeSize });
    }
  });

  if (ranges.length === 0) {
    return;
  }

  const tr = state.tr;
  for (const range of ranges) {
    tr.removeMark(range.from, range.to, highlightType);
  }
  editor.view.dispatch(tr);
}
