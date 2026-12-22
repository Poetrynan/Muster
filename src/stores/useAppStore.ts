import { restoreGuides,restoreProgress } from '../lib/studyGuide/cache';
import type { GuideArtifact, GuideProgress } from '../lib/studyGuide/types';
import type { QuickAnswer } from '../lib/studyGuide/quick';
import { accountScope, guideKey } from '../lib/studyGuide/sources';
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { idbStorage } from "../services/idbStorage";
import type { AppSettings, SyncStatus, Summary, AiPriorities, AiPlan, ExamSchedule } from "../types";
import type { Course, Resource, Assignment, Announcement, User, DownloadItem, CalendarEvent, GradeOverviewRow, UnitDashboard, UnitInfo, Schedule, Recording, CourseContact, CourseTabData, SyncOptions, ClassSession } from "../services/api";

export interface RecordingSummaryCache {
  recordingUrl: string;
  title: string;
  courseId: number;
  content: string;
  transcriptSource: string;
  cueCount: number;
  durationSeconds: number;
  matchedSlides: string[];
  updatedAt: string;
}
import { inferActiveSemesterKey, isCourseInSemester, parseSemester } from "../lib/courseHelpers";
import type { WamConfig } from "../lib/wamCalculator";
import { currentUsageMonth } from "../lib/aiPresets";
import { estimateTokens } from "../services/localAiTools";

export interface AiUsageBucket {
  calls: number;
  inputTokens: number;
  outputTokens: number;
}

export interface AiUsageStats {
  totalCalls: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  monthly: Record<string, AiUsageBucket>;
}

/** First element of a quickKey is the account scope. */
const quickOwner = (key: string): string | undefined => { try { const v = JSON.parse(key); return Array.isArray(v) ? v[0] : undefined; } catch { return undefined; } };

export interface AppState {
  // User state
  user: User | null;
  isLoggedIn: boolean;
  /** Why the login page is shown with cached data: expired session, or the user signed out. */
  reauthReason: "portal" | "moodle" | "signedOut" | null;
  cacheOwnerEmail?: string;
  /** The user signed out but chose to keep this computer's data (persisted across restarts). */
  signedOut?: boolean;

  // Course state
  courses: Course[];
  currentCourse: Course | null;
  courseResources: Record<number, Resource[]>;
  // Full resource set (from syncAll), filtered by courseId as a second step
  allResources: Resource[];

  studyGuides: Record<string, GuideArtifact>;
  guideFallbacks: Record<string, GuideArtifact>;
  guideProgress: Record<string, Record<string, GuideProgress>>;
  saveStudyGuide: (artifact: GuideArtifact) => boolean;
  /** Validated quick-action answers, keyed by quickKey (account, unit, action, week/assessment). */
  quickAnswers: Record<string, QuickAnswer>;
  saveQuickAnswer: (answer: QuickAnswer) => boolean;
  setGuideProgress: (key: string, id: string, progress: GuideProgress) => void;

  // Summary state
  summaries: Record<number, Summary>;

  // Assignment state
  assignments: Assignment[];

  // Announcement state
  announcements: Announcement[];
  // Set of read announcement ids (serialized as an array, set operations done on the frontend)
  readAnnouncementIds: number[];

  // Sync state
  syncStatus: SyncStatus;

  // Calendar events across all courses (aggregated from fetch_calendar_events)
  calendarEvents: CalendarEvent[];
  // Cross-course grade overview (/grade/report/overview)
  gradeOverview: GradeOverviewRow[];

  // Exam schedule from the student portal. Request state is never persisted.
  exams: ExamSchedule[];
  examsFetched: boolean;
  examsFetchedAt?: string;
  examsCheckedAt?: string;
  // Runtime throttle applies to failed requests as well as successful checks.
  examsAttemptedAt?: number;
  examsSemester?: string;
  examLoadStatus: "idle" | "loading" | "success" | "error";
  examError: string | null;

  // Allocate+ class timetable (synced from Monash Student Portal + optional .ics subscription/import)
  timetableClasses: ClassSession[];
  timetableIcsClasses: ClassSession[];
  timetableIcsUrl?: string;
  timetableFetched: boolean;
  timetableCheckedAt?: string;
  timetableAttemptedAt?: number;
  timetableLoadStatus: "idle" | "loading" | "success" | "error";
  timetableError: string | null;
  setTimetableClasses: (classes: ClassSession[]) => void;
  setTimetableIcsClasses: (classes: ClassSession[], url?: string) => void;
  clearTimetableIcs: () => void;

  // Cached 5-minute AI catch-up summaries for Panopto recordings, keyed by recording URL
  recordingSummaries: Record<string, RecordingSummaryCache>;
  saveRecordingSummary: (entry: RecordingSummaryCache) => void;

  // Per-course tab data from the full sync. unitInfos / schedules / contacts are semester-fixed
  // (persisted cache — fetched once, reused on later launches); unitDashboards / recordings are
  // dynamic (fetched live on every login, memory only). Within a session all of it is shared so
  // tab switches render instantly without waiting for a tab switch to trigger scraping.
  unitDashboards: Record<number, UnitDashboard>;
  unitInfos: Record<number, UnitInfo>;
  schedules: Record<number, Schedule>;
  recordings: Record<number, Recording[]>;
  contacts: Record<number, CourseContact[]>;

  // ChangeSignature fingerprints (course main-page probe) from the last sync.
  // Persisted: a fingerprint match on the next sync lets the backend skip all
  // course data fetching except announcements + recordings.
  courseFingerprints: Record<number, string>;

  /** Per course, which parts a sync actually fetched (part -> ISO time). Distinguishes
   *  "fetched, empty" from "never fetched" so the UI need not trigger its own scrape. */
  courseSyncCoverage: Record<number, Record<string, string>>;
  /** Runtime-only login generation; bumps on login, sign-out and reset so a sync started
   *  for an earlier session can never write into the current one. */
  sessionEpoch: number;

  // Download manager (not persisted)
  downloads: DownloadItem[];

  // Settings
  settings: AppSettings;

  // AI insights (P1-D priorities + P1-F plans), persisted with the course cache
  aiInsights: {
    priorities: AiPriorities | null;
    plans: Record<number, AiPlan>;
    prioritiesRunning: boolean;
  };
  wamConfig: WamConfig;
  setWamConfig: (patch: Partial<WamConfig>) => void;
  resetWamConfig: () => void;
  aiUsage: AiUsageStats;
  recordAiUsage: (inputText: string, outputText: string) => void;
  resetAiUsage: () => void;
  setPriorities: (p: AiPriorities | null) => void;
  setPrioritiesRunning: (running: boolean) => void;
  setCoursePlan: (courseId: number, plan: AiPlan | null) => void;

  // Actions
  setUser: (user: User | null) => void;
  setLoggedIn: (loggedIn: boolean) => void;
  requireReauthentication: (reason: "portal" | "moodle" | "signedOut") => void;
  completeLogin: (user: User) => void;
  /** Sign out locally. Keeps this account's cached data unless clearData is true. */
  signOut: (clearData: boolean) => void;
  setCourses: (courses: Course[]) => void;
  setCurrentCourse: (course: Course | null) => void;
  setCourseResources: (courseId: number, resources: Resource[]) => void;
  setAllResources: (resources: Resource[]) => void;
  addSummary: (courseId: number, summary: Summary) => void;
  setAssignments: (assignments: Assignment[]) => void;
  setAnnouncements: (announcements: Announcement[]) => void;
  markAnnouncementRead: (id: number) => void;
  markAllAnnouncementsRead: () => void;
  setSyncStatus: (status: Partial<SyncStatus>) => void;
  setCalendarEvents: (events: CalendarEvent[]) => void;
  setGradeOverview: (rows: GradeOverviewRow[]) => void;
  setExams: (exams: ExamSchedule[]) => void;
  resetExams: () => void;
  setCourseTabData: (tabs: CourseTabData[]) => void;
  upsertDownload: (item: DownloadItem) => void;
  removeDownload: (key: string) => void;
  clearDownloads: () => void;
  // Reminder banner (not persisted)
  reminderBanner: { id: string; title: string; body: string } | null;
  setReminderBanner: (banner: { id: string; title: string; body: string } | null) => void;
  updateSettings: (settings: Partial<AppSettings>) => void;
  updateAllSyncedData: (data: {
    courses?: Course[];
    resources?: Resource[];
    assignments?: Assignment[];
    announcements?: Announcement[];
    tabs?: CourseTabData[];
    fullRefresh?: boolean;
    /** Courses whose fingerprint matched — their cached data is kept untouched. */
    unchangedCourseIds?: number[];
    /** Updated fingerprints for every probed course — persisted for the next sync. */
    newFingerprints?: Record<number, string>;
    /** Exact Moodle request count consumed by this sync (baseline metric). */
    requestsUsed?: number;
    /** Live status/grade changes re-verified on fingerprint-hit courses; merged on top
     *  of the cached assignments (see SyncOptions.statusRecheck / SyncResult.statusUpdates). */
    statusUpdates?: Assignment[];
    /** A streamed batch from a still-running sync: merge only, never finish the sync
     *  or stamp lastSync, never treat as a full replacement. */
    partial?: boolean;
    /** Parts fetched per course in this batch (resources / assignments / announcements / tabs). */
    completed?: Record<number, string[]>;
  }) => void;
  hideCourse: (courseId: number) => void;
  unhideCourse: (courseId: number) => void;
  togglePinCourse: (courseId: number) => void;
  reset: () => void;
}

type AiInsightsDefault = {
  priorities: AiPriorities | null;
  plans: Record<number, AiPlan>;
  prioritiesRunning: boolean;
};

const defaultAiInsights: AiInsightsDefault = {
  priorities: null,
  plans: {},
  prioritiesRunning: false,
};

const defaultWamConfig: WamConfig = {
  degreeLevel: undefined,
  overrides: {},
  customUnits: [],
};

const defaultAiUsage: AiUsageStats = {
  totalCalls: 0,
  totalInputTokens: 0,
  totalOutputTokens: 0,
  monthly: {},
};

const defaultSettings: AppSettings = {
  aiCompatType: "openai",
  aiFormat: "openai",
  aiBaseUrl: "https://api.openai.com/v1/chat/completions",
  aiApiKey: "",
  aiModel: "gpt-4o-mini",
  summaryLanguage: "zh-CN",
  autoSummaryOnOpen: false,
  syncEnabled: true,
  syncOnLaunch: false,
  autoSyncIntervalDays: 7,
  lastAutoSyncAt: undefined,
  darkMode: "system",
  accentColor: "blue",
  courseSortBy: "term",
  hiddenCourseIds: [],
  pinnedCourseIds: [],
  downloadPath: "",
  openFolderAfterDownload: true,
  groupDownloadsByCourse: true,
  groupDownloadsBySection: true,
  notifications: true,
  notificationSound: true,
  notifyAssignmentDue: true,
  notifyNewMaterial: true,
  notifyAnnouncement: false,
  notifyGrade: true,
  syncWifiOnly: true,
  autoDownloadNew: false,
  notifyDueReminder: false,
  dueReminderDays: 3,
  notifyNewAnnouncement: false,
  notifyNewResource: false,
  language: "en",
  minimizeToTray: true,
};

const defaultSyncStatus: SyncStatus = {
  isRunning: false,
};

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
  studyGuides: {},
  guideFallbacks: {},
  guideProgress: {},
  quickAnswers: {},
  saveQuickAnswer: (answer) => {
    const state = get();
    const owner = state.cacheOwnerEmail || state.user?.email;
    // Only the signed-in account's answers are kept; a late reply for another account is dropped.
    if (!state.isLoggedIn || !owner || quickOwner(answer.key) !== accountScope(owner)) return false;
    set({ quickAnswers: { ...state.quickAnswers, [answer.key]: answer } });
    return true;
  },
  saveStudyGuide: (artifact) => {
    const state = get();
    const owner = state.cacheOwnerEmail || state.user?.email;
    if (!state.isLoggedIn || !owner || artifact.scope.accountScope !== accountScope(owner) || artifact.key !== guideKey(artifact.scope)) return false;
    if(artifact.status==='text-only' && state.studyGuides[artifact.key]) {
      set({ guideFallbacks: { ...state.guideFallbacks, [artifact.key]: artifact } });
    } else {
      const fallbacks={...state.guideFallbacks}; delete fallbacks[artifact.key];
      set({ studyGuides: { ...state.studyGuides, [artifact.key]: artifact }, guideFallbacks:fallbacks });
    }
    return true;
  },
  setGuideProgress: (key, id, progress) => set((state) => ({
    guideProgress: { ...state.guideProgress, [key]: { ...state.guideProgress[key], [id]: { ...state.guideProgress[key]?.[id], ...progress } } },
  })),
  // Initial state
  user: null,
  isLoggedIn: false,
  reauthReason: null,
  courses: [],
  currentCourse: null,
  courseResources: {},
  allResources: [],
  summaries: {},
  assignments: [],
  announcements: [],
  readAnnouncementIds: [],
  syncStatus: defaultSyncStatus,
  calendarEvents: [],
  gradeOverview: [],
  exams: [],
  examsFetched: false,
  examLoadStatus: "idle",
  examError: null,
  unitDashboards: {},
  unitInfos: {},
  schedules: {},
  recordings: {},
  contacts: {},
  courseFingerprints: {},
  courseSyncCoverage: {},
  sessionEpoch: 0,
  downloads: [],
  reminderBanner: null,
  settings: defaultSettings,
  aiInsights: defaultAiInsights,

  // Actions
  setUser: (user) => {
    const owner = get().cacheOwnerEmail;
    if (user && (!owner || owner.trim().toLowerCase() !== user.email.trim().toLowerCase())) get().reset();
    set((state) => ({ user, cacheOwnerEmail: user?.email || state.cacheOwnerEmail }));
  },
  setLoggedIn: (isLoggedIn) => set({ isLoggedIn }),
  requireReauthentication: (reauthReason) => set({ isLoggedIn: false, reauthReason }),
  completeLogin: (user) => {
    const state = get();
    const owner = state.cacheOwnerEmail || state.user?.email;
    if (!owner || owner.trim().toLowerCase() !== user.email.trim().toLowerCase()) get().reset();
    set((s) => ({ user, isLoggedIn: true, reauthReason: null, signedOut: false, cacheOwnerEmail: user.email, examsAttemptedAt: undefined, examLoadStatus: "idle", examError: null, sessionEpoch: s.sessionEpoch + 1 }));
  },
  signOut: (clearData) => {
    if (clearData) {
      get().reset();
      return;
    }
    // Keep courses, progress and AI work bound to cacheOwnerEmail: signing back in with
    // the same account picks them up, a different account still resets (completeLogin).
    set((s) => ({ isLoggedIn: false, reauthReason: "signedOut", signedOut: true, examsAttemptedAt: undefined, examLoadStatus: "idle", examError: null, sessionEpoch: s.sessionEpoch + 1, syncStatus: { ...s.syncStatus, isRunning: false } }));
  },
  setCourses: (courses) => set({ courses }),
  setCurrentCourse: (currentCourse) => set({ currentCourse }),
  setCourseResources: (courseId, resources) =>
    set((state) => ({
      courseResources: { ...state.courseResources, [courseId]: resources },
    })),
  setAllResources: (allResources) => set({ allResources }),
  addSummary: (courseId, summary) =>
    set((state) => ({
      summaries: { ...state.summaries, [courseId]: {
        ...summary,
        completedActions: summary.completedActions ?? state.summaries[courseId]?.completedActions ?? [],
      } },
    })),
  setAssignments: (assignments) => set({ assignments }),
  setAnnouncements: (announcements) => set({ announcements }),
  markAnnouncementRead: (id) =>
    set((state) =>
      state.readAnnouncementIds.includes(id)
        ? state
        : { readAnnouncementIds: [...state.readAnnouncementIds, id] }
    ),
  markAllAnnouncementsRead: () =>
    set((state) => {
      // Only accumulate ids from the current list into the read set, so old ids already deleted on the backend don't grow without bound
      const currentIds = state.announcements.map((a) => a.id).filter((id) => id != null);
      const merged = new Set([...state.readAnnouncementIds, ...currentIds]);
      return { readAnnouncementIds: Array.from(merged) };
    }),
  setSyncStatus: (status) =>
    set((state) => ({
      syncStatus: { ...state.syncStatus, ...status },
    })),
  setCalendarEvents: (calendarEvents) => set({ calendarEvents }),
  setGradeOverview: (gradeOverview) => set({ gradeOverview }),
  setExams: (exams) => set((state) => ({ exams, examsFetched: true, examsFetchedAt: new Date().toISOString(), examsCheckedAt: new Date().toISOString(), examsSemester: state.courses.length ? inferActiveSemesterKey(state.courses) : undefined, examLoadStatus: "success", examError: null })),
  resetExams: () => set({ exams: [], examsFetched: false, examsFetchedAt: undefined, examsCheckedAt: undefined, examsSemester: undefined, examLoadStatus: "idle", examError: null }),
  setCourseTabData: (tabs) =>
    set((state) => {
      const unitDashboards = { ...state.unitDashboards };
      const unitInfos = { ...state.unitInfos };
      const schedules = { ...state.schedules };
      const recordings = { ...state.recordings };
      const contacts = { ...state.contacts };
      for (const tab of tabs) {
        // A failed tab (null) keeps the previous in-memory data instead of wiping it.
        if (tab.dashboard) unitDashboards[tab.courseId] = tab.dashboard;
        if (tab.unitInfo) unitInfos[tab.courseId] = tab.unitInfo;
        if (tab.schedule) schedules[tab.courseId] = tab.schedule;
        // Empty arrays are meaningful ("fetched, nothing there") and overwrite the data.
        recordings[tab.courseId] = tab.recordings;
        contacts[tab.courseId] = tab.contacts;
      }
      return { unitDashboards, unitInfos, schedules, recordings, contacts };
    }),
  upsertDownload: (item) =>
    set((state) => ({
      downloads: [item, ...state.downloads.filter((x) => x.key !== item.key)],
    })),
  removeDownload: (key) =>
    set((state) => ({ downloads: state.downloads.filter((x) => x.key !== key) })),
  clearDownloads: () => set({ downloads: [] }),
  setReminderBanner: (banner) => set({ reminderBanner: banner }),
  updateSettings: (newSettings) =>
    set((state) => ({
      settings: { ...state.settings, ...newSettings },
    })),
  updateAllSyncedData: (data) =>
    set((state) => {
      const isFull = Boolean(data.fullRefresh) && !data.partial;

      // Preserve previously backfilled full course names (which carry "- S2 2026"
      // semester tags) when an incremental sync or initial /my/ patch sends back a
      // truncated dropdown label like "FIT5201 Machine learning" or "...".
      const preferRicherCourse = (prev: Course | undefined, item: Course): Course => {
        if (!prev) return item;
        const prevSem = parseSemester(prev.fullName || "");
        const nextSem = parseSemester(item.fullName || "");
        const incomingTruncated =
          (prevSem.key !== "other" && nextSem.key === "other") ||
          (prev.fullName.length > item.fullName.length &&
            (item.fullName.endsWith("...") || item.fullName.endsWith("…")));
        if (!incomingTruncated) {
          return { ...prev, ...item };
        }
        return {
          ...prev,
          ...item,
          fullName: prev.fullName,
          shortName: prev.shortName || item.shortName,
        };
      };

      const mergeCourses = (incoming: Course[] | undefined, existing: Course[]): Course[] => {
        if (!incoming || incoming.length === 0) return existing;
        const prevById = new Map<number, Course>(existing.map((item) => [item.id, item]));
        if (isFull) {
          return incoming.map((item) => preferRicherCourse(prevById.get(item.id), item));
        }
        const map = new Map<number, Course>(prevById);
        for (const item of incoming) {
          map.set(item.id, preferRicherCourse(map.get(item.id), item));
        }
        return Array.from(map.values());
      };

      const mergeResources = (incoming: Resource[] | undefined, existing: Resource[]): Resource[] => {
        if (!incoming || incoming.length === 0) return existing;
        if (isFull) return incoming;
        const map = new Map<string | number, Resource>();
        for (const item of existing) {
          const key = item.id || item.url || `${item.courseId}-${item.name}`;
          map.set(key, item);
        }
        for (const item of incoming) {
          const key = item.id || item.url || `${item.courseId}-${item.name}`;
          map.set(key, item);
        }
        return Array.from(map.values());
      };

      // Merge key must include the course: the assessment widget's category rows use the
      // per-course data-section number as id (57/58/...), identical across courses — a
      // bare id key made different courses' rows overwrite each other (user report:
      // assignments visible for only one course).
      const assignmentKey = (item: Assignment) => `${item.courseId}::${item.id || item.url || item.name}`;

      const mergeAssignments = (incoming: Assignment[] | undefined, existing: Assignment[]): Assignment[] => {
        if (!incoming || incoming.length === 0) return existing;
        const map = new Map<string | number, Assignment>();
        for (const item of existing) {
          map.set(assignmentKey(item), item);
        }
        for (const item of incoming) {
          const key = assignmentKey(item);
          const prev = map.get(key);
          if (prev && !isFull) {
            map.set(key, {
              ...prev,
              ...item,
              // Preserve score and status if incoming skipped detail fetch
              grade: item.grade ?? prev.grade,
              // Keep a settled status only when this sync could not read the item's own
              // page (hasSubmissionStatus false). When it did, "pending" is the page's
              // answer — e.g. it repairs items cached as submitted by an old misparse.
              status:
                item.status === "pending" &&
                (prev.status === "graded" || (prev.status === "submitted" && !item.hasSubmissionStatus))
                  ? prev.status
                  : item.status,
              hasSubmissionStatus: item.hasSubmissionStatus || prev.hasSubmissionStatus,
            });
          } else {
            map.set(key, item);
          }
        }
        return Array.from(map.values());
      };

      const mergeAnnouncements = (incoming: Announcement[] | undefined, existing: Announcement[]): Announcement[] => {
        if (!incoming || incoming.length === 0) return existing;
        if (isFull) return incoming;
        const map = new Map<string | number, Announcement>();
        for (const item of existing) {
          const key = item.id || item.url || item.title;
          map.set(key, item);
        }
        for (const item of incoming) {
          const key = item.id || item.url || item.title;
          map.set(key, item);
        }
        return Array.from(map.values());
      };

      const updatedCourses = mergeCourses(data.courses, state.courses);
      const updatedResources = mergeResources(data.resources, state.allResources);
      const updatedAssignments = mergeAssignments(data.assignments, state.assignments);
      const updatedAnnouncements = mergeAnnouncements(data.announcements, state.announcements);

      // Fingerprint-hit courses re-verify their cached items' live status/grade on the
      // backend (SyncOptions.statusRecheck); only items whose status actually changed
      // come back here. Apply them on top of the merged list, keyed identically.
      let finalAssignments = updatedAssignments;
      if (data.statusUpdates && data.statusUpdates.length > 0) {
        const updates = new Map(data.statusUpdates.map((u) => [assignmentKey(u), u]));
        finalAssignments = updatedAssignments.map((a) => updates.get(assignmentKey(a)) ?? a);
      }

      // Adopt the aggregated per-course tab data (Dashboard / Unit Info / Schedule /
      // Recordings / Contacts) from the sync.
      const newUnitDashboards = { ...state.unitDashboards };
      const newUnitInfos = { ...state.unitInfos };
      const newSchedules = { ...state.schedules };
      const newRecordings = { ...state.recordings };
      const newContacts = { ...state.contacts };
      const now = new Date().toISOString();
      const newCoverage = { ...state.courseSyncCoverage };
      const cover = (courseId: number, parts: string[]) => {
        if (parts.length === 0) return;
        const entry = { ...(newCoverage[courseId] ?? {}) };
        for (const part of parts) entry[part] = now;
        newCoverage[courseId] = entry;
      };
      for (const [cid, parts] of Object.entries(data.completed ?? {})) cover(Number(cid), parts);
      if (data.tabs && Array.isArray(data.tabs)) {
        for (const tab of data.tabs) {
          // With loadedParts the backend says exactly which lists were fetched, so an empty
          // list is a real "nothing there"; legacy results only replace non-empty lists.
          const loaded = (part: string, list: unknown[] | undefined) =>
            tab.loadedParts ? tab.loadedParts.includes(part) : Boolean(list && list.length > 0);
          if (tab.dashboard) newUnitDashboards[tab.courseId] = tab.dashboard;
          if (tab.unitInfo) newUnitInfos[tab.courseId] = tab.unitInfo;
          if (tab.schedule) newSchedules[tab.courseId] = tab.schedule;
          if (loaded("recordings", tab.recordings)) newRecordings[tab.courseId] = tab.recordings ?? [];
          if (loaded("contacts", tab.contacts)) newContacts[tab.courseId] = tab.contacts ?? [];
          cover(tab.courseId, tab.loadedParts ?? []);
        }
      }

      const newCourseResources = isFull ? {} : { ...state.courseResources };
      if (data.resources && Array.isArray(data.resources)) {
        const grouped: Record<number, Resource[]> = {};
        for (const res of data.resources) {
          if (res.courseId) {
            if (!grouped[res.courseId]) grouped[res.courseId] = [];
            grouped[res.courseId].push(res);
          }
        }
        for (const [courseIdStr, resList] of Object.entries(grouped)) {
          const cid = Number(courseIdStr);
          const existingForCourse = newCourseResources[cid] || [];
          newCourseResources[cid] = isFull ? resList : mergeResources(resList, existingForCourse);
        }
      }

      // Persist the updated fingerprints (v0.3.0 ChangeSignature sync). Unchanged
      // courses contribute no fetched rows — the merge helpers above keep their
      // cached data intact, and the fingerprint tells the next sync to skip them.
      const newFingerprints: Record<number, string> = isFull
        ? { ...(data.newFingerprints ?? {}) }
        : { ...state.courseFingerprints, ...(data.newFingerprints ?? {}) };

      const merged = {
        courses: updatedCourses,
        allResources: updatedResources,
        assignments: finalAssignments,
        announcements: updatedAnnouncements,
        courseResources: newCourseResources,
        unitDashboards: newUnitDashboards,
        unitInfos: newUnitInfos,
        schedules: newSchedules,
        recordings: newRecordings,
        contacts: newContacts,
        courseSyncCoverage: newCoverage,
      };
      // Streamed batches leave fingerprints and sync status alone: only the final
      // result of a completed sync may mark the data fresh.
      if (data.partial) return merged;
      return {
        ...merged,
        courseFingerprints: newFingerprints,
        syncStatus: {
          ...state.syncStatus,
          isRunning: false,
          lastSync: now,
        },
      };
    }),
  hideCourse: (courseId) =>
    set((state) => {
      const hidden = state.settings.hiddenCourseIds || [];
      if (hidden.includes(courseId)) return state;
      return {
        settings: {
          ...state.settings,
          hiddenCourseIds: [...hidden, courseId],
        },
      };
    }),
  unhideCourse: (courseId) =>
    set((state) => {
      const hidden = state.settings.hiddenCourseIds || [];
      return {
        settings: {
          ...state.settings,
          hiddenCourseIds: hidden.filter((id) => id !== courseId),
        },
      };
    }),
  togglePinCourse: (courseId) =>
    set((state) => {
      const pinned = state.settings.pinnedCourseIds || [];
      const next = pinned.includes(courseId)
        ? pinned.filter((id) => id !== courseId)
        : [...pinned, courseId];
      return {
        settings: {
          ...state.settings,
          pinnedCourseIds: next,
        },
      };
    }),
  setPriorities: (p) =>
    set((state) => ({
      aiInsights: { ...state.aiInsights, priorities: p, prioritiesRunning: false },
    })),
  setPrioritiesRunning: (running) =>
    set((state) => ({
      aiInsights: { ...state.aiInsights, prioritiesRunning: running },
    })),
  setCoursePlan: (courseId, plan) =>
    set((state) => {
      const plans = { ...state.aiInsights.plans };
      if (plan) plans[courseId] = plan;
      else delete plans[courseId];
      return { aiInsights: { ...state.aiInsights, plans } };
    }),
  wamConfig: defaultWamConfig,
  setWamConfig: (patch) =>
    set((state) => ({
      wamConfig: {
        ...defaultWamConfig,
        ...state.wamConfig,
        ...patch,
      },
    })),
  resetWamConfig: () => set({ wamConfig: defaultWamConfig }),
  aiUsage: defaultAiUsage,
  timetableClasses: [],
  timetableIcsClasses: [],
  timetableIcsUrl: undefined,
  timetableFetched: false,
  timetableCheckedAt: undefined,
  timetableAttemptedAt: undefined,
  timetableLoadStatus: "idle",
  timetableError: null,
  setTimetableClasses: (classes) =>
    set({
      timetableClasses: classes,
      timetableFetched: true,
      timetableCheckedAt: new Date().toISOString(),
      timetableLoadStatus: "success",
      timetableError: null,
    }),
  setTimetableIcsClasses: (classes, url) =>
    set((state) => ({
      timetableIcsClasses: classes,
      timetableIcsUrl: url !== undefined ? url : state.timetableIcsUrl,
      timetableCheckedAt: new Date().toISOString(),
    })),
  clearTimetableIcs: () =>
    set({
      timetableIcsClasses: [],
      timetableIcsUrl: undefined,
    }),
  recordingSummaries: {},
  saveRecordingSummary: (entry) =>
    set((state) => ({
      recordingSummaries: {
        ...state.recordingSummaries,
        [entry.recordingUrl]: entry,
      },
    })),
  recordAiUsage: (inputText, outputText) =>
    set((state) => {
      const inTok = estimateTokens(inputText);
      const outTok = estimateTokens(outputText);
      const month = currentUsageMonth();
      const prev = state.aiUsage ?? defaultAiUsage;
      const curBucket = prev.monthly[month] ?? { calls: 0, inputTokens: 0, outputTokens: 0 };
      return {
        aiUsage: {
          totalCalls: prev.totalCalls + 1,
          totalInputTokens: prev.totalInputTokens + inTok,
          totalOutputTokens: prev.totalOutputTokens + outTok,
          monthly: {
            ...prev.monthly,
            [month]: {
              calls: curBucket.calls + 1,
              inputTokens: curBucket.inputTokens + inTok,
              outputTokens: curBucket.outputTokens + outTok,
            },
          },
        },
      };
    }),
  resetAiUsage: () => set({ aiUsage: defaultAiUsage }),
  reset: () =>
    set((s) => ({
      sessionEpoch: s.sessionEpoch + 1,
      courseSyncCoverage: {},
      user: null,
      isLoggedIn: false,
      reauthReason: null,
      cacheOwnerEmail: undefined,
      signedOut: false,
      courses: [],
      currentCourse: null,
      courseResources: {},
      allResources: [],
      summaries: {},
      studyGuides: {},
      quickAnswers: {},
      guideFallbacks: {},
      guideProgress: {},
      assignments: [],
      announcements: [],
      readAnnouncementIds: [],
      syncStatus: defaultSyncStatus,
      unitDashboards: {},
      unitInfos: {},
      schedules: {},
      recordings: {},
      contacts: {},
      // Fingerprints belong to the previous account's courses: clear on logout
      // so the next account always does a full first sync.
      courseFingerprints: {},
      // Cross-course data belongs to the previous account/session: clear it too,
      // otherwise stale deadlines and grades survive a logout.
      calendarEvents: [],
      gradeOverview: [],
      exams: [],
      examsFetched: false,
      examsFetchedAt: undefined,
      examsCheckedAt: undefined,
      examsAttemptedAt: undefined,
      examsSemester: undefined,
      examLoadStatus: "idle",
      examError: null,
      timetableClasses: [],
      timetableIcsClasses: [],
      timetableIcsUrl: undefined,
      timetableFetched: false,
      timetableCheckedAt: undefined,
      timetableAttemptedAt: undefined,
      timetableLoadStatus: "idle",
      timetableError: null,
      recordingSummaries: {},
      downloads: [],
      aiInsights: { priorities: null, plans: {}, prioritiesRunning: false },
      wamConfig: defaultWamConfig,
      aiUsage: defaultAiUsage,
    })),
    }),
    {
      name: "muster-settings",
      // IndexedDB backend: localStorage (~5 MB WebView quota) overflowed once the
      // course cache (announcements / resources / unit tabs / summaries) grew past
      // it, crashing sync completion with "[unhandledrejection] quota exceeded".
      // IndexedDB quota is far larger and failed writes degrade silently.
      storage: createJSONStorage(() => idbStorage),
      // The persisted cache is the key to an "instant open": the Dashboard renders from this cache on mount,
      // and syncAll is deferred to a background refresh in an idle frame. So resources/assignments/announcements
      // must stay persisted, otherwise the first screen shows empty lists while waiting on the network, which is a worse experience.
      //
      // Per-course tab data follows the user's fetch strategy: unitInfos / schedules / contacts are
      // semester-fixed content — fetched once and persisted (cache), so regular logins skip them.
      // unitDashboards / recordings are dynamic (the dashboard's "current week" rolls weekly,
      // recordings appear per week) — persisted as a last-known copy, refreshed on every login.
      //
      // `user` and `isLoggedIn` are deliberately NOT persisted. The source of truth for auth is the
      // Rust-side keyring session, checked on startup by loadSavedSession(). Persisting the flag made
      // a fresh launch restore isLoggedIn:true and render the Dashboard against a long-dead session,
      // which then failed every backend command with "Not logged in".
      partialize: (state) => ({
        courses: state.courses,
        assignments: state.assignments,
        announcements: state.announcements,
        readAnnouncementIds: state.readAnnouncementIds,
        allResources: state.allResources,
        courseResources: state.courseResources,
        calendarEvents: state.calendarEvents,
        gradeOverview: state.gradeOverview,
        // Keep the last successful portal result while refreshing in the background.
        exams: state.exams,
        examsFetched: state.examsFetched,
        examsFetchedAt: state.examsFetchedAt,
        examsCheckedAt: state.examsCheckedAt,
        examsSemester: state.examsSemester,
        timetableClasses: state.timetableClasses,
        timetableIcsClasses: state.timetableIcsClasses,
        timetableIcsUrl: state.timetableIcsUrl,
        timetableFetched: state.timetableFetched,
        timetableCheckedAt: state.timetableCheckedAt,
        recordingSummaries: state.recordingSummaries,
        cacheOwnerEmail: state.cacheOwnerEmail,
        signedOut: state.signedOut,
        // Semester-fixed tabs (unit info / schedule / contacts) are cached: fetch once,
        // reuse across launches. The dynamic tabs (dashboard / recordings) are persisted
        // too so the next launch shows the last copy at once; the background sync
        // refreshes them on every login.
        unitDashboards: state.unitDashboards,
        recordings: state.recordings,
        courseSyncCoverage: state.courseSyncCoverage,
        unitInfos: state.unitInfos,
        schedules: state.schedules,
        contacts: state.contacts,
        courseFingerprints: state.courseFingerprints,
        summaries: state.summaries,
        studyGuides: state.studyGuides,
        quickAnswers: state.quickAnswers,
        guideFallbacks: state.guideFallbacks,
        guideProgress: state.guideProgress,
        aiInsights: { ...state.aiInsights, prioritiesRunning: false },
        wamConfig: state.wamConfig,
        aiUsage: state.aiUsage,
        settings: state.settings,
      }),
      // Users on older versions don't have the newly added settings fields (e.g. accentColor) in localStorage,
      // and zustand's default shallow merge would replace the whole settings object with the old one, leaving new fields undefined.
      // Merge settings explicitly here so new fields always get their default value.
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<AppState>;
        // Legacy caches cannot be safely assigned to whichever student logs in next.
        // Preserve preferences, but require a fresh sync for unowned account data.
        const p = saved.cacheOwnerEmail?.trim() ? saved : { settings: saved.settings };
        // Older builds persisted user / isLoggedIn. Strip them on restore so a stale
        // "logged in" flag can never survive a restart; auth is re-derived from the
        // Rust keyring session via loadSavedSession(). Without this, the merge below
        // would spread the old true flag back in and render the Dashboard offline.
        const { user: _staleUser, isLoggedIn: _staleLoggedIn, ...rest } = p;
        void _staleUser;
        void _staleLoggedIn;
        return {
          ...current,
          ...rest,
          user: null,
          isLoggedIn: false,
          reauthReason: null,
          examsAttemptedAt: undefined,
          studyGuides: restoreGuides(p.studyGuides, accountScope(p.cacheOwnerEmail || '')),
          guideFallbacks: restoreGuides(p.guideFallbacks, accountScope(p.cacheOwnerEmail || '')),
          quickAnswers: Object.fromEntries(Object.entries(p.quickAnswers ?? {}).filter(([k]) => p.cacheOwnerEmail && quickOwner(k) === accountScope(p.cacheOwnerEmail))),
          guideProgress: restoreProgress(p.guideProgress, accountScope(p.cacheOwnerEmail || '')),
          settings: { ...defaultSettings, ...(p.settings ?? {}) },
          // Pre-portal caches came from the old source and must be revalidated.
          exams: p.examsFetchedAt ? p.exams ?? [] : [],
          examsFetched: !!p.examsFetchedAt && !!p.examsFetched,
          examLoadStatus: "idle",
          examError: null,
          timetableClasses: Array.isArray(p.timetableClasses) ? p.timetableClasses : [],
          timetableIcsClasses: Array.isArray(p.timetableIcsClasses) ? p.timetableIcsClasses : [],
          timetableIcsUrl: p.timetableIcsUrl,
          timetableFetched: Boolean(p.timetableFetched),
          timetableCheckedAt: p.timetableCheckedAt,
          timetableAttemptedAt: undefined,
          timetableLoadStatus: "idle",
          timetableError: null,
          recordingSummaries: p.recordingSummaries ?? {},
          aiInsights: {
            ...defaultAiInsights,
            ...(p.aiInsights ?? {}),
            prioritiesRunning: false,
          },
          wamConfig: {
            ...defaultWamConfig,
            ...(p.wamConfig ?? {}),
            overrides: p.wamConfig?.overrides ?? {},
            customUnits: Array.isArray(p.wamConfig?.customUnits) ? p.wamConfig.customUnits : [],
          },
          aiUsage: {
            ...defaultAiUsage,
            ...(p.aiUsage ?? {}),
            monthly: p.aiUsage?.monthly ?? {},
          },
        };
      },
    },
  ),
);

/**
 * Build SyncOptions from current app state for incremental sync.
 */
export function getSyncOptions(
  state: {
    courses: Course[];
    courseResources: Record<number, Resource[]>;
    allResources: Resource[];
    assignments: Assignment[];
    unitInfos: Record<number, UnitInfo>;
    schedules?: Record<number, Schedule>;
    contacts?: Record<number, CourseContact[]>;
    courseFingerprints?: Record<number, string>;
    settings?: {
      hiddenCourseIds?: number[];
      pinnedCourseIds?: number[];
    };
  },
  fullRefresh = false
): SyncOptions {
  if (fullRefresh) {
    return {
      fullRefresh: true,
      includeFixedTabs: true,
      cachedWeeks: {},
      completedAssignmentIds: [],
      fingerprints: {},
      statusRecheck: [],
    };
  }

  const hiddenIds = state.settings?.hiddenCourseIds || [];
  const pinnedIds = state.settings?.pinnedCourseIds || [];
  const activeSemesterKey = inferActiveSemesterKey(state.courses);

  // Identify target courses for incremental sync:
  // 1. Current active semester courses (or cross-semester units spanning it)
  // 2. Any pinned courses
  // 3. Any course that does NOT have cached resources yet (brand new)
  // Historical past-semester courses that already have full cached resources are bypassed.
  const targetCourseIds: number[] = [];
  for (const course of state.courses) {
    if (hiddenIds.includes(course.id)) continue;

    const res =
      state.courseResources[course.id] ||
      state.allResources.filter((r) => r.courseId === course.id);
    const hasCachedData = res && res.length > 0;

    if (!hasCachedData) {
      targetCourseIds.push(course.id);
      continue;
    }

    if (pinnedIds.includes(course.id)) {
      targetCourseIds.push(course.id);
      continue;
    }

    const sem = parseSemester(course.fullName || course.shortName || "");
    if (activeSemesterKey === "all" || isCourseInSemester(sem, activeSemesterKey)) {
      targetCourseIds.push(course.id);
    }
  }

  const cachedWeeks: Record<number, number[]> = {};
  for (const course of state.courses) {
    const res =
      state.courseResources[course.id] ||
      state.allResources.filter((r) => r.courseId === course.id);
    const weeks = Array.from(
      new Set(
        res
          .map((r) => r.weekNum)
          .filter((w): w is number => typeof w === "number" && w > 0)
      )
    );
    if (weeks.length > 0) {
      cachedWeeks[course.id] = weeks;
    }
  }

  const completedAssignmentIds = state.assignments
    .filter((a) => {
      // Completed: graded with valid grade text, or submitted and already marked
      if (a.status === "graded" && a.grade && a.grade !== "-") return true;
      return false;
    })
    .map((a) => a.id);

  const hasAnyFixedTabs =
    state.courses.length > 0 &&
    state.courses.some((c) => Boolean(state.unitInfos[c.id]));

  // Submission status re-checks for fingerprint-hit syncs: a submission or grade release
  // never changes the course main page, so fingerprint-matched courses must re-verify the
  // detail pages of their not-yet-settled items (see SyncOptions.statusRecheck). Trackable
  // = has a detail-page URL; category summary rows (hasSubmissionStatus === false) have no
  // page to probe and are excluded. The list shrinks as items get graded.
  const statusRecheck = state.assignments.filter(
    (a) => a.status !== "graded" && a.hasSubmissionStatus !== false && Boolean(a.url)
  );

  // Fixed tabs are fetched once per course, but a course that joined later (or whose
  // first fetch failed) would otherwise never get them until the user opened that tab.
  // Back-fill them for the courses being synced that are still missing any of them.
  const fixedTabCourseIds = hasAnyFixedTabs
    ? targetCourseIds.filter(
        (id) =>
          !state.unitInfos[id] ||
          (state.schedules !== undefined && !state.schedules[id]) ||
          (state.contacts !== undefined && state.contacts[id] === undefined)
      )
    : [];

  return {
    fullRefresh: false,
    includeFixedTabs: !hasAnyFixedTabs,
    fixedTabCourseIds,
    cachedWeeks,
    completedAssignmentIds,
    targetCourseIds: targetCourseIds.length > 0 ? targetCourseIds : undefined,
    fingerprints: state.courseFingerprints ?? {},
    statusRecheck,
  };
}
