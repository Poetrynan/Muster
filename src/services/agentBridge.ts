/**
 * Agent bridge — mirrors Muster's synced store into
 * `<data dir>/muster/claude-snapshot.json` so an MCP client (Claude Desktop, Cursor,
 * Codex, ...) can read the user's units through `Muster --mcp`.
 *
 * Only course data goes into the snapshot. Settings are never copied (they hold the AI
 * API key), apart from the download folder and the list of hidden units.
 *
 * It also picks up two requests the MCP server sends to the running app:
 * - `Muster --sync-now`: run the normal background sync.
 * - `Muster --download-plan <file>`: run a validated download plan through the normal
 *   download manager (skipExisting, per-course/per-week folders), then write the result
 *   to `mcp-jobs/status.json`.
 */
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { useAppStore, type AppState } from "../stores/useAppStore";
import { inferActiveSemesterKey, isCourseInSemester, parseSemester } from "../lib/courseHelpers";

const isTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

/** Store slices the snapshot is built from; a change to any of them triggers a write. */
const WATCHED: (keyof AppState)[] = [
  "user",
  "courses",
  "assignments",
  "announcements",
  "readAnnouncementIds",
  "allResources",
  "courseResources",
  "calendarEvents",
  "gradeOverview",
  "exams",
  "timetableClasses",
  "timetableIcsClasses",
  "recordings",
  "recordingSummaries",
  "unitInfos",
  "schedules",
  "contacts",
  "unitDashboards",
  "wamConfig",
  "syncStatus",
  "settings",
];

const WRITE_DELAY_MS = 4000;

export function activeCourseIds(state: Pick<AppState, "courses" | "settings">): number[] {
  const hidden = state.settings.hiddenCourseIds ?? [];
  const visible = state.courses.filter((c) => !c.isPortal && !hidden.includes(c.id));
  if (visible.length === 0) return [];
  const semester = inferActiveSemesterKey(visible);
  return visible
    .filter((c) => {
      const parsed = parseSemester(c.fullName || c.shortName);
      return parsed.key !== "other" && isCourseInSemester(parsed, semester);
    })
    .map((c) => c.id);
}

export function buildAgentSnapshot(state: AppState) {
  const resources =
    state.allResources.length > 0 ? state.allResources : Object.values(state.courseResources ?? {}).flat();
  return {
    version: 1,
    student: state.user ? { name: state.user.fullName, email: state.user.email } : null,
    lastSync: state.syncStatus.lastSync ?? state.settings.lastAutoSyncAt ?? null,
    activeCourseIds: activeCourseIds(state),
    hiddenCourseIds: state.settings.hiddenCourseIds ?? [],
    courses: state.courses.filter((c) => !c.isPortal),
    assignments: state.assignments,
    announcements: state.announcements,
    readAnnouncementIds: state.readAnnouncementIds,
    resources,
    calendarEvents: state.calendarEvents,
    gradeOverview: state.gradeOverview,
    exams: state.exams,
    examsFetchedAt: state.examsFetchedAt ?? null,
    timetableClasses: state.timetableClasses,
    timetableIcsClasses: state.timetableIcsClasses,
    recordings: state.recordings,
    recordingSummaries: state.recordingSummaries,
    unitInfos: state.unitInfos,
    schedules: state.schedules,
    contacts: state.contacts,
    unitDashboards: state.unitDashboards,
    wamConfig: state.wamConfig,
  };
}

let timer: ReturnType<typeof setTimeout> | null = null;
let lastWritten = "";

async function writeNow() {
  timer = null;
  const state = useAppStore.getState();
  // Nothing synced yet (or signed out): keep the previous snapshot rather than blanking it.
  if (state.courses.length === 0) return;
  try {
    const json = JSON.stringify(buildAgentSnapshot(state));
    if (json === lastWritten) return;
    await invoke("write_agent_snapshot", { json, downloadPath: state.settings.downloadPath ?? "" });
    lastWritten = json;
  } catch (err) {
    console.warn("[agent-bridge] snapshot write failed:", err);
  }
}

function schedule() {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void writeNow(), WRITE_DELAY_MS);
}

/** Start mirroring the store into the snapshot file. Returns a stop function. */
export function startAgentBridge(): () => void {
  if (!isTauri) return () => {};
  const unsubscribe = useAppStore.subscribe((state, prev) => {
    if (WATCHED.some((k) => state[k] !== prev[k])) schedule();
  });
  schedule();
  return () => {
    unsubscribe();
    if (timer) clearTimeout(timer);
  };
}

/**
 * Run `sync` whenever an MCP client asks for fresh data (`Muster --sync-now`): once now
 * if the app was launched with that flag, and on every later request forwarded here.
 */
export function onAgentSyncRequest(sync: () => void): () => void {
  if (!isTauri) return () => {};
  let unlisten: (() => void) | undefined;
  let stopped = false;
  void invoke<boolean>("take_agent_sync_request")
    .then((pending) => {
      if (pending && !stopped) sync();
    })
    .catch(() => {});
  void listen("agent-sync-request", () => {
    void invoke<boolean>("take_agent_sync_request").catch(() => false);
    sync();
  }).then((fn) => {
    if (stopped) fn();
    else unlisten = fn;
  });
  return () => {
    stopped = true;
    unlisten?.();
  };
}

// ---------------------------------------------------------------------------
// MCP-triggered download plans
// ---------------------------------------------------------------------------

export interface AgentDownloadFile {
  name: string;
  url: string;
  courseId?: number;
  section?: string;
  weekNum?: number;
}

export interface AgentDownloadRequest {
  requestId?: string;
  files?: AgentDownloadFile[];
}

export interface AgentDownloadStatus {
  requestId?: string;
  status: "queued" | "downloading" | "completed" | "failed";
  total: number;
  done: number;
  skipped: number;
  failed: number;
  startedAt?: string | null;
  finishedAt?: string | null;
  results: {
    name: string;
    unit?: string;
    status: "done" | "skipped" | "failed";
    path?: string;
    error?: string;
  }[];
  message?: string;
}

/** Write the job status file read by the MCP server's get_download_status tool. */
async function writeJobStatus(status: AgentDownloadStatus): Promise<void> {
  if (!isTauri) return;
  try {
    await invoke("write_agent_download_status", { json: JSON.stringify(status) });
  } catch (err) {
    console.warn("[agent-bridge] job status write failed:", err);
  }
}

/** Run one MCP download plan through the normal batch downloader. */
export async function runAgentDownloadPlan(
  planPath: string,
  transport?: (request: AgentDownloadRequest, onProgress: (done: number, total: number) => void) => Promise<AgentDownloadStatus>,
): Promise<AgentDownloadStatus> {
  const base: AgentDownloadStatus = {
    status: "downloading",
    total: 0,
    done: 0,
    skipped: 0,
    failed: 0,
    results: [],
    startedAt: new Date().toISOString(),
  };

  let request: AgentDownloadRequest;
  try {
    request = JSON.parse(planPath);
  } catch (err) {
    const failed: AgentDownloadStatus = {
      ...base,
      status: "failed",
      finishedAt: new Date().toISOString(),
      message: `Invalid download plan: ${err instanceof Error ? err.message : String(err)}`,
    };
    await writeJobStatus(failed);
    return failed;
  }

  const files = (request.files ?? []).filter((f) => f && f.url);
  if (files.length === 0) {
    const empty: AgentDownloadStatus = {
      ...base,
      status: "completed",
      finishedAt: new Date().toISOString(),
      message: "The download plan contained no files.",
    };
    await writeJobStatus(empty);
    return empty;
  }

  if (transport) {
    const result = await transport(request, () => {});
    await writeJobStatus(result);
    return result;
  }

  const state = useAppStore.getState();
  const { computeSavePath, isDownloadableUrl } = await import("../lib/utils");
  const { downloadFile } = await import("./api");
  const resources = files.map((f, i) => ({
    id: -(i + 1),
    courseId: f.courseId ?? 0,
    name: f.name || f.url,
    section: f.section,
    weekNum: f.weekNum,
    resourceType: "other",
    url: f.url,
  }));
  const downloadable = resources.filter((r) => isDownloadableUrl(r.url));
  const results: AgentDownloadStatus["results"] = [];
  let done = 0;
  let skipped = 0;
  let failed = 0;
  let cursor = 0;

  const worker = async () => {
    while (cursor < downloadable.length) {
      const r = downloadable[cursor++];
      const key = r.url;
      const unit = state.courses.find((c) => c.id === r.courseId)?.shortName;
      state.upsertDownload({
        key,
        name: r.name,
        received: 0,
        total: null,
        speed: 0,
        status: "downloading",
        lastTick: Date.now(),
      });
      try {
        const dir = computeSavePath(r, {
          downloadPath: state.settings.downloadPath || "",
          groupByCourse: true,
          groupBySection: true,
          courses: state.courses,
        });
        const dlResult = await downloadFile(key, dir, true);
        state.upsertDownload({
          key,
          name: r.name,
          received: 0,
          total: null,
          speed: 0,
          status: "done",
          path: dlResult.path,
          lastTick: Date.now(),
        });
        if (dlResult.skipped) skipped++;
        else done++;
        results.push({ name: r.name, unit, status: dlResult.skipped ? "skipped" : "done", path: dlResult.path });
      } catch (err) {
        failed++;
        const message = err instanceof Error ? err.message : String(err);
        state.upsertDownload({
          key,
          name: r.name,
          received: 0,
          total: null,
          speed: 0,
          status: "error",
          error: message,
          lastTick: Date.now(),
        });
        results.push({ name: r.name, unit, status: "failed", error: message });
      }
      void writeJobStatus({
        requestId: request.requestId,
        ...base,
        status: "downloading",
        total: downloadable.length,
        done,
        skipped,
        failed,
        results,
        message: "Downloading…",
      });
    }
  };

  // Files that Muster's downloader cannot fetch directly (Moodle page/link wrappers) are
  // reported as skipped instead of silently disappearing from the plan.
  for (const r of resources) {
    if (downloadable.includes(r)) continue;
    skipped++;
    results.push({ name: r.name, status: "skipped", error: "Not a direct file; open it in Muster instead." });
  }

  await Promise.all(Array.from({ length: Math.min(4, downloadable.length) }, worker));

  const finalStatus: AgentDownloadStatus = {
    requestId: request.requestId,
    status: failed > 0 && failed === downloadable.length && downloadable.length > 0 ? "failed" : "completed",
    total: resources.length,
    done,
    skipped,
    failed,
    results,
    startedAt: base.startedAt,
    finishedAt: new Date().toISOString(),
    message: `Downloaded ${done}, skipped ${skipped}, failed ${failed}.`,
  };
  await writeJobStatus(finalStatus);
  return finalStatus;
}

/**
 * Run any `Muster --download-plan <file>` request: once now if the app was launched with
 * that flag, and on every later request forwarded to this instance.
 */
export function onAgentDownloadRequest(): () => void {
  if (!isTauri) return () => {};
  let unlisten: (() => void) | undefined;
  let stopped = false;
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      const planPath = await invoke<string | null>("take_agent_download_request");
      if (!planPath) return;
      const planJson = await invoke<string>("read_agent_download_plan", { path: planPath });
      await runAgentDownloadPlan(planJson);
    } catch (err) {
      console.warn("[agent-bridge] download request failed:", err);
    } finally {
      running = false;
    }
  };
  void run();
  void listen("agent-download-request", () => void run()).then((fn) => {
    if (stopped) fn();
    else unlisten = fn;
  });
  return () => {
    stopped = true;
    unlisten?.();
  };
}
