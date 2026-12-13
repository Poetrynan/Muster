import { useAppStore } from "../stores/useAppStore";
import {
  fetchIcsTimetable,
  fetchTimetable,
  parseIcsTimetable,
  type ClassSession,
  type Course,
} from "./api";

export interface TimetableSyncOutcome {
  ok: boolean;
  count: number;
  notModified?: boolean;
  error?: string;
}

let inFlight: Promise<TimetableSyncOutcome> | undefined;

function attachCourseId(session: ClassSession, courses: Course[]): ClassSession {
  const code = session.courseCode.trim().toUpperCase();
  if (!code) return session;
  const match = courses.find((c) => {
    const candidate =
      (c.shortName?.match(/[A-Z]{3}\d{4}/i)?.[0] ??
        c.fullName?.match(/[A-Z]{3}\d{4}/i)?.[0] ??
        "").toUpperCase();
    return candidate === code;
  });
  return match ? { ...session, courseId: match.id } : session;
}

/** Merge Monash Student Portal classes and optional Allocate+ `.ics` classes, deduplicating
 *  identical `(courseCode, startAt, activityType)` slots while preserving Portal priority. */
export function mergeTimetableSessions(
  portalClasses: ClassSession[],
  icsClasses: ClassSession[],
  courses: Course[]
): ClassSession[] {
  const seen = new Set<string>();
  const merged: ClassSession[] = [];
  const keyOf = (s: ClassSession) =>
    `${s.courseCode.toUpperCase()}::${s.date}::${s.startTime}::${s.activityType.toLowerCase()}`;

  for (const item of [...portalClasses, ...icsClasses]) {
    const key = keyOf(item);
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(attachCourseId(item, courses));
  }
  merged.sort((a, b) => a.startAt.localeCompare(b.startAt));
  return merged;
}

/** Find the currently running class or the soonest upcoming class. */
export function findCurrentOrNextClass(
  sessions: ClassSession[],
  nowMs: number = Date.now()
): { status: "live" | "upcoming"; session: ClassSession; diffMinutes: number } | null {
  for (const s of sessions) {
    const startMs = Date.parse(s.startAt);
    const endMs = Date.parse(s.endAt);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) continue;
    if (nowMs >= startMs && nowMs < endMs) {
      return {
        status: "live",
        session: s,
        diffMinutes: Math.max(1, Math.ceil((endMs - nowMs) / 60_000)),
      };
    }
    if (startMs > nowMs) {
      return {
        status: "upcoming",
        session: s,
        diffMinutes: Math.max(1, Math.ceil((startMs - nowMs) / 60_000)),
      };
    }
  }
  return null;
}

/** Sync Allocate+ timetable from Monash Student Portal (and refresh configured `.ics` feed if set). */
export function refreshTimetable(forceCheck = false): Promise<TimetableSyncOutcome> {
  if (inFlight) return inFlight;
  const initial = useAppStore.getState();
  if (
    !forceCheck &&
    initial.timetableAttemptedAt !== undefined &&
    Date.now() - initial.timetableAttemptedAt < 300_000
  ) {
    const existingCount = mergeTimetableSessions(
      initial.timetableClasses,
      initial.timetableIcsClasses,
      initial.courses
    ).length;
    return Promise.resolve({ ok: true, count: existingCount, notModified: true });
  }
  useAppStore.setState({
    timetableLoadStatus: "loading",
    timetableError: null,
    timetableAttemptedAt: Date.now(),
  });
  const account = initial.user?.id;

  inFlight = (async (): Promise<TimetableSyncOutcome> => {
    try {
      const classes = await fetchTimetable(initial.timetableFetched && !forceCheck);
      const current = useAppStore.getState();
      if (current.user?.id !== account) {
        return { ok: true, count: 0, notModified: true };
      }
      let notModified = false;
      if (classes === null) {
        notModified = true;
        useAppStore.setState({
          timetableCheckedAt: new Date().toISOString(),
          timetableLoadStatus: "success",
          timetableError: null,
        });
      } else {
        current.setTimetableClasses(classes.map((c) => attachCourseId(c, current.courses)));
      }
      // Also refresh saved Allocate+ .ics feed if user configured one
      if (current.timetableIcsUrl) {
        try {
          const icsList = await fetchIcsTimetable(current.timetableIcsUrl);
          if (useAppStore.getState().user?.id === account) {
            useAppStore.getState().setTimetableIcsClasses(
              icsList.map((c) => attachCourseId(c, useAppStore.getState().courses)),
              current.timetableIcsUrl
            );
          }
        } catch {
          /* keep cached .ics copy on transient error */
        }
      }
      const latest = useAppStore.getState();
      const total = mergeTimetableSessions(
        latest.timetableClasses,
        latest.timetableIcsClasses,
        latest.courses
      ).length;
      return { ok: true, count: total, notModified };
    } catch (error) {
      const current = useAppStore.getState();
      const msg = error instanceof Error ? error.message : String(error);
      if (current.user?.id === account) {
        useAppStore.setState({
          timetableLoadStatus: "error",
          timetableError: msg,
        });
      }
      return { ok: false, count: 0, error: msg };
    } finally {
      inFlight = undefined;
    }
  })();

  return inFlight;
}

export async function subscribeTimetableIcsUrl(url: string): Promise<number> {
  const trimmed = url.trim();
  const list = await fetchIcsTimetable(trimmed);
  const current = useAppStore.getState();
  const mapped = list.map((c) => attachCourseId(c, current.courses));
  current.setTimetableIcsClasses(mapped, trimmed);
  return mapped.length;
}

export async function importTimetableIcsFile(rawContent: string): Promise<number> {
  const list = await parseIcsTimetable(rawContent);
  const current = useAppStore.getState();
  const mapped = list.map((c) => attachCourseId(c, current.courses));
  current.setTimetableIcsClasses(mapped);
  return mapped.length;
}
