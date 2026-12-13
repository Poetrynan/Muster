import { describe, expect, it } from "vitest";
import type { Assignment, Course } from "../services/api";
import {
  buildWamUnits,
  calculateMonashWamGpa,
  inferDefaultDegreeLevel,
  inferUnitLevel,
  monashGpaPoints,
  type WamUnitEntry,
} from "./wamCalculator";

const entry = (code: string, mark: number | null, creditPoints = 6, included = true): WamUnitEntry => ({
  key: `manual:${code}`,
  code,
  name: code,
  level: inferUnitLevel(code),
  creditPoints,
  mark,
  included,
  source: "manual",
});

describe("inferUnitLevel & inferDefaultDegreeLevel", () => {
  it("extracts unit level from Monash codes", () => {
    expect(inferUnitLevel("FIT1045")).toBe(1);
    expect(inferUnitLevel("FIT2004 Algorithms")).toBe(2);
    expect(inferUnitLevel("FIT5201 Machine learning - S2 2026")).toBe(5);
    expect(inferUnitLevel("FIT9132")).toBe(9);
    expect(inferUnitLevel("Master Thesis")).toBeNull();
  });

  it("infers postgraduate when level >= 5 units dominate", () => {
    const courses: Course[] = [
      { id: 1, shortName: "FIT5201", fullName: "FIT5201 ML", category: "", visible: true },
      { id: 2, shortName: "FIT9132", fullName: "FIT9132 DB", category: "", visible: true },
      { id: 3, shortName: "FIT1045", fullName: "FIT1045 Intro", category: "", visible: true },
    ];
    expect(inferDefaultDegreeLevel(courses)).toBe("postgraduate");
    expect(inferDefaultDegreeLevel([courses[2]])).toBe("undergraduate");
  });
});

describe("calculateMonashWamGpa", () => {
  it("halves Level 1 units in Undergraduate WAM while keeping GPA unweighted by level", () => {
    const units = [
      entry("FIT1045", 60, 6), // L1: WAM weight 0.5*6=3, GPA weight 6 (pts 2)
      entry("FIT2004", 80, 6), // L2: WAM weight 1.0*6=6, GPA weight 6 (pts 4)
    ];
    const res = calculateMonashWamGpa(units, "undergraduate");
    // WAM = (60*3 + 80*6) / (3 + 6) = 660 / 9 = 73.333...
    expect(res.wam).toBeCloseTo(73.3333, 3);
    // GPA = (2*6 + 4*6) / 12 = 3.0
    expect(res.gpa).toBeCloseTo(3.0, 4);
    expect(res.totalCreditPoints).toBe(12);
    expect(res.band).toBe("D");
  });

  it("weights all levels at 1.0x in Postgraduate WAM (including FIT9xxx)", () => {
    const units = [
      entry("FIT9132", 70, 6),
      entry("FIT5201", 80, 6),
    ];
    const res = calculateMonashWamGpa(units, "postgraduate");
    expect(res.wam).toBeCloseTo(75, 4);
    expect(res.gpa).toBeCloseTo(3.5, 4);
  });

  it("includes failed units (40N) and respects credit point weighting (6 vs 12)", () => {
    const units = [
      entry("FIT5201", 40, 6), // 0 GPA points, included in WAM
      entry("FIT5222", 80, 12), // 12 CP -> twice the weight
    ];
    const res = calculateMonashWamGpa(units, "postgraduate");
    expect(res.wam).toBeCloseTo((40 * 6 + 80 * 12) / 18, 4);
    expect(res.gpa).toBeCloseTo((0 * 6 + 4 * 12) / 18, 4);
    expect(res.totalCreditPoints).toBe(18);
  });

  it("ignores excluded or pass/fail units with null marks", () => {
    const units = [
      entry("SCI1000", null, 6, true),
      entry("FIT5201", 85, 6, false),
      entry("FIT5217", 75, 6, true),
    ];
    const res = calculateMonashWamGpa(units, "postgraduate");
    expect(res.countedUnits).toBe(1);
    expect(res.wam).toBeCloseTo(75, 4);
    expect(monashGpaPoints(80)).toBe(4);
    expect(monashGpaPoints(49.5)).toBe(0);
  });
});

describe("buildWamUnits", () => {
  it("populates marks from gradeOverview / breakdown and applies Thesis 12 CP default", () => {
    const courses: Course[] = [
      { id: 1, shortName: "FIT5201", fullName: "FIT5201 Machine learning - S2 2026", category: "", visible: true },
      { id: 2, shortName: "Thesis", fullName: "Master and Honours Thesis - S1 2026 - S2 2026", category: "", visible: true },
      { id: 99, shortName: "Portal", fullName: "Student Portal", category: "", visible: true, isPortal: true },
    ];
    const assignments: Assignment[] = [
      { id: 10, name: "Final Thesis", courseId: 2, status: "graded", grade: "80 / 100", weight: 100 },
    ];
    const units = buildWamUnits(
      courses,
      [{ unit: "FIT5201 Machine learning", grade: "78.00", courseId: 1 }],
      assignments,
    );
    expect(units).toHaveLength(2);
    expect(units[0]).toMatchObject({ code: "FIT5201", mark: 78, creditPoints: 6, source: "overview" });
    expect(units[1]).toMatchObject({ mark: 80, creditPoints: 12, source: "breakdown" });
  });
});
