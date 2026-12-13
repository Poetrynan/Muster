import { expect, it } from "vitest";
import { allocateStudentUrl, isMonashHost, monashHandbookUnitUrl, opensInApp } from "./monashLinks";

it("links Allocate+ to the instance for the current teaching year", () => {
  expect(allocateStudentUrl(new Date(2026, 10, 22))).toBe("https://my-timetable.monash.edu/even/student");
  expect(allocateStudentUrl(new Date(2027, 0, 10))).toBe("https://my-timetable.monash.edu/odd/student");
  expect(opensInApp(allocateStudentUrl(new Date(2026, 10, 22)))).toBe(true);
});

it("treats Monash-owned hosts (all campuses) as signed-in hosts", () => {
  for (const host of [
    "monash.edu",
    "www.monash.edu",
    "learning.monash.edu",
    "eassessment.monash.edu",
    "my.monash.edu.au",
    "attendance.monash.edu.my",
    "home.student.monash",
  ]) {
    expect(isMonashHost(host), host).toBe(true);
  }
});

it("rejects look-alikes and third-party sites", () => {
  for (const host of ["notmonash.edu", "monash.edu.evil.com", "edstem.org", "monsu.org", "studentvip.com.au", "monashclubs.org"]) {
    expect(isMonashHost(host), host).toBe(false);
  }
});

it("only opens https Monash links in the app", () => {
  expect(opensInApp("https://home.student.monash/")).toBe(true);
  expect(opensInApp("https://www.monash.edu/students/admin/timetables/allocate/login")).toBe(true);
  expect(opensInApp("http://www.monash.edu/library")).toBe(false);
  expect(opensInApp("https://monsu.org/")).toBe(false);
  expect(opensInApp("not a url")).toBe(false);
});

it("builds year-aware Monash Handbook URLs for coded units and ignores uncoded titles", () => {
  expect(monashHandbookUnitUrl("FIT5201 Machine learning - S2 2026", 2027)).toBe(
    "https://handbook.monash.edu/2027/units/FIT5201?year=2027"
  );
  expect(monashHandbookUnitUrl("fit4005-fit5125", 2026)).toBe(
    "https://handbook.monash.edu/2026/units/FIT4005?year=2026"
  );
  expect(monashHandbookUnitUrl("Master and Honours Thesis", 2026)).toBeNull();
  expect(monashHandbookUnitUrl(null, 2026)).toBeNull();
  expect(opensInApp("https://handbook.monash.edu/2027/units/FIT5201?year=2027")).toBe(true);
});
