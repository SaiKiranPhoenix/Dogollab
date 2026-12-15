import { describe, expect, it } from "vitest";
import {
  countTextStats,
  getDocumentExcerpt,
  getInitials,
  htmlToPlainText,
} from "../format";

describe("format helpers", () => {
  it("computes word and character counts accurately", () => {
    expect(countTextStats("")).toEqual({ words: 0, chars: 0 });
    expect(countTextStats("Hello   Dogollab\nworld")).toEqual({
      words: 3,
      chars: 21,
    });
  });

  it("extracts plain text from HTML", () => {
    expect(htmlToPlainText("<h1>Welcome</h1><p>Hello &amp; edit</p>")).toBe(
      "Welcome Hello & edit",
    );
  });

  it("produces clean truncated excerpts for dashboard cards", () => {
    expect(getDocumentExcerpt("<p></p>")).toBe("");
    expect(
      getDocumentExcerpt(
        "<h1>Roadmap</h1><p>Ship faster with Dogollab templates and live cursors.</p>",
        32,
      ),
    ).toBe("Roadmap Ship faster with Dogoll…");
  });

  it("extracts clean user initials", () => {
    expect(getInitials("Alice")).toBe("AL");
    expect(getInitials("Bob Builder")).toBe("BB");
    expect(getInitials("")).toBe("?");
  });
});
