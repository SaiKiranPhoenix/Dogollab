import { describe, expect, it } from "vitest";
import {
  buildStandaloneHtml,
  htmlToMarkdown,
  sanitizeDownloadFilename,
} from "../export";

describe("document export helpers", () => {
  it("converts semantic Tiptap HTML into clean Markdown while ignoring deleted suggestions", () => {
    const html =
      '<h1>Architecture Overview</h1><h2>Goals</h2>' +
      '<p>Build <strong>fast</strong> and <em>reliable</em> docs with ' +
      '<a href="https://example.com">specs</a>.</p>' +
      '<ul><li><p>Item one</p></li><li><p><ins data-suggestion-id="s1">Item two</ins></p></li></ul>' +
      '<p><del data-suggestion-id="s1">Old draft</del> <mark data-comment-id="c1">Final</mark></p>' +
      '<ol><li>Step A</li><li>Step B</li></ol>';

    const md = htmlToMarkdown("Product Spec", html);

    expect(md).toContain("# Product Spec");
    expect(md).toContain("# Architecture Overview");
    expect(md).toContain("## Goals");
    expect(md).toContain("**fast**");
    expect(md).toContain("*reliable*");
    expect(md).toContain("[specs](https://example.com)");
    expect(md).toContain("- Item one\n- Item two");
    expect(md).toContain("1. Step A\n2. Step B");
    expect(md).toContain("Final");
    expect(md).not.toContain("Old draft");
  });

  it("avoids duplicating top-level title if first H1 matches title", () => {
    const md = htmlToMarkdown("Weekly Notes", "<h1>Weekly Notes</h1><p>Hi</p>");
    expect(md.match(/# Weekly Notes/g)?.length).toBe(1);
  });

  it("sanitizes filenames and builds safe standalone HTML", () => {
    expect(sanitizeDownloadFilename("Q4 Launch / Plan?!", "md")).toBe(
      "q4-launch-plan.md",
    );
    expect(sanitizeDownloadFilename("   ", "md")).toBe("untitled-document.md");

    const htmlDoc = buildStandaloneHtml(
      "Test <Title>",
      '<p>Body</p><script>alert(1)</script>',
    );
    expect(htmlDoc).toContain("<title>Test &lt;Title&gt;</title>");
    expect(htmlDoc).not.toContain("<script>");
  });
});
