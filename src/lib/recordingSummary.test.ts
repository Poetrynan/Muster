import { describe, expect, it } from "vitest";
import {
  buildCatchUpPrompt,
  buildPanoptoJumpUrl,
  extractTimestampAnchors,
  inferRecordingWeek,
  parseTimestampToSeconds,
} from "./recordingSummary";

describe("recordingSummary helpers", () => {
  it("parses MM:SS and HH:MM:SS timestamps accurately", () => {
    expect(parseTimestampToSeconds("00:05")).toBe(5);
    expect(parseTimestampToSeconds("[12:34]")).toBe(754);
    expect(parseTimestampToSeconds("01:05:10")).toBe(3910);
    expect(parseTimestampToSeconds("12:75")).toBeNull();
    expect(parseTimestampToSeconds("not-a-time")).toBeNull();
  });

  it("builds Panopto jump URLs and normalizes Embed.aspx to Viewer.aspx", () => {
    expect(
      buildPanoptoJumpUrl(
        "https://monash.au.panopto.com/Panopto/Pages/Viewer.aspx?id=abc-123",
        754
      )
    ).toBe("https://monash.au.panopto.com/Panopto/Pages/Viewer.aspx?id=abc-123&start=754");

    expect(
      buildPanoptoJumpUrl(
        "https://monash.au.panopto.com/Panopto/Pages/Embed.aspx?id=abc-123",
        90
      )
    ).toBe("https://monash.au.panopto.com/Panopto/Pages/Viewer.aspx?id=abc-123&start=90");
  });

  it("extracts sorted unique timestamp anchors from AI markdown", () => {
    const md = "See [12:30] for ridge regression, [04:15] for bias-variance, and again [12:30] plus [01:02:05].";
    expect(extractTimestampAnchors(md)).toEqual([
      { label: "04:15", seconds: 255 },
      { label: "12:30", seconds: 750 },
      { label: "01:02:05", seconds: 3725 },
    ]);
  });

  it("infers lecture week numbers and includes local slide excerpts in prompt", () => {
    expect(inferRecordingWeek("FIT5201 Week 7 Lecture - Regularisation")).toBe(7);
    expect(inferRecordingWeek("W03 Workshop Recording")).toBe(3);
    expect(inferRecordingWeek("Intro Session")).toBeNull();

    const prompt = buildCatchUpPrompt({
      courseName: "FIT5201 Machine learning",
      recordingTitle: "Week 7 Lecture",
      transcriptText: "[00:05] Today we cover L2 regularization.",
      slideExcerpts: [{ fileName: "Week7_Slides.pdf", excerpt: "Slide 1: Ridge penalty lambda ||w||^2" }],
      lang: "zh",
    });
    expect(prompt).toContain("Week7_Slides.pdf");
    expect(prompt).toContain("Beyond the Slides");
    expect(prompt).toContain("[00:05]");
  });
});
