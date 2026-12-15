import { describe, expect, it } from "vitest";
import { detectSlashQuery, filterSlashCommands } from "../slash-commands";

describe("editor slash commands", () => {
  it("detects / triggers at start of line or after whitespace, ignoring URLs and fractions", () => {
    expect(detectSlashQuery("/")).toEqual({ query: "", slashOffset: 0 });
    expect(detectSlashQuery("/he")).toEqual({ query: "he", slashOffset: 0 });
    expect(detectSlashQuery("Write next /bul")).toEqual({
      query: "bul",
      slashOffset: 11,
    });

    expect(detectSlashQuery("https://example.com")).toBeNull();
    expect(detectSlashQuery("50/50")).toBeNull();
    expect(detectSlashQuery("/heading one")).toBeNull();
  });

  it("filters commands cleanly by query and permissions", () => {
    const headings = filterSlashCommands("h1", {
      canDirectEdit: true,
      canComment: true,
    });
    expect(headings.map((c) => c.id)).toEqual(["heading1"]);

    const commenterOnly = filterSlashCommands("", {
      canDirectEdit: false,
      canComment: true,
    });
    expect(commenterOnly.map((c) => c.id)).toEqual(["comment"]);
  });
});
