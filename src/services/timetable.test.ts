import { describe, expect, it } from "vitest";
import type { ClassSession, Course } from "./api";
import { findCurrentOrNextClass, mergeTimetableSessions } from "./timetable";

const makeClass = (overrides: Partial<ClassSession> = {}): ClassSession => ({
  id: "c1",
  courseCode: "FIT5201",
  courseName: "Machine learning",
  activityType: "Workshop",
  date: "2026-08-10",
  startTime: "10:00",
  endTime: "12:00",
  startAt: "2026-08-10T00:00:00Z",
  endAt: "2026-08-10T02:00:00Z",
  location: "Bldg 63 G11",
  source: "portal",
  ...overrides,
});

describe("timetable service helpers", () => {
  it("merges portal and ics classes, deduplicates identical slots, and binds courseId", () => {
    const courses: Course[] = [
      { id: 46961, shortName: "FIT5201", fullName: "FIT5201 Machine learning - S2 2026", category: "", visible: true },
    ];
    const portal = [makeClass({ id: "p1", source: "portal" })];
    const ics = [
      makeClass({ id: "i1", source: "ics" }), // duplicate slot -> skipped
      makeClass({
        id: "i2",
        courseCode: "FIT5122",
        activityType: "Lecture",
        startTime: "14:00",
        endTime: "16:00",
        startAt: "2026-08-10T04:00:00Z",
        endAt: "2026-08-10T06:00:00Z",
        source: "ics",
      }),
    ];
    const merged = mergeTimetableSessions(portal, ics, courses);
    expect(merged).toHaveLength(2);
    expect(merged[0].source).toBe("portal");
    expect(merged[0].courseId).toBe(46961);
    expect(merged[1].courseCode).toBe("FIT5122");
  });

  it("detects live vs upcoming next class accurately", () => {
    const list = [
      makeClass({
        id: "a",
        startAt: "2026-08-10T00:00:00Z",
        endAt: "2026-08-10T02:00:00Z",
      }),
      makeClass({
        id: "b",
        startAt: "2026-08-10T04:00:00Z",
        endAt: "2026-08-10T06:00:00Z",
      }),
    ];
    const live = findCurrentOrNextClass(list, Date.parse("2026-08-10T01:30:00Z"));
    expect(live?.status).toBe("live");
    expect(live?.session.id).toBe("a");
    expect(live?.diffMinutes).toBe(30);

    const upcoming = findCurrentOrNextClass(list, Date.parse("2026-08-10T03:15:00Z"));
    expect(upcoming?.status).toBe("upcoming");
    expect(upcoming?.session.id).toBe("b");
    expect(upcoming?.diffMinutes).toBe(45);
  });
});
