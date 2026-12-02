import type { AcademicTerm } from "../services/api";

// Offline starting data from https://www.monash.edu/students/admin/dates/summary-dates
export const bundledAcademicTerms: readonly AcademicTerm[] = [
  {
    key: "2026-S1",
    teachingStart: "2026-03-02",
    teachingEnd: "2026-05-29",
    breakStart: "2026-04-06",
    breakEnd: "2026-04-10",
    termEnd: "2026-06-26",
    resultsPublished: "2026-07-13",
  },
  {
    key: "2026-S2",
    teachingStart: "2026-07-27",
    teachingEnd: "2026-10-23",
    breakStart: "2026-09-21",
    breakEnd: "2026-09-25",
    termEnd: "2026-11-18",
    resultsPublished: "2026-12-03",
  },
  {
    key: "2027-S1",
    teachingStart: "2027-03-01",
    teachingEnd: "2027-05-28",
    breakStart: "2027-03-29",
    breakEnd: "2027-04-02",
    termEnd: "2027-06-25",
    resultsPublished: "2027-07-12",
  },
  {
    key: "2027-S2",
    teachingStart: "2027-07-26",
    teachingEnd: "2027-10-22",
    breakStart: "2027-09-20",
    breakEnd: "2027-09-24",
    termEnd: "2027-11-19",
    resultsPublished: "2027-12-06",
  },
  {
    key: "2028-S1",
    teachingStart: "2028-02-28",
    teachingEnd: "2028-05-26",
    breakStart: "2028-04-17",
    breakEnd: "2028-04-21",
    termEnd: "2028-06-23",
    resultsPublished: "2028-07-10",
  },
  {
    key: "2028-S2",
    teachingStart: "2028-07-24",
    teachingEnd: "2028-10-20",
    breakStart: "2028-09-18",
    breakEnd: "2028-09-22",
    termEnd: "2028-11-17",
    resultsPublished: "2028-12-04",
  },
];

export const CALENDAR_CACHE_KEY = "muster.monashAcademicCalendar";

function isIsoDateInYear(date: unknown, yearPrefix: string): date is string {
  return (
    typeof date === "string"
    && /^\d{4}-\d{2}-\d{2}$/.test(date)
    && date.startsWith(yearPrefix)
    && Number.isFinite(Date.parse(date))
    && new Date(date).toISOString().slice(0, 10) === date
  );
}

export function isAcademicTerm(value: unknown): value is AcademicTerm {
  if (!value || typeof value !== "object") return false;
  const {
    key,
    teachingStart,
    teachingEnd,
    breakStart,
    breakEnd,
    termEnd,
    resultsPublished,
  } = value as Partial<AcademicTerm>;
  if (typeof key !== "string" || !/^\d{4}-S[12]$/.test(key)) return false;
  const yearPrefix = key.slice(0, 4);
  const dates = [teachingStart, breakStart, breakEnd, teachingEnd];
  if (!dates.every((date) => isIsoDateInYear(date, yearPrefix))) return false;
  if (dates.join() !== [...dates].sort().join()) return false;
  if (termEnd !== undefined && (!isIsoDateInYear(termEnd, yearPrefix) || termEnd < teachingEnd!)) {
    return false;
  }
  const resultsFloor = termEnd ?? teachingEnd!;
  if (
    resultsPublished !== undefined
    && (!isIsoDateInYear(resultsPublished, yearPrefix) || resultsPublished < resultsFloor)
  ) {
    return false;
  }
  return true;
}

export function mergeTerms(
  previous: readonly AcademicTerm[],
  incoming: readonly AcademicTerm[],
): AcademicTerm[] {
  const byKey = new Map<string, AcademicTerm>();
  for (const term of previous) {
    byKey.set(term.key, term);
  }
  for (const term of incoming) {
    const existing = byKey.get(term.key);
    byKey.set(term.key, {
      ...term,
      termEnd: term.termEnd ?? existing?.termEnd,
      resultsPublished: term.resultsPublished ?? existing?.resultsPublished,
    });
  }
  return [...byKey.values()];
}

function loadCalendar(): { fetchedAt: number; terms: AcademicTerm[] } {
  try {
    const cache = JSON.parse(localStorage.getItem(CALENDAR_CACHE_KEY) ?? "null");
    if (
      cache
      && typeof cache.fetchedAt === "number"
      && cache.fetchedAt <= Date.now()
      && Array.isArray(cache.terms)
      && cache.terms.every(isAcademicTerm)
    ) {
      return cache;
    }
  } catch {
    // A missing or unreadable local cache is safe to ignore.
  }
  return { fetchedAt: 0, terms: [] };
}

const cached = loadCalendar();
let terms: AcademicTerm[] = mergeTerms(bundledAcademicTerms, cached.terms);
const listeners = new Set<() => void>();

export function getAcademicTerms(): readonly AcademicTerm[] {
  return terms;
}

export function getCachedCalendarFetchedAt(): number {
  return cached.fetchedAt;
}

export function applyAcademicTerms(incoming: readonly AcademicTerm[]): void {
  const fetchedAt = Date.now();
  terms = mergeTerms(terms, incoming);
  try {
    localStorage.setItem(CALENDAR_CACHE_KEY, JSON.stringify({ fetchedAt, terms }));
  } catch {
    // Keep using the refreshed dates when storage is unavailable.
  }
  listeners.forEach((listener) => listener());
}

export function subscribeAcademicTerms(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function formatLocalDate(now: Date = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function addDaysToIsoDate(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/**
 * Date on which a standard Monash semester officially finishes (inclusive):
 * official results release date when known, else buffered after term/teaching end.
 */
export function getTermCompletionDate(term: AcademicTerm): string {
  if (term.resultsPublished) return term.resultsPublished;
  if (term.termEnd) return addDaysToIsoDate(term.termEnd, 17);
  return addDaysToIsoDate(term.teachingEnd, 45);
}

export function getFallbackTermCompletionDate(year: number, sem: 1 | 2): string {
  return sem === 1 ? `${year}-07-15` : `${year}-12-10`;
}

/**
 * Infer the current standard Monash term key (`YYYY-S1` / `YYYY-S2`) from the academic calendar.
 * A semester stays active through its official results release date, then advances to the next term.
 */
export function inferCalendarTermKey(
  calendar: readonly AcademicTerm[] = getAcademicTerms(),
  now: Date = new Date(),
): string {
  const today = formatLocalDate(now);
  const sorted = [...calendar].sort((a, b) => a.teachingStart.localeCompare(b.teachingStart));
  const idx = sorted.findIndex((term) => today <= getTermCompletionDate(term));
  if (
    idx !== -1
    && (today >= sorted[idx].teachingStart
      || idx > 0
      || sorted[idx].key.startsWith(`${now.getFullYear()}-`))
  ) {
    return sorted[idx].key;
  }

  const year = now.getFullYear();
  if (today <= getFallbackTermCompletionDate(year, 1)) return `${year}-S1`;
  if (today <= getFallbackTermCompletionDate(year, 2)) return `${year}-S2`;
  return `${year + 1}-S1`;
}
