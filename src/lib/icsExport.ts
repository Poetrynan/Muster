export interface IcsExportEvent {
  key: string;
  summary: string;
  startMs: number;
  endMs?: number;
  location?: string;
  description?: string;
  url?: string;
  category?: string;
}

export function escapeIcsText(value: string): string {
  return String(value ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

const textEncoder = new TextEncoder();

/** Fold an iCalendar content line so no line exceeds 75 UTF-8 octets (RFC 5545 §3.1). */
export function foldIcsLine(line: string): string {
  if (textEncoder.encode(line).length <= 75) return line;
  const chunks: string[] = [];
  let current = "";
  let currentBytes = 0;
  let maxBytes = 75;

  for (const ch of line) {
    const chBytes = textEncoder.encode(ch).length;
    if (currentBytes + chBytes > maxBytes && current.length > 0) {
      chunks.push(current);
      current = ch;
      currentBytes = chBytes;
      maxBytes = 74; // Continuation lines start with a single leading space (1 octet)
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }
  if (current) chunks.push(current);
  return chunks.join("\r\n ");
}

export function formatIcsUtc(tsMs: number): string {
  const d = new Date(tsMs);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
}

export function buildMusterIcs(
  events: readonly IcsExportEvent[],
  opts?: { calendarName?: string; alarmMinutes?: number[]; dtstampMs?: number },
): string {
  const calendarName = opts?.calendarName || "Muster Monash Schedule";
  const alarmMinutes = opts?.alarmMinutes ?? [1440, 60];
  const dtstamp = formatIcsUtc(opts?.dtstampMs ?? Date.now());

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Muster//Monash Study Companion//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    foldIcsLine(`X-WR-CALNAME:${escapeIcsText(calendarName)}`),
  ];

  for (const ev of events) {
    if (!Number.isFinite(ev.startMs) || ev.startMs <= 0) continue;
    const endMs = ev.endMs && Number.isFinite(ev.endMs) && ev.endMs > ev.startMs
      ? ev.endMs
      : ev.startMs + 30 * 60_000;
    const safeKey = ev.key.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "event";

    lines.push("BEGIN:VEVENT");
    lines.push(foldIcsLine(`UID:muster-${safeKey}@muster.local`));
    lines.push(`DTSTAMP:${dtstamp}`);
    lines.push(`DTSTART:${formatIcsUtc(ev.startMs)}`);
    lines.push(`DTEND:${formatIcsUtc(endMs)}`);
    lines.push(foldIcsLine(`SUMMARY:${escapeIcsText(ev.summary)}`));
    if (ev.location) lines.push(foldIcsLine(`LOCATION:${escapeIcsText(ev.location)}`));
    if (ev.description) lines.push(foldIcsLine(`DESCRIPTION:${escapeIcsText(ev.description)}`));
    if (ev.url) lines.push(foldIcsLine(`URL:${ev.url}`));
    if (ev.category) lines.push(foldIcsLine(`CATEGORIES:${escapeIcsText(ev.category)}`));

    for (const mins of alarmMinutes) {
      if (!(mins > 0)) continue;
      lines.push("BEGIN:VALARM");
      lines.push("ACTION:DISPLAY");
      lines.push(foldIcsLine(`DESCRIPTION:${escapeIcsText(ev.summary)}`));
      lines.push(`TRIGGER:-PT${Math.round(mins)}M`);
      lines.push("END:VALARM");
    }
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}

export async function exportCalendarIcs(filename: string, icsContent: string): Promise<boolean> {
  const safeName = filename.endsWith(".ics") ? filename : `${filename}.ics`;
  if (typeof window !== "undefined" && "__TAURI_INTERNALS__" in window) {
    const { save } = await import("@tauri-apps/plugin-dialog");
    const targetPath = await save({
      defaultPath: safeName,
      filters: [{ name: "iCalendar", extensions: ["ics"] }],
    });
    if (!targetPath) return false;
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke("write_ics_file", { path: targetPath, content: icsContent });
    return true;
  }

  const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = safeName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return true;
}
