// TDD: isTermEnded must use the Monash academic calendar (official results release date).
import { describe, it, expect } from "vitest";
import { bundledAcademicTerms } from "./academicCalendarData";
import { isTermEnded, formatDate } from "./utils";

describe("isTermEnded (Monash calendar aware)", () => {
  it("marks last year's S2 course as ended (regression: S2 2025 in S2 2026)", () => {
    expect(
      isTermEnded("FIT4005-FIT5125 IT research and innovation methods - S2 2025", bundledAcademicTerms, new Date(2026, 11, 2))
    ).toBe(true);
  });

  it("keeps 2026-S2 active through results release day (2026-12-03) and ends it on 2026-12-04", () => {
    expect(
      isTermEnded("FIT5201 Machine learning - S2 2026", bundledAcademicTerms, new Date(2026, 11, 2))
    ).toBe(false);
    expect(
      isTermEnded("FIT5201 Machine learning - S2 2026", bundledAcademicTerms, new Date(2026, 11, 3))
    ).toBe(false);
    expect(
      isTermEnded("FIT5201 Machine learning - S2 2026", bundledAcademicTerms, new Date(2026, 11, 4))
    ).toBe(true);
  });

  it("keeps 2026-S1 active on results release day (2026-07-13) and ends it on 2026-07-14", () => {
    expect(
      isTermEnded("Old course - S1 2026", bundledAcademicTerms, new Date(2026, 6, 13))
    ).toBe(false);
    expect(
      isTermEnded("Old course - S1 2026", bundledAcademicTerms, new Date(2026, 6, 14))
    ).toBe(true);
  });

  it("handles cross-year thesis courses spanning into the future", () => {
    expect(
      isTermEnded("Thesis - S2 2026 - S1 2027", bundledAcademicTerms, new Date(2026, 11, 4))
    ).toBe(false);
  });

  it("treats unknown-format course names as active (conservative)", () => {
    expect(isTermEnded("Moodle portal", bundledAcademicTerms, new Date(2026, 11, 4))).toBe(false);
    expect(isTermEnded(undefined, bundledAcademicTerms, new Date(2026, 11, 4))).toBe(false);
  });
});

describe("formatDate localization", () => {
  const d = new Date(2026, 8, 18); // Sep 18, 2026
  it("formats date in English by default", () => {
    const formatted = formatDate(d, "en");
    expect(formatted).toContain("Sep");
    expect(formatted).toContain("18");
  });

  it("formats date in Chinese when specified", () => {
    const formatted = formatDate(d, "zh");
    expect(formatted).toContain("9月18日");
  });
});

