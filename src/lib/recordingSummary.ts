export interface TimestampAnchor {
  label: string;
  seconds: number;
}

/** Parse `[MM:SS]`, `[H:MM:SS]`, `MM:SS` or `HH:MM:SS` into total seconds. */
export function parseTimestampToSeconds(raw: string): number | null {
  const cleaned = raw.trim().replace(/^\[|\]$/g, "");
  const m = cleaned.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return null;
  if (m[3] !== undefined) {
    const h = parseInt(m[1], 10);
    const min = parseInt(m[2], 10);
    const sec = parseInt(m[3], 10);
    if (min >= 60 || sec >= 60) return null;
    return h * 3600 + min * 60 + sec;
  }
  const min = parseInt(m[1], 10);
  const sec = parseInt(m[2], 10);
  if (sec >= 60) return null;
  return min * 60 + sec;
}

/** Format seconds into `MM:SS` or `HH:MM:SS`. */
export function formatSecondsAsTimestamp(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(rem)}` : `${pad(m)}:${pad(rem)}`;
}

/** Build a Monash Panopto Viewer URL that jumps directly to `?start=<seconds>`. */
export function buildPanoptoJumpUrl(recordingUrl: string, seconds: number): string {
  try {
    const url = new URL(recordingUrl);
    if (url.pathname.toLowerCase().includes("embed.aspx")) {
      url.pathname = url.pathname.replace(/embed\.aspx/i, "Viewer.aspx");
    }
    url.searchParams.set("start", String(Math.max(0, Math.floor(seconds))));
    return url.toString();
  } catch {
    const sep = recordingUrl.includes("?") ? "&" : "?";
    return `${recordingUrl}${sep}start=${Math.max(0, Math.floor(seconds))}`;
  }
}

/** Extract all unique `[MM:SS]` / `[HH:MM:SS]` timestamp anchors cited in an AI summary. */
export function extractTimestampAnchors(markdown: string): TimestampAnchor[] {
  const re = /\[(\d{1,2}:\d{2}(?::\d{2})?)\]/g;
  const seen = new Set<number>();
  const out: TimestampAnchor[] = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(markdown)) !== null) {
    const secs = parseTimestampToSeconds(match[1]);
    if (secs === null || seen.has(secs)) continue;
    seen.add(secs);
    out.push({ label: formatSecondsAsTimestamp(secs), seconds: secs });
  }
  return out.sort((a, b) => a.seconds - b.seconds);
}

/** Infer week number from a lecture recording title (e.g., "Week 5 Lecture" / "W05" / "Lec 3"). */
export function inferRecordingWeek(title: string): number | null {
  const m =
    title.match(/\b(?:week|wk)\s*0*(\d{1,2})\b/i) ??
    title.match(/\bW0*(\d{1,2})\b/) ??
    title.match(/第\s*(\d{1,2})\s*周/);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return n >= 1 && n <= 16 ? n : null;
}

export function buildCatchUpPrompt(params: {
  courseName: string;
  recordingTitle: string;
  transcriptText: string;
  slideExcerpts: { fileName: string; excerpt: string }[];
  lang: string;
}): string {
  const langInstruction =
    params.lang === "zh"
      ? "请用简体中文作答，专业术语可保留英文括号对照。"
      : params.lang === "ja"
        ? "日本語で回答してください（専門用語は英語併記可）。"
        : params.lang === "ko"
          ? "한국어로 답변해 주세요 (전공 용어는 영어 병기 가능)."
          : "Respond in concise, clear English.";

  const slidesBlock =
    params.slideExcerpts.length > 0
      ? `\n\n--- MATCHED LOCAL WEEK SLIDES ---\n${params.slideExcerpts
          .map((s) => `### ${s.fileName}\n${s.excerpt}`)
          .join("\n\n")}`
      : "";

  return `You are an elite Monash University study coach creating a **5-Minute Lecture Catch-Up Brief** for a student who missed or needs to rapidly review a recorded lecture.
${langInstruction}

Course: ${params.courseName}
Recording: ${params.recordingTitle}

CRITICAL RULES:
1. Ground EVERY point strictly in the provided timestamped transcript (and local slides if provided). Never invent assignments, deadlines, or exam claims not mentioned.
2. Whenever you highlight a key concept, worked example, lecturer emphasis, assignment hint, or exam tip, ALWAYS cite the exact timestamp from the transcript in square brackets like [12:34] or [01:05:10] so the student can click and jump straight to that second in Panopto.
3. Structure the response cleanly with Markdown headings:
   - **## 1. 5-Minute Core Summary** (3–6 bullet points capturing the main thread, key definitions, and formulas)
   - **## 2. Verbal Highlights, Exam & Assignment Hints** (things the lecturer emphasized verbally or warned students about — each with a clickable [MM:SS] timestamp; if none were explicitly mentioned, summarize the highest-yield walkthrough moments with timestamps)
   ${params.slideExcerpts.length > 0 ? "- **## 3. Beyond the Slides** (important explanations or caveats the lecturer gave verbally that aren't obvious from the slide bullets alone, with [MM:SS] timestamps)" : ""}
   - **## ${params.slideExcerpts.length > 0 ? "4" : "3"}. Quick Self-Check (3 Questions)** (3 concise conceptual/applied check questions with brief answer keys)

--- TIMESTAMPED LECTURE TRANSCRIPT ---
${params.transcriptText}${slidesBlock}`;
}
