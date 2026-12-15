export type SlashCommandId =
  | "heading1"
  | "heading2"
  | "bulletList"
  | "orderedList"
  | "blockquote"
  | "horizontalRule"
  | "codeBlock"
  | "paragraph"
  | "comment"
  | "suggestMode";

export interface SlashCommandItem {
  id: SlashCommandId;
  label: string;
  description: string;
  shortcut?: string;
  keywords: string[];
  requiresComment?: boolean;
  requiresDirectEdit?: boolean;
}

export const SLASH_COMMANDS: readonly SlashCommandItem[] = [
  {
    id: "heading1",
    label: "Heading 1",
    description: "Big section title",
    shortcut: "# ",
    keywords: ["h1", "title", "heading", "large"],
    requiresDirectEdit: true,
  },
  {
    id: "heading2",
    label: "Heading 2",
    description: "Medium subsection heading",
    shortcut: "## ",
    keywords: ["h2", "subtitle", "heading", "section"],
    requiresDirectEdit: true,
  },
  {
    id: "bulletList",
    label: "Bullet List",
    description: "Unordered list of points",
    shortcut: "- ",
    keywords: ["ul", "bullet", "list", "dots"],
    requiresDirectEdit: true,
  },
  {
    id: "orderedList",
    label: "Numbered List",
    description: "Step-by-step ordered list",
    shortcut: "1. ",
    keywords: ["ol", "number", "numbered", "steps"],
    requiresDirectEdit: true,
  },
  {
    id: "blockquote",
    label: "Quote",
    description: "Call out a key statement or excerpt",
    shortcut: "> ",
    keywords: ["quote", "blockquote", "callout"],
    requiresDirectEdit: true,
  },
  {
    id: "codeBlock",
    label: "Code Block",
    description: "Monospace snippet block",
    shortcut: "```",
    keywords: ["code", "pre", "snippet"],
    requiresDirectEdit: true,
  },
  {
    id: "horizontalRule",
    label: "Divider",
    description: "Clean horizontal rule separator",
    shortcut: "---",
    keywords: ["divider", "hr", "line", "separator"],
    requiresDirectEdit: true,
  },
  {
    id: "paragraph",
    label: "Plain Paragraph",
    description: "Reset formatting back to body text",
    keywords: ["text", "paragraph", "normal"],
    requiresDirectEdit: true,
  },
  {
    id: "comment",
    label: "Add Comment",
    description: "Start a discussion thread right here",
    keywords: ["comment", "note", "feedback", "thread"],
    requiresComment: true,
  },
  {
    id: "suggestMode",
    label: "Switch to Suggesting",
    description: "Track your next edits as reviewable suggestions",
    keywords: ["suggest", "suggestion", "review", "track"],
    requiresDirectEdit: true,
  },
];

export interface SlashQueryMatch {
  query: string;
  /** Character offset of the `/` within `textBeforeCursor`. */
  slashOffset: number;
}

/**
 * Detects an active `/command` trigger immediately preceding the cursor
 * inside a textblock while avoiding false positives in URLs (`https://`)
 * or ratios (`10/20`).
 */
export function detectSlashQuery(textBeforeCursor: string): SlashQueryMatch | null {
  if (!textBeforeCursor) {
    return null;
  }

  const match = /(^|\s)\/([^\s/]{0,24})$/.exec(textBeforeCursor);
  if (!match) {
    return null;
  }

  const prefixLen = match[1]?.length ?? 0;
  return {
    query: match[2] ?? "",
    slashOffset: match.index + prefixLen,
  };
}

export function filterSlashCommands(
  query: string,
  options: { canDirectEdit: boolean; canComment: boolean }
): SlashCommandItem[] {
  const normalized = query.trim().toLowerCase();

  return SLASH_COMMANDS.filter((item) => {
    if (item.requiresDirectEdit && !options.canDirectEdit) {
      return false;
    }
    if (item.requiresComment && !options.canComment) {
      return false;
    }
    if (!normalized) {
      return true;
    }

    return (
      item.label.toLowerCase().includes(normalized) ||
      item.description.toLowerCase().includes(normalized) ||
      item.keywords.some((kw) => kw.includes(normalized))
    );
  });
}
