import type { Assignment, Course, GradeOverviewRow } from "../services/api";
import { parseSemester } from "./courseHelpers";
import { buildCourseGrade, gradeBandForMark, parseScorePercent, type GradeBand } from "./gradeBreakdown";

export type DegreeLevel = "undergraduate" | "postgraduate";

export interface WamUnitEntry {
  key: string;
  courseId?: number;
  code: string;
  name: string;
  level: number | null;
  creditPoints: number;
  mark: number | null;
  included: boolean;
  source: "overview" | "breakdown" | "estimated" | "manual";
  isCustom?: boolean;
}

export interface WamUnitOverride {
  mark?: number | null;
  creditPoints?: number;
  included?: boolean;
}

export interface WamConfig {
  degreeLevel?: DegreeLevel;
  overrides: Record<string, WamUnitOverride>;
  customUnits: WamUnitEntry[];
}

export interface WamCalculationResult {
  wam: number | null;
  gpa: number | null;
  countedUnits: number;
  totalCreditPoints: number;
  band: "N" | GradeBand | null;
}

const UNIT_CODE_RE = /\b([A-Z]{3})(\d)\d{3}\b/i;

/** Extract the unit level digit (`FIT1045` -> 1, `FIT5201` -> 5, `FIT9132` -> 9). */
export function inferUnitLevel(codeOrName?: string | null): number | null {
  if (!codeOrName) return null;
  const m = codeOrName.match(UNIT_CODE_RE);
  if (!m) return null;
  const level = Number(m[2]);
  return Number.isFinite(level) ? level : null;
}

export function extractUnitCode(codeOrName?: string | null): string {
  if (!codeOrName) return "";
  const m = codeOrName.match(/\b([A-Z]{3}\d{4})\b/i);
  return m ? m[1].toUpperCase() : "";
}

/** Infer Undergraduate vs Postgraduate from enrolled course codes (majority level >= 5 -> postgraduate). */
export function inferDefaultDegreeLevel(courses: Pick<Course, "fullName" | "shortName" | "isPortal">[]): DegreeLevel {
  let pg = 0;
  let ug = 0;
  for (const c of courses) {
    if (c.isPortal) continue;
    const level = inferUnitLevel(c.shortName || c.fullName);
    if (level == null) continue;
    if (level >= 5) pg += 1;
    else ug += 1;
  }
  return pg > ug ? "postgraduate" : "undergraduate";
}

/** Monash 4.0 GPA scale: HD (80+) = 4.0, D (70-79) = 3.0, C (60-69) = 2.0, P (50-59) = 1.0, N (<50) = 0.0. */
export function monashGpaPoints(mark: number): number {
  if (mark >= 80) return 4;
  if (mark >= 70) return 3;
  if (mark >= 60) return 2;
  if (mark >= 50) return 1;
  return 0;
}

export function wamLevelWeight(level: number | null, degreeLevel: DegreeLevel): number {
  return degreeLevel === "undergraduate" && level === 1 ? 0.5 : 1.0;
}

/**
 * Compute Monash WAM and 4.0 GPA:
 * - WAM halves Level 1 units (`0.5x`) for Undergraduate degrees, keeping all other levels at `1.0x`.
 * - Monash GPA weights all included units equally by credit points without halving Level 1.
 */
export function calculateMonashWamGpa(
  entries: readonly WamUnitEntry[],
  degreeLevel: DegreeLevel,
): WamCalculationResult {
  let wamNum = 0;
  let wamDen = 0;
  let gpaNum = 0;
  let gpaDen = 0;
  let countedUnits = 0;

  for (const entry of entries) {
    if (!entry.included || entry.mark == null || !Number.isFinite(entry.mark) || !(entry.creditPoints > 0)) {
      continue;
    }
    const mark = Math.max(0, Math.min(100, entry.mark));
    const cp = entry.creditPoints;
    const levelWeight = wamLevelWeight(entry.level, degreeLevel);
    wamNum += mark * cp * levelWeight;
    wamDen += cp * levelWeight;
    gpaNum += monashGpaPoints(mark) * cp;
    gpaDen += cp;
    countedUnits += 1;
  }

  const wam = wamDen > 0 ? wamNum / wamDen : null;
  const gpa = gpaDen > 0 ? gpaNum / gpaDen : null;
  const band = wam != null ? gradeBandForMark(wam) : null;

  return {
    wam,
    gpa,
    countedUnits,
    totalCreditPoints: gpaDen,
    band,
  };
}

function defaultCreditPoints(course: Pick<Course, "fullName" | "shortName">): number {
  const raw = course.fullName || course.shortName || "";
  const sem = parseSemester(raw);
  if (sem.isCrossSemester && /\bthesis\b/i.test(raw)) return 12;
  return 6;
}

function parseOverviewMark(gradeText?: string): number | null {
  if (!gradeText) return null;
  const trimmed = gradeText.trim();
  if (!trimmed || trimmed === "-" || trimmed === "–") return null;
  const pct = parseScorePercent(trimmed, 100);
  if (pct != null) return Math.round(pct * 10) / 10;
  return null;
}

/**
 * Assemble editable WAM unit entries from synced courses, grade overview, assessment breakdown,
 * and persisted manual overrides/custom units.
 */
export function buildWamUnits(
  courses: readonly Course[],
  gradeOverview: readonly GradeOverviewRow[],
  assignments: readonly Assignment[],
  overrides: Record<string, WamUnitOverride> = {},
  customUnits: readonly WamUnitEntry[] = [],
): WamUnitEntry[] {
  const entries: WamUnitEntry[] = [];

  for (const c of courses) {
    if (c.isPortal) continue;
    const key = `course:${c.id}`;
    const rawName = c.fullName || c.shortName || `Course ${c.id}`;
    const code = extractUnitCode(c.shortName || rawName) || c.shortName || `UNIT${c.id}`;
    const level = inferUnitLevel(code || rawName);
    const defaultCp = defaultCreditPoints(c);

    // 1. Grade overview row match
    const ovRow = gradeOverview.find(
      (g) => (g.courseId != null && g.courseId === c.id)
        || (code && g.unit.toUpperCase().includes(code.toUpperCase())),
    );
    const overviewMark = parseOverviewMark(ovRow?.grade);

    // 2. Assessment breakdown fallback
    const courseAssignments = assignments.filter((a) => a.courseId === c.id);
    const breakdown = buildCourseGrade(courseAssignments);
    let derivedMark: number | null = overviewMark;
    let source: WamUnitEntry["source"] = overviewMark != null ? "overview" : "manual";

    if (derivedMark == null && breakdown.outcome !== "no-data" && breakdown.gradedWeight > 0) {
      if (breakdown.gradedWeight >= 99) {
        derivedMark = Math.round(breakdown.earned * 10) / 10;
        source = "breakdown";
      } else {
        // Extrapolate current average across graded items so in-progress units show an optional estimate
        const currentAvg = (breakdown.earned / breakdown.gradedWeight) * 100;
        derivedMark = Math.round(currentAvg * 10) / 10;
        source = "estimated";
      }
    }

    const userOv = overrides[key];
    const mark = userOv && "mark" in userOv ? (userOv.mark ?? null) : derivedMark;
    const creditPoints = userOv?.creditPoints ?? defaultCp;
    const included = userOv?.included ?? (mark !== null);

    entries.push({
      key,
      courseId: c.id,
      code,
      name: rawName,
      level,
      creditPoints,
      mark,
      included,
      source: userOv && "mark" in userOv ? "manual" : source,
    });
  }

  for (const custom of customUnits) {
    const userOv = overrides[custom.key];
    entries.push({
      ...custom,
      level: custom.level ?? inferUnitLevel(custom.code),
      mark: userOv && "mark" in userOv ? (userOv.mark ?? null) : custom.mark,
      creditPoints: userOv?.creditPoints ?? custom.creditPoints,
      included: userOv?.included ?? custom.included,
      isCustom: true,
    });
  }

  return entries;
}
