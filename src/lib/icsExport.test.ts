import { describe, expect, it } from "vitest";
import { buildMusterIcs, escapeIcsText, foldIcsLine, formatIcsUtc } from "./icsExport";

describe("icsExport (RFC 5545)", () => {
  it("escapes special characters and newlines", () => {
    expect(escapeIcsText("Room 1, Level 2; Clayton\nBring ID\\calculator")).toBe(
      "Room 1\\, Level 2\\; Clayton\\nBring ID\\\\calculator",
    );
  });

  it("folds lines exceeding 75 UTF-8 octets cleanly with CRLF + space", () => {
    const longLine = "SUMMARY:" + "机器学习期末复习与作业提交检查清单".repeat(5);
    const folded = foldIcsLine(longLine);
    const parts = folded.split("\r\n");
    expect(parts.length).toBeGreaterThan(1);
    const encoder = new TextEncoder();
    for (const part of parts) {
      expect(encoder.encode(part).length).toBeLessThanOrEqual(75);
    }
    expect(parts.slice(1).every((p) => p.startsWith(" "))).toBe(true);
  });

  it("generates valid CRLF VCALENDAR with stable UID, UTC timestamps, LOCATION and VALARM", () => {
    const start = Date.UTC(2026, 10, 16, 0, 0, 0);
    const end = Date.UTC(2026, 10, 16, 2, 10, 0);
    const ics = buildMusterIcs(
      [
        {
          key: "exam:fit5201:1",
          summary: "FIT5201 Final Exam",
          startMs: start,
          endMs: end,
          location: "Caulfield, Building H, Seat 42",
          description: "Bring student ID",
          category: "EXAM",
        },
      ],
      { dtstampMs: Date.UTC(2026, 10, 1, 12, 0, 0), alarmMinutes: [1440, 60] },
    );

    expect(ics.endsWith("\r\n")).toBe(true);
    expect(ics).not.toMatch(/[^\r]\n/);
    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain("UID:muster-exam-fit5201-1@muster.local\r\n");
    expect(ics).toContain(`DTSTART:${formatIcsUtc(start)}\r\n`);
    expect(ics).toContain(`DTEND:${formatIcsUtc(end)}\r\n`);
    expect(ics).toContain("LOCATION:Caulfield\\, Building H\\, Seat 42\r\n");
    expect(ics).toContain("TRIGGER:-PT1440M\r\n");
    expect(ics).toContain("TRIGGER:-PT60M\r\n");
    expect(ics).toContain("END:VCALENDAR\r\n");
  });
});
