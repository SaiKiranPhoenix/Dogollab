import { describe, expect, it } from "vitest";
import {
  estimateReadingMinutes,
  extractHeadingsFromHtml,
  formatReadingTime,
} from "../outline";

describe("document outline and reading time helpers", () => {
  it("extracts ordered H1 and H2 headings cleanly while ignoring empty headings", () => {
    const html = [
      "<h1>Product Vision &amp; Goals</h1>",
      "<p>Intro paragraph</p>",
      "<h2>Phase 1: Launch</h2>",
      "<h2>   </h2>",
      "<h3>Ignored Subheading</h3>",
      "<h2><strong>Next</strong> Steps</h2>",
    ].join("");

    expect(extractHeadingsFromHtml(html)).toEqual([
      { id: "heading-html-0", level: 1, text: "Product Vision & Goals" },
      { id: "heading-html-1", level: 2, text: "Phase 1: Launch" },
      { id: "heading-html-2", level: 2, text: "Next Steps" },
    ]);
  });

  it("estimates reading time cleanly at 225 wpm", () => {
    expect(estimateReadingMinutes(0)).toBe(0);
    expect(estimateReadingMinutes(100)).toBe(1);
    expect(estimateReadingMinutes(450)).toBe(2);
    expect(estimateReadingMinutes(451)).toBe(3);

    expect(formatReadingTime(0)).toBe("< 1 min read");
    expect(formatReadingTime(300)).toBe("2 min read");
  });
});
