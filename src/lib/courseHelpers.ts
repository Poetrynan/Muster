import type { AcademicTerm, Course } from "../services/api";
import { formatLocalDate, getAcademicTerms, inferCalendarTermKey } from "./academicCalendarData";

export interface SemesterInfo {
  key: string;              // e.g. "2026-S1", "2025-S2", "other"
  label: string;            // e.g. "2026 S1", "S2 2026 - S1 2027", "Other"
  year: number | null;
  termNumber: number;       // 1 = S1, 2 = S2, 3 = Summer, 4 = Winter, 0 = Other
  isCrossSemester: boolean;
  sortWeight: number;       // Higher is newer, e.g. 20261 for 2026 S1
  spannedSemesters?: string[]; // e.g. ["2026-S2", "2027-S1"]
}

const TERM_RE = /\bS([12])\s*[\u002D\u2013\u2014_]?\s*(\d{4})\b|\b(\d{4})\s*[\u002D\u2013\u2014_]?\s*S([12])\b/i;
const CROSS_TERM_RE = /\bS([12])\s*(\d{4})\s*[\u002D\u2013\u2014_]\s*S([12])\s*(\d{4})\b/i;
const SUMMER_WINTER_RE = /\b(Summer|Winter)\s*[\u002D\u2013\u2014_]?\s*(\d{4})\b/i;

/**
 * Extract structured semester information from a course name.
 * Handles "FIT5215 Deep learning - S2 2025", "FIT9132 - S1 2026",
 * "Thesis - S1 2026 - S2 2026", "Thesis - S2 2026 - S1 2027",
 * "Summer 2026", and portal / ongoing units.
 */
export function parseSemester(courseName: string): SemesterInfo {
  if (!courseName) {
    return {
      key: "other",
      label: "Other",
      year: null,
      termNumber: 0,
      isCrossSemester: false,
      sortWeight: 0,
    };
  }

  // 1. Cross-semester pattern: S1 2026 - S2 2026 or S2 2026 - S1 2027
  const crossMatch = courseName.match(CROSS_TERM_RE);
  if (crossMatch) {
    const t1 = parseInt(crossMatch[1], 10);
    const y1 = parseInt(crossMatch[2], 10);
    const t2 = parseInt(crossMatch[3], 10);
    const y2 = parseInt(crossMatch[4], 10);
    const endYear = Math.max(y1, y2);
    return {
      key: `${y1}-S${t1}-${y2}-S${t2}`,
      label: `S${t1} ${y1} - S${t2} ${y2}`,
      year: endYear,
      termNumber: t2,
      isCrossSemester: true,
      spannedSemesters: [`${y1}-S${t1}`, `${y2}-S${t2}`],
      // Sort weight slightly lower than standard S2/S1 of that ending term
      // so primary single-term pills render before cross-term pills.
      sortWeight: endYear * 10 + t2 - 0.1,
    };
  }

  // 2. Standard semester pattern: S1 2026 or 2026 S1
  const stdMatch = courseName.match(TERM_RE);
  if (stdMatch) {
    const termNum = parseInt(stdMatch[1] || stdMatch[4], 10);
    const year = parseInt(stdMatch[2] || stdMatch[3], 10);
    const key = `${year}-S${termNum}`;
    return {
      key,
      label: `${year} S${termNum}`,
      year,
      termNumber: termNum,
      isCrossSemester: false,
      spannedSemesters: [key],
      sortWeight: year * 10 + termNum,
    };
  }

  // 3. Summer / Winter semester pattern
  const swMatch = courseName.match(SUMMER_WINTER_RE);
  if (swMatch) {
    const termType = swMatch[1].toLowerCase();
    const year = parseInt(swMatch[2], 10);
    const termNum = termType === "summer" ? 3 : 4;
    return {
      key: `${year}-${termType}`,
      label: `${year} ${swMatch[1]}`,
      year,
      termNumber: termNum,
      isCrossSemester: false,
      spannedSemesters: [`${year}-${termType}`],
      sortWeight: year * 10 + (termType === "summer" ? 0.5 : 2.5),
    };
  }

  return {
    key: "other",
    label: "Other",
    year: null,
    termNumber: 0,
    isCrossSemester: false,
    sortWeight: 0,
  };
}

/**
 * Check if a course is active in the given semester.
 * Handles both exact semester matches and cross-semester units spanning this semester.
 * E.g., if targetSemesterKey is "2026-S2":
 * - A course with "2026-S2" returns true.
 * - A course with "2026-S1-2026-S2" returns true (because it spans through S2 2026).
 * - A course with "2026-S2-2027-S1" returns true (because it spans through S2 2026).
 */
export function isCourseInSemester(sem: SemesterInfo, targetSemesterKey: string): boolean {
  if (targetSemesterKey === "all") return true;
  if (sem.key === targetSemesterKey) return true;
  if (sem.spannedSemesters && sem.spannedSemesters.includes(targetSemesterKey)) {
    return true;
  }
  return false;
}

/**
 * Automatically infer the current active semester key based on:
 * 1. Monash University academic calendar (a term stays active through its official results release date).
 * 2. Exact match against standard semesters the student is enrolled in (e.g. 2026-S2).
 * 3. Cross-semester units spanning the calendar term.
 * 4. Fallback to the newest semester present in the student's courses (e.g. before next term opens).
 */
export function inferActiveSemesterKey(
  courses: Course[],
  calendar: readonly AcademicTerm[] = getAcademicTerms(),
  now: Date = new Date()
): string {
  const naturalKey = inferCalendarTermKey(calendar, now);

  const availableSemesters = courses.map((c) => parseSemester(c.fullName || c.shortName || ""));

  // 1. Strict exact match on standard primary semester (e.g. 2026-S2) - HIGHEST priority!
  const exactMatch = availableSemesters.find((s) => s.key === naturalKey && !s.isCrossSemester);
  if (exactMatch) {
    return exactMatch.key;
  }

  // 2. Cross-semester match spanning naturalKey when no standard naturalKey courses exist yet:
  //    During the summer/winter break BEFORE `naturalKey`'s teachingStart (e.g. Dec 4–Feb 28
  //    before 2027-S1 begins on Mar 1), do not let a year-long thesis like "S2 2026 - S1 2027"
  //    hide the student's immediately preceding semester standard units (e.g. FIT5201 S2 2026)
  //    before standard 2027-S1 units open on Moodle.
  const crossMatch = availableSemesters.find((s) => s.isCrossSemester && s.spannedSemesters?.includes(naturalKey));
  if (crossMatch) {
    const naturalTerm = calendar.find((term) => term.key === naturalKey);
    const beforeNaturalTeaching = Boolean(naturalTerm && formatLocalDate(now) < naturalTerm.teachingStart);
    const hasPrecedingStandard = beforeNaturalTeaching && availableSemesters.some((s) =>
      !s.isCrossSemester && s.sortWeight > 0 && crossMatch.spannedSemesters?.includes(s.key) && s.key !== naturalKey
    );
    if (!hasPrecedingStandard) {
      return naturalKey;
    }
  }

  // 3. Fallback: newest semester present in the student's courses
  //    Prefer standard single-semester units over cross-semester spanning end terms when
  //    a cross-semester unit spans into an unopened future term during break.
  const validStandard = availableSemesters.filter((s) => !s.isCrossSemester && s.sortWeight > 0);
  const validSemesters = availableSemesters.filter((s) => s.sortWeight > 0);
  if (validSemesters.length > 0) {
    if (crossMatch && validStandard.length > 0) {
      validStandard.sort((a, b) => b.sortWeight - a.sortWeight);
      return validStandard[0].key;
    }
    validSemesters.sort((a, b) => b.sortWeight - a.sortWeight);
    const top = validSemesters[0];
    if (!top.isCrossSemester) {
      return top.key;
    }
    return top.spannedSemesters?.[top.spannedSemesters.length - 1] ?? top.key;
  }

  return "all";
}

export interface SemesterTabOption {
  key: string;
  label: string;
  count: number;
  isCurrent?: boolean;
}

/**
 * Extract all unique semester tabs for filtering, sorted from newest to oldest.
 */
export function getSemesterTabs(
  courses: Course[],
  hiddenCourseIds: number[] = [],
  calendar: readonly AcademicTerm[] = getAcademicTerms(),
  now: Date = new Date()
): SemesterTabOption[] {
  const activeCourses = courses.filter((c) => !hiddenCourseIds.includes(c.id));
  const currentKey = inferActiveSemesterKey(activeCourses, calendar, now);

  const termMap = new Map<string, { label: string; count: number; sortWeight: number }>();

  for (const c of activeCourses) {
    const sem = parseSemester(c.fullName || c.shortName || "");
    const existing = termMap.get(sem.key) || { label: sem.label, count: 0, sortWeight: sem.sortWeight };
    existing.count += 1;
    termMap.set(sem.key, existing);
  }

  const terms = Array.from(termMap.entries()).map(([key, data]) => ({
    key,
    label: data.label,
    count: data.count,
    sortWeight: data.sortWeight,
    isCurrent: key === currentKey,
  }));

  // Sort descending by sortWeight (newest first)
  terms.sort((a, b) => b.sortWeight - a.sortWeight);

  return terms;
}


/**
 * Decide whether a course belongs to the CURRENT semester for to-do/AI purposes.
 * Layered checks:
 *  1. Parseable name -> exact/spanning membership via isCourseInSemester (authoritative).
 *  2. Unparseable name (portal, or the TRUNCATED Moodle dropdown text like
 *     "FIT4005-FIT5125 IT research and innovation meth...") -> fall back to evidence:
 *     if the course's most recent assignment due date is older than 120 days, treat
 *     the course as stale (its real name would carry a past semester token; the
 *     truncated one just can't show it). Conservative default stays active.
 */
export function isCourseActiveForSemester(
  courseName: string | undefined,
  currentSemesterKey: string,
  latestDueMs?: number
): boolean {
  const sem = parseSemester(courseName || "");
  if (sem.key !== "other") {
    return isCourseInSemester(sem, currentSemesterKey);
  }
  // Name carries no semester info. Portal pages (id=1) never do; truncated names
  // lose the "- S2 2025" tail. Use the newest due date as a staleness signal.
  if (latestDueMs != null && Number.isFinite(latestDueMs)) {
    const STALE_MS = 120 * 24 * 60 * 60 * 1000; // ~4 months: one full term + exams
    return Date.now() - latestDueMs < STALE_MS;
  }
  return true;
}