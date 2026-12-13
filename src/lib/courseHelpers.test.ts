// TDD: isCourseActiveForSemester — current-semester membership with truncated-name fallback.
// Regression for: assignments from past semesters landing in "overdue" because the
// persisted course name is the truncated Moodle dropdown text (no semester token).
import { describe, it, expect } from "vitest";
import type { Course } from "../services/api";
import { bundledAcademicTerms, inferCalendarTermKey, mergeTerms } from "./academicCalendarData";
import { inferActiveSemesterKey, isCourseActiveForSemester } from "./courseHelpers";

const NOW = Date.now();
const daysAgo = (n: number) => NOW - n * 86_400_000;

describe("isCourseActiveForSemester", () => {
  it("current-semester course is active", () => {
    expect(isCourseActiveForSemester("FIT5201 Machine learning - S2 2026", "2026-S2")).toBe(true);
  });

  it("past-semester course is inactive even with full name (S2 2025 vs 2026-S2)", () => {
    expect(isCourseActiveForSemester("FIT5215 Deep learning - S2 2025", "2026-S2")).toBe(false);
    expect(isCourseActiveForSemester("FIT5047\tFundamentals of artificial intelligence - MUM S2 2025", "2026-S2")).toBe(false);
  });

  it("cross-semester thesis spanning current term is active", () => {
    expect(isCourseActiveForSemester("Master and Honours Thesis - S1 2026 - S2 2026", "2026-S2")).toBe(true);
  });

  it("unparseable name (portal) with no due-date evidence is active (conservative)", () => {
    expect(isCourseActiveForSemester("Moodle portal", "2026-S2")).toBe(true);
    expect(isCourseActiveForSemester(undefined, "2026-S2")).toBe(true);
  });

  it("TRUNCATED dropdown name + very old due date => inactive (the FIT4005 bug)", () => {
    expect(
      isCourseActiveForSemester("FIT4005-FIT5125 IT research and innovation meth...", "2026-S2", daysAgo(400))
    ).toBe(false);
  });

  it("truncated name with recent due date stays active", () => {
    expect(
      isCourseActiveForSemester("FIT4005-FIT5125 IT research and innovation meth...", "2026-S2", daysAgo(3))
    ).toBe(true);
  });
});

function makeCourse(id: number, fullName: string): Course {
  return { id, shortName: fullName, fullName, category: "", visible: true };
}

describe("inferActiveSemesterKey (academic calendar aware)", () => {
  const s1AndS2Courses = [
    makeCourse(1, "FIT9132 Introduction to databases - S1 2026"),
    makeCourse(2, "FIT5201 Machine learning - S2 2026"),
    makeCourse(3, "Master and Honours Thesis - S1 2026 - S2 2026"),
  ];
  const withNextYearS1 = [
    ...s1AndS2Courses,
    makeCourse(4, "FIT5225 Cloud computing - S1 2027"),
  ];

  it("keeps 2026-S2 active on 2026-12-02 before results release even if S1 2026 and S1 2027 exist", () => {
    expect(inferActiveSemesterKey(withNextYearS1, bundledAcademicTerms, new Date(2026, 11, 2))).toBe("2026-S2");
  });

  it("keeps 2026-S2 active on the official results release day (2026-12-03)", () => {
    expect(inferActiveSemesterKey(withNextYearS1, bundledAcademicTerms, new Date(2026, 11, 3))).toBe("2026-S2");
  });

  it("keeps the newest enrolled term (2026-S2) after results release if 2027-S1 has not opened yet", () => {
    expect(inferActiveSemesterKey(s1AndS2Courses, bundledAcademicTerms, new Date(2026, 11, 4))).toBe("2026-S2");
  });

  it("switches to 2027-S1 after 2026-S2 results release once 2027-S1 courses exist", () => {
    expect(inferActiveSemesterKey(withNextYearS1, bundledAcademicTerms, new Date(2026, 11, 4))).toBe("2027-S1");
  });

  it("switches from 2026-S1 to 2026-S2 only the day after S1 results release (2026-07-13 vs 2026-07-14)", () => {
    expect(inferActiveSemesterKey(s1AndS2Courses, bundledAcademicTerms, new Date(2026, 6, 13))).toBe("2026-S1");
    expect(inferActiveSemesterKey(s1AndS2Courses, bundledAcademicTerms, new Date(2026, 6, 14))).toBe("2026-S2");

    const s1Only = [makeCourse(1, "FIT9132 Introduction to databases - S1 2026")];
    expect(inferActiveSemesterKey(s1Only, bundledAcademicTerms, new Date(2026, 6, 14))).toBe("2026-S1");
  });

  it("targets next year's S1 in December outside bundled calendar coverage and falls back to 2029-S2", () => {
    const outOfRangeNow = new Date(2029, 11, 15);
    expect(inferCalendarTermKey(bundledAcademicTerms, outOfRangeNow)).toBe("2030-S1");
    const courses2029 = [
      makeCourse(1, "FIT9132 Introduction to databases - S1 2029"),
      makeCourse(2, "FIT5201 Machine learning - S2 2029"),
    ];
    expect(inferActiveSemesterKey(courses2029, bundledAcademicTerms, outOfRangeNow)).toBe("2029-S2");
  });

  it("preserves bundled termEnd and resultsPublished when merging legacy cached terms", () => {
    const legacyCached = [
      {
        key: "2026-S2",
        teachingStart: "2026-07-27",
        teachingEnd: "2026-10-23",
        breakStart: "2026-09-21",
        breakEnd: "2026-09-25",
      },
    ];
    const merged = mergeTerms(bundledAcademicTerms, legacyCached);
    const s2 = merged.find((t) => t.key === "2026-S2");
    expect(s2?.termEnd).toBe("2026-11-18");
    expect(s2?.resultsPublished).toBe("2026-12-03");
  });

  it("keeps 2026-S2 active during Dec break when a S2 2026 - S1 2027 thesis exists but 2027-S1 units have not opened", () => {
    const withCrossThesis = [
      makeCourse(1, "FIT5122 Professional practice - S2 2026"),
      makeCourse(2, "FIT5201 Machine learning - S2 2026"),
      makeCourse(3, "FIT5222 Planning and automated reasoning - S2 2026"),
      makeCourse(4, "Master and Honours Thesis - S2 2026 - S1 2027"),
    ];
    // Dec 13 (after S2 results, before 2027-S1 teachingStart Mar 1): keep 2026-S2 so all 4 units stay visible
    expect(inferActiveSemesterKey(withCrossThesis, bundledAcademicTerms, new Date(2026, 11, 13))).toBe("2026-S2");
    // Once 2027-S1 teaching starts (Mar 1), switch to 2027-S1 even with only the cross-semester thesis
    expect(inferActiveSemesterKey(withCrossThesis, bundledAcademicTerms, new Date(2027, 2, 1))).toBe("2027-S1");
    // Once a standard 2027-S1 course opens, switch to 2027-S1 immediately
    expect(
      inferActiveSemesterKey(
        [...withCrossThesis, makeCourse(5, "FIT5225 Cloud computing - S1 2027")],
        bundledAcademicTerms,
        new Date(2026, 11, 13)
      )
    ).toBe("2027-S1");
  });
});
