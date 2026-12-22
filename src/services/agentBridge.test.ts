import { describe, expect, it } from "vitest";
import { buildAgentSnapshot, type AgentDownloadRequest, type AgentDownloadStatus } from "./agentBridge";
import type { AppState } from "../stores/useAppStore";

function fakeState(): AppState {
  return {
    user: { id: 1, username: "s", fullName: "Student", email: "s@student.monash.edu", profileImage: "" },
    courses: [
      { id: 11, shortName: "FIT1045_MA_S2_2026", fullName: "FIT1045 Introduction to programming - MA S2 2026", category: "", visible: true },
      { id: 99, shortName: "HUB", fullName: "Student Hub", category: "", visible: true, isPortal: true },
    ],
    assignments: [],
    announcements: [],
    readAnnouncementIds: [],
    allResources: [],
    courseResources: { 11: [{ id: 5, courseId: 11, name: "Week 1 slides", resourceType: "pdf", url: "u" }] },
    calendarEvents: [],
    gradeOverview: [],
    exams: [],
    examsFetchedAt: undefined,
    timetableClasses: [],
    timetableIcsClasses: [],
    recordings: {},
    recordingSummaries: {},
    unitInfos: {},
    schedules: {},
    contacts: {},
    unitDashboards: {},
    wamConfig: {},
    syncStatus: { isRunning: false, lastSync: "2026-12-16T10:00:00.000Z" },
    settings: { aiApiKey: "sk-secret", hiddenCourseIds: [], downloadPath: "" },
  } as unknown as AppState;
}

describe("buildAgentSnapshot", () => {
  it("never includes settings secrets", () => {
    const json = JSON.stringify(buildAgentSnapshot(fakeState()));
    expect(json).not.toContain("sk-secret");
    expect(json).not.toContain("aiApiKey");
  });

  it("drops portal courses and falls back to per-course resources", () => {
    const snap = buildAgentSnapshot(fakeState());
    expect(snap.courses.map((c) => c.id)).toEqual([11]);
    expect(snap.resources).toHaveLength(1);
    expect(snap.lastSync).toBe("2026-12-16T10:00:00.000Z");
    expect(snap.student).toEqual({ name: "Student", email: "s@student.monash.edu" });
  });
});

// The download plan runner itself is exercised through a stubbed transport so the test
// never touches the Tauri IPC layer or the network.
import { runAgentDownloadPlan } from "./agentBridge";

describe("runAgentDownloadPlan", () => {
  it("reports an invalid plan as failed without downloading", async () => {
    const status = await runAgentDownloadPlan("{not json");
    expect(status.status).toBe("failed");
    expect(status.results).toEqual([]);
  });

  it("reports an empty plan as completed", async () => {
    const status = await runAgentDownloadPlan(JSON.stringify({ requestId: "r1", files: [] }));
    expect(status.status).toBe("completed");
    expect(status.total).toBe(0);
  });

  it("delegates a valid plan to the transport and reports counts", async () => {
    const req: AgentDownloadRequest = {
      requestId: "r2",
      files: [{ name: "Week 1 slides", url: "https://x/pluginfile.php/1/slides.pdf", courseId: 11 }],
    };
    let seen: AgentDownloadRequest | undefined;
    const status = await runAgentDownloadPlan(JSON.stringify(req), async (request) => {
      seen = request;
      const out: AgentDownloadStatus = {
        requestId: request.requestId,
        status: "completed",
        total: 1,
        done: 1,
        skipped: 0,
        failed: 0,
        results: [{ name: "Week 1 slides", status: "done", path: "/downloads/FIT1045/Week 1/slides.pdf" }],
      };
      return out;
    });
    expect(seen?.requestId).toBe("r2");
    expect(seen?.files?.[0].name).toBe("Week 1 slides");
    expect(status.done).toBe(1);
    expect(status.status).toBe("completed");
  });
});
