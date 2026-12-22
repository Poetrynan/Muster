import { refreshExamSchedule, examErrorKey } from "../services/examSchedule";
import { findCurrentOrNextClass, mergeTimetableSessions, refreshTimetable } from "../services/timetable";
import { TimetableView } from "../components/TimetableView";
import { phase3Copy } from "../lib/phase3Copy";
import { buildCourseGrade, GRADE_BAND_MARKS, type GradeBand } from "../lib/gradeBreakdown";
import { CourseGradeRow, GradeLegend } from "../components/GradeBreakdown";
import { WamCalculatorDialog } from "../components/WamCalculatorDialog";
import { LogoutDialog } from "../components/LogoutDialog";
import { buildMusterIcs, exportCalendarIcs, type IcsExportEvent } from "../lib/icsExport";
import { phase1Copy } from "../lib/phase1Copy";
import { setFeedbackContext } from "../lib/feedbackDraft";
import {
  BookOpen,
  Calendar,
  Home,
  LogOut,
  Settings,
  User,
  Bell,
  GraduationCap,
  FileText,
  ChevronRight,
  Sun,
  Moon,
  Download,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  CheckCheck,
  Video,
  FolderOpen,
  CalendarDays,
  ClipboardList,
  X,
  CloudDownload,
  Loader2,
  Sparkles,
  MoreVertical,
  EyeOff,
  Eye,
  Pin,
  PinOff,
  ExternalLink,
  Calculator,
  CalendarPlus,
  Clock,
  MapPin,
} from "lucide-react";
import { useEffect, useState, lazy, Suspense, useCallback, useMemo, useRef } from "react";
import {
  Button as GlisseButton,
  Glass,
  Menu as GlisseMenu,
  SearchField,
  SegmentedControl,
  Select as GlisseSelect,
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  Toolbar,
} from "glisse";
import { parseSemester, inferActiveSemesterKey, getSemesterTabs, isCourseInSemester } from "../lib/courseHelpers";
import { getUnitGradient } from "../lib/unitPalette";
import { monashHandbookUnitUrl, openLink } from "../lib/monashLinks";
import { useAcademicCalendar } from "../lib/academicCalendar";
import { Button } from "../components/ui/button";
import { Card, CardContent } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { EmptyBox } from "../components/ui/empty-box";
import { GradeEmptyIllustration } from "../components/ui/grade-empty-illustration";
import { Skeleton } from "../components/ui/skeleton";
import { useAppStore } from "../stores/useAppStore";
import { startBackgroundSync, isSyncCancelled } from "../services/backgroundSync";
import { onAgentSyncRequest } from "../services/agentBridge";
import { StudyGuideOverview } from '../components/StudyGuideOverview';
import { checkForAppUpdates, getCurrentAppVersion, installUpdateInAppWithRetry, relaunchApp, type ReleaseInfo } from "../services/updater";
import { DownloadCenter } from "../components/DownloadCenter";
import { DownloadProgressRing } from "../components/ui/download-progress-ring";
import { showToast } from "../components/ui/toast";
import { LanguageSelect } from "../components/LanguageSelect";
import { downloadFile, onDownloadProgress, fetchCalendarEvents, fetchGradeOverview, onSyncProgress, searchLocalDocs, type LocalDocHit } from "../services/api";
import { phase2Copy } from "../lib/phase2Copy";
import { ExamCard } from "../components/ExamCard";
import { batchDownload } from "../services/batchDownload";
// Reopening the app within this window after the last auto sync renders from local
// data instead of re-scraping everything (user request: "1 小时内关闭再打开不重新抓取").
const LAUNCH_SYNC_COOLDOWN_MS = 60 * 60 * 1000;

// Announcement type classifier: infer type from title + body keywords (rule-first, covers both Chinese and English).
function classifyAnnouncement(
  title: string,
  content: string
): "assignment" | "quiz" | "exam" | "resource" | "grade" | "general" {
  const t = `${title} ${content || ""}`.toLowerCase();
  if (/(assignment|task|submission|作业|任务|提交|deadline|截止)/.test(t)) return "assignment";
  if (/(quiz|test|测验)/.test(t)) return "quiz";
  if (/(exam|midterm|final|考试|期末|exam)/.test(t)) return "exam";
  if (/(grade|result|score|成绩|分数|评分|feedback|反馈)/.test(t)) return "grade";
  if (/(lecture|week|module|slide|课件|资料|讲义|笔记|recording|录播)/.test(t)) return "resource";
  return "general";
}

import { isTermEnded, computeSavePath, isDownloadableUrl , parseDueTimestamp, getCalendarDayDiff } from "../lib/utils";
import {
  findDueAssignments,
  diffAnnouncements,
  diffResources,
  getReminded,
  markReminded,
  showSystemNotification,
} from "../services/reminders";
import type { Resource, CalendarEvent, GradeOverviewRow } from "../services/api";

// Parse term marker from course name: "FIT5215 Deep learning - S2 2025" -> "S2 2025";
// "Master and Honours Thesis - S1 2026 - S2 2026" -> "S1 2026 - S2 2026"; null if none
// Moodle hands us one messy string per course, e.g. "FIT5201 Machine learning - S2 2026".
// Worse, before a full sync the scraper's short_name and full_name are byte-identical
// (split_course_name only splits on a colon, and Monash link text has none), so rendering
// both puts the same sentence on the card banner and the card title. These helpers cut the
// string into the three things a card should show exactly once: code, name, term.
const COURSE_CODE_RE = /^([A-Z]{2,6}\d{2,6}(?:-[A-Z]{2,6}\d{2,6})?)/;
const TERM_RE = /\bS[12]\s*[\u002D\u2013\u2014]?\s*\d{4}\b/gi;

/** Collapse the tabs and double spaces Moodle's markup leaves in link text. */
function tidyName(raw: string): string {
  return raw.replace(/\s+/g, " ").trim();
}

function extractTerm(name: string): string | null {
  if (!name) return null;
  const matches = name.match(TERM_RE);
  if (!matches || matches.length === 0) return null;
  return [...new Set(matches.map((m) => m.toUpperCase()))].join(" - ");
}

/**
 * Split a raw course name into the card's three slots.
 * `code` mirrors derive_short_name in scraper.rs so the card reads the same before and
 * after a sync; it is null for courses that have no code (portal pages, thesis units),
 * which show an icon on the banner instead of repeating the title.
 * `title` is the name with the code and the term removed, since both are shown elsewhere.
 */
function describeCourse(raw: string): { code: string | null; title: string; term: string | null } {
  const tidied = tidyName(raw);
  const code = tidied.match(COURSE_CODE_RE)?.[1] ?? null;
  const stripped = tidied.replace(COURSE_CODE_RE, "").replace(TERM_RE, "");
  // Splitting on a spaced separator and dropping the empty pieces is easier to reason
  // about than a regex that must decide which dangling dash it is looking at, and it
  // never touches a hyphen inside a word ("e-commerce") because the spaces are required.
  const title = stripped
    .split(/\s+[\u002D\u2013\u2014:|]+\s*|^[\u002D\u2013\u2014:|]+\s*/)
    .map((p) => p.trim())
    // A name like "Master and Honours Thesis - S1 2026 - S2 2026" leaves two adjacent
    // separators behind, and the second one survives the split as a lone "-" fragment.
    .filter((p) => p && !/^[\u002D\u2013\u2014:|]+$/.test(p))
    .join(" - ");
  return {
    code,
    // Nothing left to say means the whole name was the code, which the banner already
    // shows; fall back to the raw string only when there is no banner text to duplicate.
    title: title || (code ? "" : tidied),
    term: extractTerm(tidied),
  };
}
import appIcon from "../assets/app-icon.png";
import { AIHubPage } from "./AIHubPage";
import { useTranslation } from "../i18n/useTranslation";
import type { TranslationKey } from "../i18n/translations";

// P2: React.lazy code splitting — sub-pages load on demand, first-screen bundle shrinks ~40%
const AssignmentsPage = lazy(() => import("./AssignmentsPage").then(m => ({ default: m.AssignmentsPage })));
const SettingsPage = lazy(() => import("./SettingsPage").then(m => ({ default: m.SettingsPage })));
const CourseDetail = lazy(() => import("./CourseDetail").then(m => ({ default: m.CourseDetail })));
const LinksPage = lazy(() => import("./LinksPage").then(m => ({ default: m.LinksPage })));

// Loading placeholder for sub-pages: a skeleton that mirrors the real page
// layout (sidebar + header + tabs + content list) instead of a spinner.
function PageLoading() {
  return (
    <div className="min-h-screen bg-transparent flex" aria-busy="true" aria-label="Loading">
      {/* Sidebar skeleton */}
      <aside className="w-64 glass border-r border-border/50 flex flex-col shrink-0">
        <div className="p-4 border-b border-border/40">
          <Skeleton className="h-9 w-24 rounded-full" />
        </div>
        <div className="p-6 border-b border-border/40 space-y-3">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      </aside>
      {/* Main content skeleton */}
      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="h-16 px-6 pt-3 flex items-center">
          <div className="w-full h-11 rounded-full glass-surface px-4 flex items-center gap-3">
            <Skeleton className="h-5 w-5 rounded-full" />
            <Skeleton className="h-4 w-32" />
          </div>
        </header>
        <div className="flex-1 overflow-auto p-6">
          <div className="flex gap-2 mb-6">
            <Skeleton className="h-9 w-20 rounded-full" />
            <Skeleton className="h-9 w-24 rounded-full" />
            <Skeleton className="h-9 w-20 rounded-full" />
          </div>
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="rounded-[22px] glass-surface p-4 flex items-start gap-3">
                <Skeleton className="h-10 w-10 rounded-xl shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/3" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}

const SIDEBAR_GROUP_LABELS = {
  study: { en: "Study", zh: "学习", ja: "学習", ko: "학습" },
  workspace: { en: "Workspace", zh: "工作台", ja: "ワークスペース", ko: "워크스페이스" },
  system: { en: "System", zh: "系统", ja: "システム", ko: "시스템" },
} as const;

// Grouped navigation items for Glisse Sidebar
const SIDEBAR_GROUPS: {
  groupId: keyof typeof SIDEBAR_GROUP_LABELS;
  items: { icon: any; labelKey: TranslationKey; id: string }[];
}[] = [
  {
    groupId: "study",
    items: [
      { icon: Home, labelKey: "nav.home", id: "home" },
      { icon: BookOpen, labelKey: "nav.courses", id: "courses" },
      { icon: Calendar, labelKey: "nav.assignments", id: "assignments" },
      { icon: FileText, labelKey: "nav.resources", id: "resources" },
      { icon: CalendarDays, labelKey: "nav.calendar", id: "calendar" },
      { icon: Clock, labelKey: "nav.timetable", id: "timetable" },
    ],
  },
  {
    groupId: "workspace",
    items: [
      { icon: Bell, labelKey: "nav.notifications", id: "notifications" },
      { icon: Sparkles, labelKey: "nav.ai", id: "ai" },
      { icon: ExternalLink, labelKey: "nav.links", id: "links" },
    ],
  },
  {
    groupId: "system",
    items: [{ icon: Settings, labelKey: "nav.settings", id: "settings" }],
  },
];

// Minimum interval between manual syncs (rate limit for the refresh button).
const MANUAL_SYNC_COOLDOWN_MS = 60_000;

export function Dashboard() {
  const [activeTab, setActiveTab] = useState("home");
  const [calFilter, setCalFilter] = useState("all");
  const [homeGradeBand, setHomeGradeBand] = useState<GradeBand>("P");
  const [wamOpen, setWamOpen] = useState(false);
  const [notifTypeFilter, setNotifTypeFilter] = useState("all");
  const [notifCourseFilter, setNotifCourseFilter] = useState<number | null>(null);
  const [notifHistoryOpen, setNotifHistoryOpen] = useState(false);
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);
  // Tab to open in CourseDetail (grade rows jump straight to the assessments breakdown).
  const [selectedCourseTab, setSelectedCourseTab] = useState<string | undefined>(undefined);
  const [isLoadingCourses, setIsLoadingCourses] = useState(false);
  const [syncProgress, setSyncProgress] = useState<{ done: number; total: number; phase: string } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  // Batch download: selection is keyed by resource URL (matches the download-manager key).
  const [selectedResourceUrls, setSelectedResourceUrls] = useState<Set<string>>(new Set());
  const [batchDownloading, setBatchDownloading] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);
  const toggleResource = (url: string) =>
    setSelectedResourceUrls((prev) => {
      const next = new Set(prev);
      if (next.has(url)) next.delete(url);
      else next.add(url);
      return next;
    });
  const handleBatchDownloadSelected = async () => {
    if (batchDownloading) return;
    const selected = resources.filter((r) => r.url && isDownloadableUrl(r.url) && selectedResourceUrls.has(r.url));
    if (selected.length === 0) return;
    setBatchDownloading(true);
    setBatchProgress({ done: 0, total: selected.length });
    try {
      await batchDownload(
        selected,
        t,
        4,
        (done, total) => setBatchProgress({ done, total })
      );
      setSelectedResourceUrls(new Set());
    } finally {
      setBatchDownloading(false);
      setBatchProgress(null);
    }
  };
  const [manualSyncCooldown, setManualSyncCooldown] = useState(false);

  const {
    user,
    isLoggedIn,
    settings,
    updateSettings,
    courses: rawCourses = [],
    allResources: rawResources = [],
    assignments: rawAssignments = [],
    announcements: rawAnnouncements = [],
    readAnnouncementIds = [],
    markAnnouncementRead,
    markAllAnnouncementsRead,
    syncStatus,
    reminderBanner,
    setReminderBanner,
    downloads,
    upsertDownload,
    calendarEvents,
    setCalendarEvents,
    setGradeOverview,
    exams,
    examsFetched,
    examsFetchedAt,
    examsCheckedAt,
    examLoadStatus,
    examError,
    timetableClasses,
    timetableIcsClasses,
    hideCourse,
    unhideCourse,
    togglePinCourse,
  } = useAppStore();

  const { t, lang } = useTranslation();
  const academicCalendar = useAcademicCalendar();
  const examSemesterKey = Array.isArray(rawCourses) && rawCourses.length ? inferActiveSemesterKey(rawCourses, academicCalendar) : undefined;
  const examRetryAttempt = useRef(0);
  useEffect(() => {
    if (!isLoggedIn) return;
    void refreshExamSchedule().finally(() => {
      void refreshTimetable();
    });
    const onFocus = () => {
      void refreshExamSchedule();
      void refreshTimetable();
    };
    window.addEventListener("focus", onFocus);
    const timer = setInterval(() => {
      void refreshExamSchedule();
      void refreshTimetable();
    }, 6 * 60 * 60 * 1000);
    return () => { clearInterval(timer); window.removeEventListener("focus", onFocus); };
  }, [isLoggedIn, examSemesterKey]);
  useEffect(() => {
    if (examLoadStatus === "success") { examRetryAttempt.current = 0; return; }
    if (!isLoggedIn || examLoadStatus !== "error") return;
    const delay = Math.min(300_000 * 2 ** examRetryAttempt.current++, 15 * 60_000);
    const timer = setTimeout(() => void refreshExamSchedule(), delay);
    return () => clearTimeout(timer);
  }, [isLoggedIn, examLoadStatus, examError]);


  // AI hub entry: dot indicator (stale/never-generated) + jump-to-settings event.
  // The event may carry a `detail` field with the target settings section (e.g. "ai").
  const [guideCourseId, setGuideCourseId] = useState<number | null>(null);
  useEffect(() => {
    const openGuide = (event: Event) => {
      const id = Number((event as CustomEvent).detail);
      setGuideCourseId(Number.isFinite(id) ? id : null);
      setSelectedCourseId(null);
      setActiveTab("ai");
    };
    window.addEventListener("muster:open-study-guide", openGuide);
    return () => window.removeEventListener("muster:open-study-guide", openGuide);
  }, []);
  const [initialSettingsSection, setInitialSettingsSection] = useState<string | undefined>(undefined);
  const onOpenSettings = useCallback((e: Event) => {
    const section = (e as CustomEvent).detail as string | undefined;
    if (section) {
      setInitialSettingsSection(section);
    }
    setActiveTab("settings");
  }, []);
  useEffect(() => {
    window.addEventListener("muster:open-settings", onOpenSettings);
    return () => window.removeEventListener("muster:open-settings", onOpenSettings);
  }, [onOpenSettings]);

  const hiddenCourseIds = useMemo(() => settings.hiddenCourseIds || [], [settings.hiddenCourseIds]);
  const pinnedCourseIds = useMemo(() => settings.pinnedCourseIds || [], [settings.pinnedCourseIds]);

  const [selectedSemesterTab, setSelectedSemesterTab] = useState<string>("current");
  const searchWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setGlobalSearchOpen(false);
      }
    };
    window.addEventListener("mousedown", onPointerDown);
    return () => window.removeEventListener("mousedown", onPointerDown);
  }, []);

  const openCourseInBrowser = async (courseId: number, courseTitle?: string) => {
    const url = `https://learning.monash.edu/course/view.php?id=${courseId}`;
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("open_in_app_webview", { url, title: courseTitle || "Monash Moodle" });
    } catch {
      try {
        const { openUrl } = await import("@tauri-apps/plugin-opener");
        await openUrl(url);
      } catch { /* silent */ }
    }
  };

  // P1: extract the real error message — Tauri's invoke rejects with a plain string rather than an Error instance,
  // so we must handle string / { message } / Error, otherwise the actual Rust error gets swallowed by the i18n fallback text.
  const errMsg = (e: unknown, fallbackKey: TranslationKey): string => {
    if (e instanceof Error) return e.message;
    if (typeof e === "string") return e;
    if (e && typeof e === "object" && "message" in e) {
      const m = (e as Record<string, unknown>).message;
      if (typeof m === "string") return m;
    }
    return t(fallbackKey);
  };

  const courses = Array.isArray(rawCourses) ? rawCourses : [];
  const resources = Array.isArray(rawResources) ? rawResources : [];
  const assignments = Array.isArray(rawAssignments) ? rawAssignments : [];
  const announcements = Array.isArray(rawAnnouncements) ? rawAnnouncements : [];
  // ---- Global search (top bar): courses / assignments / resources / announcements + local downloaded docs ----
  const [globalQuery, setGlobalQuery] = useState("");
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [localDocHits, setLocalDocHits] = useState<LocalDocHit[]>([]);
  const [localDocSearching, setLocalDocSearching] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const localSearchReqRef = useRef(0);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
        setGlobalSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const q = globalQuery.trim();
    if (q.length < 2) {
      setLocalDocHits([]);
      setLocalDocSearching(false);
      return;
    }
    const reqId = ++localSearchReqRef.current;
    setLocalDocSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const hits = await searchLocalDocs(settings.downloadPath || "", q, undefined, 8);
        if (localSearchReqRef.current === reqId) {
          setLocalDocHits(hits);
        }
      } catch {
        if (localSearchReqRef.current === reqId) {
          setLocalDocHits([]);
        }
      } finally {
        if (localSearchReqRef.current === reqId) {
          setLocalDocSearching(false);
        }
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [globalQuery, settings.downloadPath]);

  const globalResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return null;
    const hit = (...parts: (string | undefined)[]) =>
      parts.some((p) => p && p.toLowerCase().includes(q));
    return {
      courses: courses.filter((c) => hit(c.fullName, c.shortName)).slice(0, 5),
      assignments: assignments.filter((a) => hit(a.name)).slice(0, 5),
      resources: resources.filter((r) => hit(r.name, r.section)).slice(0, 5),
      announcements: announcements.filter((a) => hit(a.title, a.content)).slice(0, 5),
    };
  }, [globalQuery, courses, assignments, resources, announcements]);
  const globalResultCount = (globalResults
    ? globalResults.courses.length +
      globalResults.assignments.length +
      globalResults.resources.length +
      globalResults.announcements.length
    : 0) + localDocHits.length;
  const closeGlobalSearch = () => {
    setGlobalSearchOpen(false);
    setGlobalQuery("");
  };
  const goGlobalResult = (fn: () => void) => {
    fn();
    closeGlobalSearch();
  };

  // Portal/hub courses are excluded from stats and resource aggregation
  const realCourses = useMemo(() => courses.filter((c: any) => !c.isPortal), [courses]);

  const activeRealCourses = useMemo(
    () => realCourses.filter((c: any) => !hiddenCourseIds.includes(c.id)),
    [realCourses, hiddenCourseIds]
  );
  const semesterTabs = useMemo(() => getSemesterTabs(realCourses, hiddenCourseIds, academicCalendar), [realCourses, hiddenCourseIds, academicCalendar]);
  const currentSemesterKey = useMemo(() => inferActiveSemesterKey(activeRealCourses, academicCalendar), [activeRealCourses, academicCalendar]);

  // Assignment stat counts — aligned with the AssignmentsPage left sidebar so
  // the dashboard numbers never disagree with the assignments list:
  //   - Untracked items (hasSubmissionStatus === false, the "41 无提交状态" group)
  //     are excluded from the pending denominator
  //   - Ended-term courses and ignored courses are excluded so last-semester leftovers don't inflate
  //     the dashboard pending count
  const pendingAssignmentsCount = assignments.filter((a: any) => {
    if (!a) return false;
    if (a.status === "submitted" || a.status === "graded") return false;
    if (a.hasSubmissionStatus === false) return false;
    if (hiddenCourseIds.includes(a.courseId)) return false;
    const course = courses.find((c: any) => c?.id === a.courseId);
    if (isTermEnded(course?.fullName || course?.shortName, academicCalendar)) return false;
    return true;
  }).length;
  const completedAssignmentsCount = assignments.filter((a: any) =>
    a && (a.status === "submitted" || a.status === "graded")
  ).length;

  // ---- Download manager (browser-style: progress + speed + status) ----
  const dlTick = useRef(new Map<string, { t: number; r: number }>());

  useEffect(() => {
    let cancelled = false;
    let unlisten: (() => void) | undefined;
    onDownloadProgress((p) => {
      if (cancelled) return;
      const now = Date.now();
      const prev = dlTick.current.get(p.key);
      let speed = 0;
      if (prev && now > prev.t) {
        speed = ((p.received - prev.r) * 1000) / (now - prev.t);
      }
      dlTick.current.set(p.key, { t: now, r: p.received });
      const st2 = useAppStore.getState();
      const existing = st2.downloads.find((x) => x.key === p.key);
      if (existing) {
        st2.upsertDownload({
          ...existing,
          received: p.received,
          total: p.total ?? existing.total,
          speed: Math.max(0, speed),
          lastTick: now,
        });
      }
    }).then((u) => {
      unlisten = u;
    });
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);

  // Notification click-through: open the discussion page in the in-app WebView (shares the SSO session), fall back to the external browser
  const openAnnouncement = async (url: string) => {
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("open_in_app_webview", { url, title: "Moodle" });
    } catch {
      try {
        const { openUrl } = await import("@tauri-apps/plugin-opener");
        await openUrl(url);
      } catch { /* silent */ }
    }
  };
  // ---- Resources page: search + type filter + group by course + large-list truncation (perf) ----
  const [resourceQuery, setResourceQuery] = useState("");
  const [resourceTypeFilter, setResourceTypeFilter] = useState<"all" | "file" | "link" | "folder">("all");
  const [expandedCourses, setExpandedCourses] = useState<Set<number>>(new Set());
  // Unit-level primary filter: once a course is selected only its resources render, cutting the DOM from hundreds of cards to dozens and fixing the lag
  const [selectedResourceCourseId, setSelectedResourceCourseId] = useState<number | null>(null);

  const filteredResources = useMemo(() => {
    const q = resourceQuery.trim().toLowerCase();
    // Site course id=1 ("All units") is not a real enrolment; old caches may contain noise from that page, so drop it outright
    const list = resources.filter((r) => r.courseId !== 1);
    const typed =
      resourceTypeFilter === "all"
        ? list
        : list.filter((r) => {
            const t = (r.resourceType || "other").toLowerCase();
            if (resourceTypeFilter === "file") return ["pdf", "doc", "ppt", "video"].includes(t);
            return t === resourceTypeFilter;
          });
    if (!q) return typed;
    return typed.filter(
      (r) =>
        (r.name || "").toLowerCase().includes(q) ||
        (r.section || "").toLowerCase().includes(q)
    );
  }, [resources, resourceQuery, resourceTypeFilter]);

  // Batch-download selection helpers (depend on the filtered list above)
  const filteredDownloadable = filteredResources.filter((r) => r.url && isDownloadableUrl(r.url));
  const allFilteredSelected =
    filteredDownloadable.length > 0 && filteredDownloadable.every((r) => selectedResourceUrls.has(r.url!));
  const toggleSelectAll = () =>
    setSelectedResourceUrls((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        for (const r of filteredDownloadable) next.delete(r.url!);
      } else {
        for (const r of filteredDownloadable) next.add(r.url!);
      }
      return next;
    });

  const groupedResources = useMemo(() => {
    const map = new Map<number, Resource[]>();
    for (const r of filteredResources) {
      const key = r.courseId ?? 0;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(r);
    }
    const labelOf = (id: number): string => {
      if (id === 0) return t("dashboard.resourcesUnknownCourse");
      const c = courses.find((x) => x.id === id);
      return c?.shortName || c?.fullName || `Course ${id}`;
    };
    return Array.from(map.entries()).sort((a, b) =>
      labelOf(a[0]).localeCompare(labelOf(b[0]))
    );
  }, [filteredResources, courses, t]);

  const toggleExpand = (courseId: number) =>
    setExpandedCourses((prev) => {
      const next = new Set(prev);
      if (next.has(courseId)) {
        next.delete(courseId);
      } else {
        next.add(courseId);
      }
      return next;
    });

  // Unit-level primary filter: keep only the selected course's resources (search/type filters still apply)
  const unitScopedResources = useMemo(() => {
    if (selectedResourceCourseId == null) return filteredResources;
    return filteredResources.filter((r) => r.courseId === selectedResourceCourseId);
  }, [filteredResources, selectedResourceCourseId]);

  // Top Unit tabs: resource count + display name per course
  const unitOptions = useMemo(() => {
    const counts = new Map<number, number>();
    for (const r of resources) {
      if (r.courseId === 1) continue; // exclude the site course "All units"
      counts.set(r.courseId, (counts.get(r.courseId) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([id, count]) => {
        const c = courses.find((x) => x.id === id);
        return { id, count, label: c?.shortName || c?.fullName || `Course ${id}` };
      })
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [resources, courses]);

  // Render grouped by week (shared by Unit mode and All Units mode)
  const renderWeekGroups = (items: Resource[], ariaLabel: string) => {
    const weekGroups = new Map<string, Resource[]>();
    for (const r of items) {
      const key = r.weekNum != null ? `Week ${r.weekNum}` : r.section || t("dashboard.resourcesOtherWeek");
      if (!weekGroups.has(key)) weekGroups.set(key, []);
      weekGroups.get(key)!.push(r);
    }
    const sortedWeeks = Array.from(weekGroups.entries()).sort((a, b) => {
      const wa = /^Week (\d+)$/.exec(a[0]);
      const wb = /^Week (\d+)$/.exec(b[0]);
      if (wa && wb) return Number(wa[1]) - Number(wb[1]);
      if (wa) return -1;
      if (wb) return 1;
      return a[0].localeCompare(b[0]);
    });
    return sortedWeeks.map(([week, weekItems]) => (
      <div key={week} className="mb-4">
        <h4 className="text-sm font-semibold text-muted-foreground mb-2">
          {week}
          <span className="text-xs ml-1">({weekItems.length})</span>
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 resources-list" role="list" aria-label={`${ariaLabel} · ${week}`}>
          {weekItems.map((resource, index) => renderResourceCard(resource, index))}
        </div>
      </div>
    ));
  };

  // Card rendering extracted into a local function: reused after grouping; large lists no longer get per-item stagger animation (perf)
  const renderResourceCard = (resource: Resource, index: number) => {
    const rowKey = `${index}-${resource.url ?? "no-url"}`;
    // Decide whether this is a downloadable file (pluginfile.php = a real file) vs an external/page link
    // Both mod/resource and pluginfile can be downloaded directly (verified: a GET following redirects yields the file); folder/page/url only support opening
    const isDownloadable = resource.url
      ? resource.url.includes("pluginfile.php") || resource.url.includes("mod/resource/view.php")
      : false;
    const owner = courses.find((c) => c.id === resource.courseId);
    const courseLabel = owner?.shortName || owner?.fullName;
    return (
      <div key={rowKey} role="listitem">
        <Card className="card-hover">
          <CardContent className="flex items-center gap-4 p-4">
            {isDownloadable && (
              <input
                type="checkbox"
                checked={selectedResourceUrls.has(resource.url!)}
                onChange={() => toggleResource(resource.url!)}
                className="h-4 w-4 shrink-0 cursor-pointer rounded accent-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                aria-label={t("dashboard.selectResource", { name: resource.name })}
              />
            )}
            {getFileIcon(resource.resourceType || "other")}
            <div className="flex-1 min-w-0">
              <p className="font-medium truncate text-foreground">{resource.name}</p>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                {resource.section && (
                  <Badge variant="outline" className="text-xs">{resource.section}</Badge>
                )}
                {courseLabel && <Badge variant="secondary">{courseLabel}</Badge>}
                {resource.fileSize && (
                  <span className="text-xs text-muted-foreground">
                    {(resource.fileSize / 1024 / 1024).toFixed(1)} MB
                  </span>
                )}
                {resource.modifiedDate && (
                  <span className="text-xs text-muted-foreground">· {resource.modifiedDate}</span>
                )}
              </div>
            </div>
            {/* Downloadable = download button; external link = open button */}
            {isDownloadable ? (
              (() => {
                // Row-level progress: the download manager key is the plain URL (backend
                // emits download-progress with key=file_url), so look it up by url.
                const dlItem = resource.url
                  ? downloads.find((d) => d.key === resource.url)
                  : undefined;
                const pct =
                  downloadingId === rowKey && dlItem && dlItem.total
                    ? Math.round(((dlItem.received ?? 0) / dlItem.total) * 100)
                    : null;
                return (
                  <Button
                    variant="ghost"
                    size="icon"
                    // `disabled` would apply pointer-events-none (button.tsx) and swallow
                    // the native title tooltip — use aria-disabled + visual dimming;
                    // handleDownload guards re-entry.
                    aria-label={
                      downloadingId === rowKey
                        ? t("dashboard.downloading")
                        : t("dashboard.download", { name: resource.name })
                    }
                    onClick={() =>
                      handleDownload({
                        key: rowKey,
                        name: resource.name,
                        url: resource.url,
                        courseId: resource.courseId,
                        section: resource.section,
                        weekNum: resource.weekNum,
                      })
                    }
                    className={downloadingId === rowKey ? "opacity-50 cursor-not-allowed" : ""}
                    title={
                      downloadingId === rowKey
                        ? t("dashboard.downloading")
                        : t("dashboard.download", { name: resource.name })
                    }
                    aria-disabled={downloadingId === rowKey}
                  >
                    {downloadingId === rowKey ? (
                      <DownloadProgressRing percent={pct} size={22} />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                  </Button>
                );
              })()
            ) : resource.url ? (
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("assignments.openInBrowser")}
                onClick={async () => {
                  try {
                    const { invoke } = await import("@tauri-apps/api/core");
                    await invoke("open_in_app_webview", { url: resource.url, title: resource.name });
                  } catch {
                    try { const { openUrl } = await import("@tauri-apps/plugin-opener"); await openUrl(resource.url!); } catch { /* silent */ }
                  }
                }}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            ) : null}
          </CardContent>
        </Card>
      </div>
    );
  };
  // Stats counts are defined below after courses/assignments are declared (L268)

  // Sign-out goes through a confirmation that ends the session but keeps local data by default.
  const [logoutOpen, setLogoutOpen] = useState(false);
  const handleLogout = () => setLogoutOpen(true);

  // "Report this problem": open the feedback form with the error as context and the
  // structure-only diagnostic report attached by default.
  const reportProblem = (context: string) => {
    setFeedbackContext(context);
    setInitialSettingsSection("feedback");
    setActiveTab("settings");
  };

  // P1: request de-duplication — prevents StrictMode or rapid interactions from triggering multiple syncs
  // Real-time sync progress: backend emits "sync-progress" (done/total/phase) during fetch_all_data
  // Use a ref to capture progress synchronously — the Tauri event listener is async,
  // so events fired before the listener resolves would be lost.
  const syncProgressRef = useRef<{ done: number; total: number; phase: string } | null>(null);
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    onSyncProgress((p) => {
      syncProgressRef.current = p;
      setSyncProgress(p);
    }).then((fn) => {
      unlisten = fn;
    });
    return () => unlisten?.();
  }, []);

  const syncAllData = useCallback(async (fullRefresh = false) => {
    if (syncStatus.isRunning) return;
    setSyncProgress(null);
    setLoadError(null);
    try {
      const prevState = useAppStore.getState();
      // The coordinator streams each finished course into the store, applies the final
      // result and stamps lastAutoSyncAt only on success (see backgroundSync.ts).
      const data = await startBackgroundSync(fullRefresh);
      // Calendar events + grade overview (parallel; failures never block the main flow)
      void refreshExamSchedule();
      const [cal, grades] = await Promise.all([
        fetchCalendarEvents().catch(() => [] as CalendarEvent[]),
        fetchGradeOverview().catch(() => [] as GradeOverviewRow[]),
      ]);
      setCalendarEvents(cal);
      setGradeOverview(grades);
      // Grade-release reminder: diff against pre-sync overview
      try {
        const stG = prevState.settings;
        // Only fire on syncs AFTER the initial one: the first sync after login just
        // populates the (reset-to-empty) store, so every assignment would look "new".
        if (stG.notifyGrade && prevState.syncStatus.lastSync) {
          const prev = prevState.gradeOverview || [];
          const fresh = grades.filter(
            (g) => g.grade !== "-" && !prev.some((pp) => pp.unit === g.unit && pp.grade === g.grade)
          );
          if (fresh.length > 0) {
            const gTitle = t("reminders.gradeTitle");
            const gBody = fresh.slice(0, 3).map((g) => `${g.unit} — ${g.grade}`).join("; ");
            setReminderBanner({ id: `grade:${Date.now()}`, title: gTitle, body: gBody });
            showSystemNotification(gTitle, gBody);
          }
        }
      } catch (err) {
        console.warn("grade reminder failed:", err);
      }
      // New announcement / resource alerts (diff against pre-sync snapshot)
      try {
        const st = prevState.settings;
        const reminded = getReminded();
        const newIds: string[] = [];
        const parts: string[] = [];
        // Same guard: skip the first sync after login/store-reset. Without this, a fresh
        // login (store was just reset to empty) diffs against [] and treats every item
        // as "new", re-alerting on content the user already saw on a previous session.
        if (prevState.syncStatus.lastSync) {
          if (st.notifyNewAnnouncement) {
            const fresh = diffAnnouncements(prevState.announcements, data.announcements);
            const unreminded = fresh.filter((a) => !reminded.has(`ann:${a.id ?? a.title}`));
            if (unreminded.length > 0) {
              newIds.push(...unreminded.map((a) => `ann:${a.id ?? a.title}`));
              parts.push(unreminded.slice(0, 3).map((a) => a.title).join("; "));
            }
          }
          if (st.notifyNewResource) {
            const fresh = diffResources(prevState.allResources, data.resources);
            const unreminded = fresh.filter((r) => !reminded.has(`res:${r.courseId ?? 0}:${r.name}`));
            if (unreminded.length > 0) {
              newIds.push(...unreminded.map((r) => `res:${r.courseId ?? 0}:${r.name}`));
              parts.push(unreminded.slice(0, 3).map((r) => r.name).join("; "));
            }
          }
          if (newIds.length > 0) {
            markReminded(newIds);
            const title = t("reminders.newContentTitle");
            setReminderBanner({ id: `new:${Date.now()}`, title, body: parts.join(" / ") });
            showSystemNotification(title, parts.join(" / "));
          }
        }
      } catch (err) {
        console.warn("new content reminder failed:", err);
      }
      // Due-date reminder: run after assignments are loaded so we never check an empty store.
      // The hourly poll (above) handles the "app left open" case; this handles "just synced".
      runDueCheck(t, setReminderBanner);
    } catch (err) {
      if (isSyncCancelled(err)) return;
      console.error("Failed to sync data:", err);
      setLoadError(errMsg(err, "dashboard.syncFailed"));
    } finally {
      setSyncProgress(null);
    }
  }, [syncStatus.isRunning, t]);

  // Manual refresh: debounce (skip while running/cooldown) + rate limit (60s window).
  const handleManualSync = useCallback(() => {
    if (syncStatus.isRunning || manualSyncCooldown) return;
    syncAllData();
    setManualSyncCooldown(true);
    window.setTimeout(() => setManualSyncCooldown(false), MANUAL_SYNC_COOLDOWN_MS);
  }, [syncStatus.isRunning, manualSyncCooldown, syncAllData]);

  // Download a file from Moodle
  //
  // Use `key` rather than resource.id as the spinner's unique identifier: the backend also parses
  // course/forum top-level links into Resources, whose ids are often 0 or duplicated, so clicking one
  // download button would leave every row sharing that id spinning.
  const handleDownload = async (resource: {
    key: string;
    name: string;
    url?: string;
    courseId?: number;
    section?: string;
    weekNum?: number;
  }) => {
    const url = resource.url || "#";
    if (url === "#") {
      showToast(t("dashboard.downloadNoUrl"));
      return;
    }

    setDownloadingId(resource.key);
    // Enqueue into the download manager
    upsertDownload({
      key: url,
      name: resource.name,
      received: 0,
      total: null,
      speed: 0,
      status: "downloading",
      lastTick: Date.now(),
    });
    try {
      const baseDir = settings.downloadPath || "";
      const savePath = computeSavePath(resource, {
        downloadPath: baseDir,
        groupByCourse: true,
        groupBySection: true,
        courses,
      });
      const { path: savedPath } = await downloadFile(url, savePath);
      upsertDownload({
        key: url,
        name: resource.name,
        received: 0,
        total: null,
        speed: 0,
        status: "done",
        path: savedPath,
        lastTick: Date.now(),
      });
      try {
        const { revealItemInDir } = await import("@tauri-apps/plugin-opener");
        await revealItemInDir(savedPath);
      } catch (err) {
        console.warn("revealItemInDir failed:", err);
      }
      showToast(t("dashboard.downloaded", { path: savedPath }));
    } catch (err) {
      console.error("Download failed:", err);
      upsertDownload({
        key: url,
        name: resource.name,
        received: 0,
        total: null,
        speed: 0,
        status: "error",
        error: err instanceof Error ? err.message : String(err),
        lastTick: Date.now(),
      });
      showToast(t("dashboard.downloadFailed", { error: err instanceof Error ? err.message : "Unknown error" }));
    } finally {
      setDownloadingId(null);
    }
  };

  // P0-4: zero-blocking first screen — on mount, render immediately from Zustand's persisted cache (interactive at 0ms),
  // and defer the network-heavy background sync to the next tick so scraping doesn't
  // slow down the first paint. Data flow and error handling are unchanged.
  useEffect(() => {
    if (!isLoggedIn) return;
    let isMounted = true;

    const load = async () => {
      // Show the page's initial loading state only when there are no cached courses at all
      if (courses.length === 0) {
        setIsLoadingCourses(true);
      }
      setLoadError(null);

      try {
        // Skip the automatic full sync in dev mode (npm run tauri dev): syncAll concurrently scrapes
        // resources/assignments/announcements + every weekly section for each course, hundreds of requests in total, and
        // unoptimized debug parsing is slow on top of that, dragging "open the app" into the minutes range. During debugging, render
        // straight from the Zustand persisted cache and hit the manual sync button in the top-right when fresh data is needed.
        // Release builds (import.meta.env.DEV=false) keep the original "sync on open" behavior, entirely unaffected.
        // 1-hour launch cooldown: reopening the app shortly after the last sync renders
        // from local data (no re-scrape). First run (no timestamp) always syncs.
        const st = useAppStore.getState();
        // The periodic auto-sync check runs before this deferred load() and may already have
        // a full sync in flight. Don't stack a second scrape on top of it, and remember that
        // this run doesn't own the isRunning flag in that case (see the finally below).
        const syncAlreadyRunning = st.syncStatus.isRunning;
        const lastAutoSyncTs = st.settings.lastAutoSyncAt ? Date.parse(st.settings.lastAutoSyncAt) : 0;
        const withinCooldown =
          !Number.isNaN(lastAutoSyncTs) &&
          lastAutoSyncTs > 0 &&
          Date.now() - lastAutoSyncTs < LAUNCH_SYNC_COOLDOWN_MS;
        // A never-synced account (empty cache) always syncs, even inside the cooldown.
        const neverSynced = st.courses.length === 0;
        const shouldAutoSync = !import.meta.env.DEV && (!withinCooldown || neverSynced) && !syncAlreadyRunning;
        // The background coordinator owns the running flag, streams the course list first
        // (clears the course skeleton) and then each course as it finishes, and back-fills
        // every tab (dashboard / unit info / schedule / recordings / contacts) without the
        // user opening it. One sync_all call replaces the old fetchCourses + syncAll pair,
        // so the course list is not downloaded twice.
        if (shouldAutoSync) {
          try {
            await startBackgroundSync(false);
          } catch (err) {
            if (!isSyncCancelled(err) && isMounted) setLoadError(errMsg(err, "dashboard.syncFailed"));
          }
          if (isMounted) setIsLoadingCourses(false);
        }
        if (!isMounted) return;

        // Calendar events + grade overview ride along with the launch sync (the
        // manual sync already does this). Without it, a re-login (which clears
        // these caches) left grades stuck at "0/0 · no data" until a manual sync.
        if (shouldAutoSync && isMounted) {
          const [cal, grades] = await Promise.all([
            fetchCalendarEvents().catch(() => [] as CalendarEvent[]),
            fetchGradeOverview().catch(() => [] as GradeOverviewRow[]),
          ]);
          if (isMounted) {
            setCalendarEvents(cal);
            setGradeOverview(grades);
          }
        }
      } catch (err) {
        console.error("Failed to load data:", err);
        if (isMounted) {
          setLoadError(errMsg(err, "dashboard.loadFailed"));
        }
      } finally {
        if (isMounted) {
          setIsLoadingCourses(false);
          setSyncProgress(null);
          // The running flag belongs to the background coordinator, never to this effect.
        }
      }
    };

    // Defer the network-heavy load() to the next tick so the first paint is never blocked.
    // Deliberately NOT using requestIdleCallback here: under Tauri's WebView2 it can stay
    // pending indefinitely (no idle period is ever detected / background throttling), which
    // left a fresh user's Dashboard blank until they hit the manual sync button. A plain
    // setTimeout(0) gives the same "render cached data first" benefit with guaranteed execution.
    const timerHandle = setTimeout(() => { if (isMounted) load(); }, 0);

    return () => {
      isMounted = false;
      clearTimeout(timerHandle);
    };
  }, [isLoggedIn]);

  // Silent update check on launch: only surfaces a banner AFTER the user is in the
  // real app (Dashboard) when a newer release exists. No prompts on the login page.
  const [updateBanner, setUpdateBanner] = useState<ReleaseInfo | null>(null);
  const openReleaseUrl = async (url: string) => {
    try {
      const { openUrl } = await import("@tauri-apps/plugin-opener");
      await openUrl(url);
    } catch {
      /* silent */
    }
  };

  // One-click update straight from the banner. Falls back to the release page when
  // the running build has no updater (v0.1.7 and earlier) or the install fails.
  const [bannerInstalling, setBannerInstalling] = useState(false);
  const [bannerPercent, setBannerPercent] = useState<number | null>(null);
  const [bannerInstalled, setBannerInstalled] = useState(false);
  const installFromBanner = async () => {
    if (!updateBanner) return;
    setBannerInstalling(true);
    setBannerPercent(null);
    try {
      const outcome = await installUpdateInAppWithRetry((p) => setBannerPercent(p.percent ?? null));
      if (outcome.status === "installed") {
        setBannerInstalled(true);
      } else if (outcome.status === "upToDate") {
        setUpdateBanner(null);
      } else {
        await openReleaseUrl(updateBanner.downloadUrl || updateBanner.htmlUrl);
      }
    } catch (e: any) {
      // Surface the real reason and keep the banner up — silently dumping the user
      // onto the release page made every transient network hiccup look like a bug.
      showToast(e?.message || String(e));
    } finally {
      setBannerInstalling(false);
    }
  };

  useEffect(() => {
    if (!isLoggedIn) return;
    let cancelled = false;
    getCurrentAppVersion()
      .then((version) => checkForAppUpdates(version))
      .then((res) => {
        if (cancelled || !res.hasUpdate || !res.latestRelease) return;
        // v0.2.9 incident fix — DO NOT auto-install on launch. The old code
        // silently downloaded + installed here, and on Windows the NSIS
        // installer exits/relaunches the app; combined with no single-instance
        // lock this cascaded into 20+ windows and froze a user's PC. The banner
        // below has an explicit install button — the user decides.
        setUpdateBanner(res.latestRelease);
      })
      .catch(() => {
        /* silent: never block the app on an update-check failure */
      });
    return () => {
      cancelled = true;
    };
  }, [isLoggedIn]);

  // Periodic auto-sync: on mount, check whether more than autoSyncIntervalDays (default 7 days) has passed since the last auto-sync.
  // No setInterval — a desktop app restarts often enough that a single check on mount is sufficient.
  // Settings are read via getState() to avoid putting settings in the dependency array and re-running on every settings change.
  // syncAllData is likewise reached through a ref: its identity flips every time syncStatus.isRunning
  // toggles, and keeping it in the dependency list re-armed "sync on launch" after every finished
  // sync — an endless background sync loop (sync → finish → effect re-runs → sync again…).
  const syncAllDataRef = useRef(syncAllData);
  useEffect(() => {
    syncAllDataRef.current = syncAllData;
  });
  // An MCP client asked for fresh data (`Muster --sync-now`): run the normal background
  // sync. syncAllData already ignores the request while a sync is running.
  useEffect(() => onAgentSyncRequest(() => void syncAllDataRef.current()), []);
  useEffect(() => {
    if (!isLoggedIn) return;
    // A sync may already be in flight (launch auto-sync via the mount effect, or a manual sync):
    // stacking the launch check on top of it ran two full scrapes concurrently.
    if (useAppStore.getState().syncStatus.isRunning) return;

    const { settings: current } = useAppStore.getState();
    const intervalDays = current.autoSyncIntervalDays ?? 0;
    const launchSync = current.syncOnLaunch === true;
    if (!current.syncEnabled || (intervalDays <= 0 && !launchSync)) return;

    const last = current.lastAutoSyncAt ? Date.parse(current.lastAutoSyncAt) : 0;
    const elapsed = Date.now() - (Number.isNaN(last) ? 0 : last);
    if (!launchSync && elapsed < intervalDays * 86_400_000) return;

    // lastAutoSyncAt is stamped by syncAllData() itself, but only after a SUCCESSFUL sync.
    // Stamping it here first meant a failed (or interrupted) first sync still counted as
    // "synced just now": the next launch hit the 1h cooldown and the periodic check then
    // waited out the whole interval — a brand-new user could end up with no data and no retry.
    syncAllDataRef.current();
  }, [isLoggedIn]);

  // Hourly due-date poll: runs independently of sync to catch due reminders even when
  // the user doesn't manually sync. The initial check lives inside syncAllData (after
  // assignments are loaded) so we don't run against an empty store on mount — see
  // runDueCheck below for the rationale.
  useEffect(() => {
    if (!isLoggedIn) return;
    const h = setInterval(() => runDueCheck(t, setReminderBanner), 60 * 60 * 1000);
    return () => clearInterval(h);
  }, [isLoggedIn, setReminderBanner, t]);

  // Shared due-check body, called both from syncAllData (post-load) and the hourly poll.
  // Extracted so the two call sites can't drift apart.
  const runDueCheck = useCallback(
    (tr: typeof t, setBanner: typeof setReminderBanner) => {
      try {
        const { settings: st, assignments: asg } = useAppStore.getState();
        if (!st.notifyDueReminder) return;
        const due = findDueAssignments(asg, st.dueReminderDays ?? 3);
        const reminded = getReminded();
        const fresh = due.filter((d) => !reminded.has(d.id));
        if (fresh.length === 0) return;
        markReminded(fresh.map((d) => d.id));
        const userLang = st.language || "en";
        const title = tr("reminders.dueTitle", { count: fresh.length });
        const body = fresh
          .slice(0, 3)
          .map((d) => `${d.name} (${new Date(d.dueDateIso).toLocaleDateString(userLang, { month: "short", day: "numeric" })})`)
          .join("; ");
        setBanner({ id: `due:${Date.now()}`, title, body });
        showSystemNotification(title, body);
      } catch (err) {
        console.warn("due reminder failed:", err);
      }
    },
    []
  );



  // Unified deadline timeline: assignments (dueDateIso/dueDate) + calendar events (close/due) merged, de-duplicated and sorted.
  // Assignments are prioritized over day-level calendar events to retain exact due times and submission statuses.

  const deadlineItems = useMemo(() => {
    type Item = { key: string; courseId: number | null; kind: "quiz" | "assign" | "exam"; title: string; ts: number };
    const items: Item[] = [];

    // 1. Assignments take HIGHEST precedence: they contain exact due times from course assessment pages,
    // submission status, and weight info.
    (assignments || []).forEach((a) => {
      const keyDate = a.dueDateIso || a.dueDate;
      if (!keyDate) return;
      const t = parseDueTimestamp(keyDate);
      if (Number.isNaN(t) || t <= 0) return;
      items.push({ key: `as:${a.id ?? a.name}:${keyDate}`, courseId: a.courseId, kind: "assign", title: a.name, ts: t });
    });

    // 2. Calendar events supplement assignments (e.g. quizzes or global events).
    // Discard events with missing/zero timestamps (ts <= 0) so they don't corrupt the timeline.
    (calendarEvents || []).forEach((e) => {
      if (e.eventType === "open") return;
      if (!e.timestamp || e.timestamp <= 0) return;
      if (courses.length === 0) return;
      if (e.courseId != null && !courses.some((c) => c.id === e.courseId)) return;
      items.push({
        key: `ev:${e.id}`,
        courseId: e.courseId ?? null,
        kind: e.component === "mod_quiz" ? "quiz" : "assign",
        title: e.title,
        ts: e.timestamp * 1000,
      });
    });

    // 3. Student portal exams, using their exact start instant.
    (exams || []).forEach((exam) => {
      const examDate = new Date(exam.startAt || exam.date);
      const t = examDate.getTime();
      if (Number.isNaN(t) || t <= 0) return;
      items.push({
        key: `exam:${exam.id}`,
        courseId: exam.courseId ?? null,
        kind: "exam",
        title: `${exam.courseCode} ${exam.examType}`,
        ts: t,
      });
    });

    const seen = new Set<string>();
    const norm = (s: string) =>
      s.toLowerCase().replace(/\s*(closes|opens|is due|due)\s*$/i, "").trim();

    // De-duplicate: since assignments were inserted first, the rich assignment entry is preserved.
    const out = items.filter((it) => {
      if (it.courseId != null && hiddenCourseIds.includes(it.courseId)) return false;
      const k = `${it.courseId ?? 0}|${norm(it.title)}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    return out.sort((a, b) => a.ts - b.ts);
  }, [calendarEvents, assignments, courses, hiddenCourseIds, exams]);

  const dueSoonCount = deadlineItems.filter((d) => {
    const diff = getCalendarDayDiff(d.ts);
    return d.ts >= Date.now() && diff !== null && diff >= 0 && diff <= 7;
  }).length;

  const renderDeadlineCard = (item: { key: string; courseId: number | null; kind: "quiz" | "assign" | "exam"; title: string; ts: number }) => {
    const diff = getCalendarDayDiff(item.ts);
    const isPast = item.ts < Date.now();
    const badge =
      diff === null || isPast || diff < 0 ? (
        <Badge variant="danger">{t("assignments.status.overdue")}</Badge>
      ) : diff === 0 ? (
        <Badge variant="danger">{t("dashboard.dueToday")}</Badge>
      ) : diff === 1 ? (
        <Badge variant="danger" className="font-bold">{t("dashboard.dueTomorrow")}</Badge>
      ) : diff <= 7 ? (
        <Badge variant="danger" className="font-bold">{t("dashboard.dueInDays", { count: diff })}</Badge>
      ) : (
        <Badge variant="secondary">{t("dashboard.dueInDays", { count: diff })}</Badge>
      );
    const Icon = item.kind === "quiz" ? ClipboardList : item.kind === "exam" ? CalendarDays : FileText;
    const iconColor = item.kind === "quiz"
      ? "bg-purple-500/15 text-purple-600 dark:text-purple-400"
      : item.kind === "exam"
        ? "bg-red-500/15 text-red-600 dark:text-red-400"
        : "bg-sky-500/15 text-sky-600 dark:text-sky-400";
    const course = (courses || []).find((cc) => cc.id === item.courseId);
    const courseLabel = course ? `${course.shortName || course.fullName}` : "";
    return (
      <div
        key={item.key}
        className="stagger-item"
        style={{ animationDelay: "0ms" }}
        role="listitem"
      >
        <Card
          className="card-hover hover-lift cursor-pointer"
          onClick={() => item.courseId != null && setSelectedCourseId(item.courseId)}
        >
          <CardContent className="p-4 flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${iconColor}`}>
              <Icon className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{item.title}</p>
              <p className="text-xs text-muted-foreground truncate">{courseLabel}</p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-sm font-semibold text-foreground font-mono">
                {new Date(item.ts).toLocaleDateString(lang, { month: "short", day: "numeric" })}
              </p>
              <p className="text-xs text-muted-foreground">{badge}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  };

  // Map real courses to the card shape used by the grid.
  // Supports semester filtering, pin-to-top, and ignoring/hiding.
  const displayCourses = useMemo(() => {
    const list = (courses || []).map((c) => {
      const raw = c.fullName || c.shortName || `Course ${c.id}`;
      const parts = describeCourse(raw);
      const sem = parseSemester(raw);
      return {
        id: c.id,
        code: parts.code ?? (c.shortName && c.shortName !== c.fullName ? tidyName(c.shortName) : null),
        name: parts.title,
        term: parts.term,
        isPortal: c.isPortal,
        semesterInfo: sem,
        isPinned: pinnedCourseIds.includes(c.id),
        isHidden: hiddenCourseIds.includes(c.id),
      };
    });

    // Filtering based on selectedSemesterTab
    let filtered = list;
    if (selectedSemesterTab === "hidden") {
      filtered = list.filter((c) => c.isHidden);
    } else if (selectedSemesterTab === "current") {
      filtered = list.filter((c) => {
        if (c.isHidden) return false;
        if (currentSemesterKey === "all") return !c.isPortal;
        return isCourseInSemester(c.semesterInfo, currentSemesterKey);
      });
      // Fallback: If current semester has 0 active courses, show all active courses
      if (filtered.length === 0) {
        filtered = list.filter((c) => !c.isHidden);
      }
    } else if (selectedSemesterTab === "all") {
      filtered = list.filter((c) => !c.isHidden);
    } else {
      filtered = list.filter((c) => !c.isHidden && c.semesterInfo.key === selectedSemesterTab);
    }

    const sortBy = settings.courseSortBy ?? "term";
    return [...filtered].sort((a, b) => {
      // Pinned courses always stay on top
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      if (sortBy === "name") {
        return a.name.localeCompare(b.name);
      }
      return b.semesterInfo.sortWeight - a.semesterInfo.sortWeight || a.name.localeCompare(b.name);
    });
  }, [courses, settings.courseSortBy, selectedSemesterTab, currentSemesterKey, hiddenCourseIds, pinnedCourseIds]);

  // Grade progress: one pass outlook per course shown under "My Courses", built from
  // its synced assessment categories (weights) and gradebook scores.
  const courseGrades = useMemo(
    () =>
      displayCourses
        .map((c) => ({ course: c, grade: buildCourseGrade(assignments.filter((a) => a.courseId === c.id)) }))
        .filter(({ grade }) => grade.outcome !== "no-data"),
    [displayCourses, assignments]
  );

  // Stats are computed from active non-hidden data.
  const quickStats = [
    { id: "dueSoon", tab: "calendar", label: t("dashboard.statDueSoon"), value: dueSoonCount, icon: CalendarDays, color: "text-amber-500", bg: "bg-amber-500/12" },
    { id: "courses", tab: "courses", label: t("dashboard.statTotalCourses"), value: activeRealCourses.length, icon: BookOpen, color: "text-primary", bg: "bg-primary/12" },
    { id: "pending", tab: "assignments", label: t("dashboard.statPending"), value: pendingAssignmentsCount, icon: Calendar, color: "text-orange-500", bg: "bg-orange-500/12" },
    { id: "notices", tab: "notifications", label: t("dashboard.statNewNotices"), value: (announcements || []).length, icon: Bell, color: "text-sky-500", bg: "bg-sky-500/12" },
    { id: "completed", tab: "assignments", label: t("dashboard.statCompleted"), value: completedAssignmentsCount, icon: GraduationCap, color: "text-emerald-500", bg: "bg-emerald-500/12" },
  ];

  // Get effective dark mode (resolve "system" to actual theme)
  const getEffectiveDarkMode = (): "dark" | "light" => {
    if (settings.darkMode === "system") {
      return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    return settings.darkMode === "dark" ? "dark" : "light";
  };

  // Theme toggle - toggle between light and dark
  const toggleTheme = () => {
    const currentEffective = getEffectiveDarkMode();
    const nextTheme = currentEffective === "dark" ? "light" : "dark";
    updateSettings({ darkMode: nextTheme });
  };

  // Get theme icon based on current effective mode
  const getThemeIcon = () => {
    if (getEffectiveDarkMode() === "dark") {
      return <Moon className="w-5 h-5" />;
    }
    return <Sun className="w-5 h-5" />;
  };

  // Get theme label for tooltip
  const getThemeLabel = () => {
    return getEffectiveDarkMode() === "dark" ? t("dashboard.themeDark") : t("dashboard.themeLight");
  };

  // Get file icon based on type
  const getFileIcon = (type: string) => {
    if (type === "video") return <Video className="w-5 h-5 text-purple-500" />;
    if (type === "folder") return <FolderOpen className="w-5 h-5 text-amber-500" />;
    return <FileText className={`w-5 h-5 ${type === "pdf" ? "text-red-500" : type === "doc" ? "text-blue-500" : type === "ppt" ? "text-orange-500" : "text-green-500"}`} />;
  };

  // Get notification icon based on type
  const getNotificationIcon = (type: string) => {
    switch (type) {
      case "assignment":
        return <Calendar className="w-5 h-5 text-accent" />;
      case "quiz":
        return <ClipboardList className="w-5 h-5 text-purple-600 dark:text-purple-400" />;
      case "exam":
        return <AlertTriangle className="w-5 h-5 text-destructive" />;
      case "grade":
        return <CheckCircle2 className="w-5 h-5 text-success" />;
      case "resource":
        return <FileText className="w-5 h-5 text-info" />;
      default:
        return <AlertCircle className="w-5 h-5 text-primary" />;
    }
  };

  // Shared course grid — used by both the home preview and the courses tab
  const renderCourseGrid = () => {
    if (isLoadingCourses && courses.length === 0) {
      return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" aria-hidden="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="rounded-2xl border bg-card p-5 space-y-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
              <Skeleton className="h-3 w-2/3" />
            </div>
          ))}
        </div>
      );
    }
    if (displayCourses.length === 0) {
      return (
        <div className="py-12 text-center">
          <p className="text-muted-foreground text-sm">
            {selectedSemesterTab === "hidden" ? t("courses.emptyHidden") : t("courses.emptySemester")}
          </p>
        </div>
      );
    }
    return (
      <div
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch"
        role="list"
        aria-label={t("dashboard.coursesAria")}
      >
        {displayCourses.map((course, index) => {
          const gradient = getUnitGradient(course.code || course.name, course.id);
          const semYear = parseSemester(course.name).year ?? parseSemester(course.term || "").year;
          const handbookUrl = !course.isPortal && course.code
            ? monashHandbookUnitUrl(course.code, semYear)
            : null;
          return (
          <div
            key={course.id}
            className="stagger-item h-full"
            style={{ animationDelay: `${index * 40 + 160}ms` }}
            role="listitem"
          >
            {/* h-full + flex-col make each card fill the grid row height; avoid overflow-hidden on card so Glisse Menu never clips */}
            <Card
              className={`card-hover-scale cursor-pointer touch-manipulation h-full flex flex-col relative transition-all duration-200 ${
                course.isHidden ? "opacity-75 border-dashed border-amber-500/40" : ""
              }`}
              onClick={() => setSelectedCourseId(course.id)}
            >
              <div
                className="h-24 shrink-0 rounded-t-[21px] flex items-center justify-center relative px-4"
                style={{ background: gradient.background }}
                aria-hidden="true"
              >
                {course.code ? (
                  <span className="text-xl font-bold text-white font-mono text-center leading-tight break-words line-clamp-2 drop-shadow-sm">
                    {course.code}
                  </span>
                ) : (
                  <BookOpen className="w-8 h-8 text-white/95 drop-shadow-sm" />
                )}

                {/* Top-right Pinned Badge & Glisse Menu */}
                <div
                  className="absolute top-2.5 right-2.5 flex items-center gap-1.5 z-10"
                  onClick={(e) => e.stopPropagation()}
                >
                  {course.isPinned && (
                    <span
                      className="px-2 py-0.5 rounded-full bg-black/35 text-amber-300 text-[10px] font-bold flex items-center gap-1 backdrop-blur-md shadow-sm"
                      title={t("courses.pinnedBadge")}
                    >
                      <Pin className="w-2.5 h-2.5 fill-current" />
                    </span>
                  )}

                  <GlisseMenu
                    aria-label="Course actions"
                    icon={<MoreVertical />}
                    align="end"
                    items={[
                      {
                        label: course.isPinned ? t("courses.actionUnpin") : t("courses.actionPin"),
                        icon: course.isPinned ? <PinOff /> : <Pin />,
                        onSelect: () => togglePinCourse(course.id),
                      },
                      {
                        label: course.isHidden ? t("courses.actionUnhide") : t("courses.actionHide"),
                        icon: course.isHidden ? <Eye /> : <EyeOff />,
                        onSelect: () => {
                          if (course.isHidden) {
                            unhideCourse(course.id);
                            showToast(t("courses.toastRestored"));
                          } else {
                            hideCourse(course.id);
                            showToast(t("courses.toastHidden"));
                          }
                        },
                      },
                      "separator",
                      ...(handbookUrl
                        ? [
                            {
                              label: phase1Copy(lang).grades.handbook(semYear),
                              icon: <GraduationCap />,
                              onSelect: () => void openLink(handbookUrl, `${course.code || "Unit"} Handbook`),
                            },
                          ]
                        : []),
                      {
                        label: t("courses.actionOpenInBrowser"),
                        icon: <ExternalLink />,
                        onSelect: () => openCourseInBrowser(course.id, course.name || course.code || undefined),
                      },
                    ]}
                  />
                </div>
              </div>
              <CardContent className="p-4 flex-1 flex flex-col">
                {course.isPortal && (
                  <Badge variant="secondary" className="text-xs mb-1.5 self-start">{t("dashboard.portalBadge")}</Badge>
                )}
                <h4 className="font-semibold mb-1 text-foreground line-clamp-2 min-h-[2.75rem]">
                  {course.name}
                </h4>
                <div className="flex items-center justify-between mt-auto pt-2">
                  {course.term && (
                    <p className="text-xs text-muted-foreground">{course.term}</p>
                  )}
                  {course.isHidden && (
                    <Button
                      variant="secondary"
                      size="sm"
                      className="h-6 text-[11px] px-2.5 ml-auto gap-1"
                      onClick={(e) => {
                        e.stopPropagation();
                        unhideCourse(course.id);
                        showToast(t("courses.toastRestored"));
                      }}
                    >
                      <Eye className="w-3 h-3 text-success" />
                      <span>{t("courses.actionUnhide")}</span>
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
          );
        })}
      </div>
    );
  };

  // ============================================================
  // VIEW SWITCHING: Render full-page sub-views when needed
  // ============================================================

  // Course detail view
  if (selectedCourseId !== null) {
    return (
      <Suspense fallback={<PageLoading />}>
        <CourseDetail
          courseId={selectedCourseId}
          initialTab={selectedCourseTab}
          onBack={() => { setSelectedCourseId(null); setSelectedCourseTab(undefined); }}
        />
      </Suspense>
    );
  }

  // Assignments view
  if (activeTab === "assignments") {
    return (
      <Suspense fallback={<PageLoading />}>
        <AssignmentsPage onBack={() => setActiveTab("home")} />
      </Suspense>
    );
  }

  // AI hub view
  if (activeTab === "ai") {
    return (
      <Suspense fallback={<PageLoading />}>
        <AIHubPage initialCourseId={guideCourseId} onBack={() => setActiveTab("home")} />
      </Suspense>
    );
  }

  // Quick links view
  if (activeTab === "links") {
    return (
      <Suspense fallback={<PageLoading />}>
        <LinksPage onBack={() => setActiveTab("home")} />
      </Suspense>
    );
  }

  // Settings view
  if (activeTab === "settings") {
    return (
      <Suspense fallback={<PageLoading />}>
        <SettingsPage
          onBack={() => {
            setInitialSettingsSection(undefined);
            setActiveTab("home");
          }}
          initialSection={initialSettingsSection}
        />
      </Suspense>
    );
  }

  const unreadNotificationsCount = (announcements || []).filter(
    (a: any) => !readAnnouncementIds.includes(a.id)
  ).length;

  // Dashboard view (home, courses, resources, calendar, notifications)
  return (
    <div className="h-screen overflow-hidden flex">
      {/* Skip to main content link (Accessibility) */}
      <a href="#main-content" className="skip-link">
        {t("dashboard.skipToMain")}
      </a>

      <SidebarProvider defaultOpen={true}>
        <Sidebar
          collapsible="icon"
          aria-label={t("dashboard.mainNav")}
          value={activeTab}
          onValueChange={(next) => {
            if (next) setActiveTab(next);
          }}
        >
          <SidebarHeader>
            <div className="flex items-center justify-between gap-2 px-1 py-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={appIcon}
                  alt="Muster App Icon"
                  className="w-8 h-8 rounded-xl shadow-sm ring-1 ring-white/25 object-cover shrink-0"
                />
                <div className="min-w-0">
                  <h1 className="font-bold text-sm leading-tight text-foreground truncate">{t("app.name")}</h1>
                  <p className="text-[11px] leading-snug text-muted-foreground mt-0.5 truncate">{t("app.tagline")}</p>
                </div>
              </div>
              <SidebarTrigger aria-label="Toggle sidebar" />
            </div>
          </SidebarHeader>

          <SidebarContent className="pt-2">
              {SIDEBAR_GROUPS.map((group) => (
                <SidebarGroup key={group.groupId}>
                  <SidebarGroupLabel>
                    {SIDEBAR_GROUP_LABELS[group.groupId][lang as keyof typeof SIDEBAR_GROUP_LABELS.study] ?? SIDEBAR_GROUP_LABELS[group.groupId].en}
                  </SidebarGroupLabel>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      {group.items.map((item) => {
                        const badgeCount =
                          item.id === "notifications" ? unreadNotificationsCount : undefined;
                        return (
                          <SidebarMenuItem key={item.id}>
                            <SidebarMenuButton value={item.id} tooltip={t(item.labelKey)}>
                              <item.icon className="w-[18px] h-[18px]" strokeWidth={1.85} />
                              <span>{t(item.labelKey)}</span>
                            </SidebarMenuButton>
                            {badgeCount !== undefined && badgeCount > 0 && (
                              <SidebarMenuBadge>{badgeCount}</SidebarMenuBadge>
                            )}
                          </SidebarMenuItem>
                        );
                      })}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
              ))}
          </SidebarContent>

          <SidebarFooter>
            <SidebarMenu>
              <SidebarMenuItem>
                <div className="flex items-center gap-2.5 px-1.5 py-1.5 rounded-2xl glass-surface">
                  <div
                    className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-primary-light flex items-center justify-center shrink-0"
                    aria-hidden="true"
                  >
                    <User className="w-4 h-4 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-xs truncate text-foreground">
                      {user?.fullName ?? "Student"}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {user?.email ?? "student@monash.edu"}
                    </p>
                  </div>
                  <GlisseButton
                    size="sm"
                    icon={<LogOut />}
                    onClick={handleLogout}
                    aria-label={t("dashboard.logout")}
                    title={t("dashboard.logout")}
                  />
                </div>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>
        </Sidebar>

        <LogoutDialog open={logoutOpen} onClose={() => setLogoutOpen(false)} />
        <WamCalculatorDialog open={wamOpen} onClose={() => setWamOpen(false)} />

        {/* Main content area */}
        <SidebarInset className="relative flex flex-col h-screen overflow-hidden bg-transparent">
          <main
            id="main-content"
            className="relative flex-1 flex flex-col overflow-hidden"
            role="main"
          >
            {/* Soft scroll-fade veil under floating toolbar so content never clashes with search bar */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 z-[20] h-[72px]"
              style={{
                background:
                  "linear-gradient(to bottom, color-mix(in srgb, var(--color-background) 92%, transparent) 42%, transparent)",
              }}
            />
            {/* Floating Glisse Toolbar */}
            <div
              className="pointer-events-none"
              style={{ position: "absolute", inset: "12px 16px auto", zIndex: 25 }}
            >
              <Toolbar
                aria-label={t("dashboard.mainNav")}
                className="pointer-events-auto w-full"
                items={[
                  <div key="search" ref={searchWrapRef} className="relative w-[320px] md:w-[380px] lg:w-[440px] shrink-0">
                    <SearchField
                      ref={searchInputRef}
                      aria-label={t("dashboard.search")}
                      placeholder={t("dashboard.searchPlaceholder")}
                      value={globalQuery}
                      clearable
                      onValueChange={(val) => {
                        setGlobalQuery(val);
                        setGlobalSearchOpen(true);
                      }}
                      onFocus={() => setGlobalSearchOpen(true)}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") closeGlobalSearch();
                      }}
                      trailing={
                        globalQuery === "" ? (
                          <kbd>{phase2Copy(lang).search.shortcutHint}</kbd>
                        ) : undefined
                      }
                      style={{ width: "100%", maxWidth: "none" }}
                    />

                    {/* Global search results dropdown */}
                    {globalSearchOpen && globalQuery.trim() !== "" && (
                      <div className="absolute left-0 right-0 top-full mt-2 z-50">
                        <Glass
                          variant="regular"
                          style={{ borderRadius: 20, padding: 4 }}
                          className="shadow-2xl overflow-hidden"
                        >
                          {globalResultCount === 0 && !localDocSearching ? (
                            <p className="px-4 py-4 text-center text-sm text-muted-foreground">
                              {t("dashboard.searchNoResults", { query: globalQuery.trim() })}
                            </p>
                          ) : (
                            <div className="max-h-[60vh] overflow-y-auto py-1">
                              {localDocSearching && localDocHits.length === 0 && (
                                <p className="px-4 py-2 text-xs text-muted-foreground flex items-center gap-2">
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  {phase2Copy(lang).search.searchingLocal}
                                </p>
                              )}
                              {localDocHits.length > 0 && (
                                <div>
                                  <p className="px-3 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                                    {phase2Copy(lang).search.localDocsTitle(localDocHits.length)}
                                  </p>
                                  {localDocHits.map((hit) => (
                                    <div
                                      key={`${hit.filePath}:${hit.page}`}
                                      className="px-3 py-2 hover:bg-secondary/60 rounded-xl flex items-start gap-2"
                                    >
                                      <button
                                        type="button"
                                        onClick={() =>
                                          goGlobalResult(async () => {
                                            try {
                                              const { openPath } = await import("@tauri-apps/plugin-opener");
                                              await openPath(hit.filePath);
                                            } catch (err) {
                                              showToast(err instanceof Error ? err.message : String(err));
                                            }
                                          })
                                        }
                                        className="flex-1 min-w-0 text-left space-y-1"
                                      >
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                          {hit.courseCode && (
                                            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{hit.courseCode}</Badge>
                                          )}
                                          {hit.weekLabel && (
                                            <Badge variant="outline" className="text-[10px] px-1.5 py-0">{hit.weekLabel}</Badge>
                                          )}
                                          <span className="text-sm font-medium truncate">{hit.fileName}</span>
                                          <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-primary shrink-0">
                                            {phase2Copy(lang).search.pageBadge(hit.page)}
                                          </span>
                                        </div>
                                        <p className="text-xs text-muted-foreground line-clamp-2">{hit.snippet}</p>
                                      </button>
                                      <button
                                        type="button"
                                        title={phase2Copy(lang).search.revealFolder}
                                        aria-label={phase2Copy(lang).search.revealFolder}
                                        onClick={async (e) => {
                                          e.stopPropagation();
                                          try {
                                            const { revealItemInDir } = await import("@tauri-apps/plugin-opener");
                                            await revealItemInDir(hit.filePath);
                                          } catch { /* silent */ }
                                        }}
                                        className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary shrink-0"
                                      >
                                        <FolderOpen className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}
                              {globalResults!.courses.length > 0 && (
                                <div>
                                  <p className="px-3 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                                    {t("nav.courses")} ({globalResults!.courses.length})
                                  </p>
                                  {globalResults!.courses.map((c) => (
                                    <button
                                      key={c.id}
                                      type="button"
                                      onClick={() =>
                                        goGlobalResult(() => setSelectedCourseId(c.id))
                                      }
                                      className="w-full text-left px-3 py-2 hover:bg-secondary/60 rounded-xl flex items-baseline gap-2"
                                    >
                                      <BookOpen className="w-4 h-4 text-primary shrink-0 self-center" />
                                      <span className="text-sm truncate">{c.fullName || c.shortName}</span>
                                    </button>
                                  ))}
                                </div>
                              )}
                              {globalResults!.assignments.length > 0 && (
                                <div>
                                  <p className="px-3 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                                    {t("nav.assignments")} ({globalResults!.assignments.length})
                                  </p>
                                  {globalResults!.assignments.map((a) => (
                                    <button
                                      key={`${a.courseId}-${a.id}`}
                                      type="button"
                                      onClick={() => goGlobalResult(() => setActiveTab("assignments"))}
                                      className="w-full text-left px-3 py-2 hover:bg-secondary/60 rounded-xl flex items-baseline gap-2"
                                    >
                                      <ClipboardList className="w-4 h-4 text-primary shrink-0 self-center" />
                                      <span className="text-sm truncate">{a.name}</span>
                                    </button>
                                  ))}
                                </div>
                              )}
                              {globalResults!.resources.length > 0 && (
                                <div>
                                  <p className="px-3 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                                    {t("nav.resources")} ({globalResults!.resources.length})
                                  </p>
                                  {globalResults!.resources.map((r) => (
                                    <button
                                      key={r.url}
                                      type="button"
                                      onClick={() =>
                                        goGlobalResult(() => {
                                          setActiveTab("resources");
                                          setSelectedResourceCourseId(r.courseId);
                                        })
                                      }
                                      className="w-full text-left px-3 py-2 hover:bg-secondary/60 rounded-xl flex items-baseline gap-2"
                                    >
                                      <FileText className="w-4 h-4 text-primary shrink-0 self-center" />
                                      <span className="text-sm truncate">{r.name}</span>
                                    </button>
                                  ))}
                                </div>
                              )}
                              {globalResults!.announcements.length > 0 && (
                                <div>
                                  <p className="px-3 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                                    {t("nav.notifications")} ({globalResults!.announcements.length})
                                  </p>
                                  {globalResults!.announcements.map((an) => (
                                    <button
                                      key={an.id}
                                      type="button"
                                      onClick={() => goGlobalResult(() => setActiveTab("notifications"))}
                                      className="w-full text-left px-3 py-2 hover:bg-secondary/60 rounded-xl flex items-baseline gap-2"
                                    >
                                      <Bell className="w-4 h-4 text-primary shrink-0 self-center" />
                                      <span className="text-sm truncate">{an.title}</span>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </Glass>
                      </div>
                    )}
                  </div>,
                  "spacer",
                  <div key="actions" className="flex items-center gap-2">
                    <DownloadCenter autoCloseKey={activeTab} />
                    <GlisseButton
                      icon={<CloudDownload />}
                      loading={syncStatus.isRunning}
                      aria-label={t("dashboard.refresh")}
                      title={
                        syncStatus.isRunning
                          ? t("dashboard.syncing")
                          : manualSyncCooldown
                            ? t("dashboard.refreshCooldown")
                            : t("dashboard.refresh")
                      }
                      aria-disabled={syncStatus.isRunning || manualSyncCooldown}
                      className={manualSyncCooldown && !syncStatus.isRunning ? "opacity-60" : undefined}
                      onClick={handleManualSync}
                    />
                    <LanguageSelect variant="ghost" />
                    <GlisseButton
                      icon={getThemeIcon()}
                      onClick={toggleTheme}
                      aria-label={t("dashboard.themeToggleAria", { mode: getThemeLabel() })}
                      title={getThemeLabel()}
                    />
                    <div className="relative inline-flex">
                      <GlisseButton
                        icon={<Bell />}
                        aria-label={t("nav.notifications")}
                        onClick={() => setActiveTab("notifications")}
                      />
                      {unreadNotificationsCount > 0 && (
                        <span
                          className="pointer-events-none absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-accent ring-2 ring-background"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                  </div>,
                ]}
              />
            </div>

            {/* Content area: native overflow scrolling under the floating Toolbar.
                A plain div avoids Glisse's Chromium mask/filter soften on every wheel tick. */}
            <div className="flex-1 min-h-0 overflow-y-auto">
              <div className="px-6 pt-20 pb-10 max-w-6xl mx-auto w-full fade-in">
          {/* Update available banner — shown only inside the real app (after login),
              when a newer GitHub release was found by the silent launch check. */}
          {updateBanner && (
            <div className="mb-6 p-4 rounded-2xl bg-primary/10 border border-primary/30 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => openReleaseUrl(updateBanner.htmlUrl)}
                className="flex items-start gap-3 text-left flex-1 min-w-0 group"
              >
                <Sparkles className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                <p className="font-semibold text-foreground group-hover:underline">
                  {t("dashboard.updateBanner", { version: updateBanner.version || updateBanner.tagName })}
                </p>
              </button>
              {bannerInstalled ? (
                <Button size="sm" onClick={() => relaunchApp()}>
                  {t("settings.about.restartNow")}
                </Button>
              ) : (
                <Button size="sm" onClick={installFromBanner} disabled={bannerInstalling}>
                  {bannerInstalling
                    ? bannerPercent === null
                      ? t("settings.about.installingUnknown")
                      : t("settings.about.installingUpdate", { percent: bannerPercent })
                    : t("settings.about.installUpdate")}
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={() => setUpdateBanner(null)} aria-label={t("common.close")}>
                <X className="w-4 h-4" />
              </Button>
            </div>
          )}

          {/* Reminder Banner */}
          {reminderBanner && (
            <div className="mb-6 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-amber-600 dark:text-amber-400">{reminderBanner.title}</p>
                  <p className="text-sm text-muted-foreground mt-0.5">{reminderBanner.body}</p>
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setReminderBanner(null)} aria-label={t("common.close")}>
                <X className="w-4 h-4" />
              </Button>
            </div>
          )}

          {/* Real-time Syncing Progress Banner — shown for the startup auto-sync
              (first run and every later launch) AND for manual syncs. */}
          {syncStatus.isRunning && (
            <div className="mb-6 rounded-2xl border border-primary/25 bg-gradient-to-r from-primary/15 via-primary/5 to-info/15 backdrop-blur-md p-5 shadow-sm overflow-hidden">
              <div className="flex items-center gap-4">
                {/* Progress ring with real % when the backend reports it, spinning arc otherwise */}
                <div className="relative w-12 h-12 shrink-0">
                  {syncProgress && syncProgress.total > 0 ? (
                    <>
                      <svg viewBox="0 0 48 48" className="w-12 h-12 -rotate-90">
                        <circle cx="24" cy="24" r="20" fill="none" strokeWidth="5" className="stroke-primary/15" />
                        <circle
                          cx="24"
                          cy="24"
                          r="20"
                          fill="none"
                          strokeWidth="5"
                          strokeLinecap="round"
                          className="stroke-primary transition-all duration-500 ease-out"
                          strokeDasharray={2 * Math.PI * 20}
                          strokeDashoffset={
                            2 * Math.PI * 20 *
                            (1 - Math.min(100, Math.max(0, Math.round((syncProgress.done / syncProgress.total) * 100))) / 100)
                          }
                        />
                      </svg>
                      <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold text-primary">
                        {Math.round((syncProgress.done / syncProgress.total) * 100)}%
                      </span>
                    </>
                  ) : (
                    <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
                  )}
                </div>

                {/* Title + live stage description */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-semibold text-sm text-foreground">{t("dashboard.syncBannerTitle")}</h4>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/15 text-primary font-mono font-medium animate-pulse">
                      {t("dashboard.syncBannerBadge")}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                    {syncProgress && syncProgress.total > 0
                      ? t((`dashboard.syncProgress.${syncProgress.phase}`) as TranslationKey, {
                          done: syncProgress.done,
                          total: syncProgress.total,
                        })
                      : t("dashboard.syncBannerDesc")}
                  </p>
                </div>

                {/* Live indicator */}
                <div className="hidden sm:flex items-center gap-2 shrink-0">
                  <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                  <span className="text-xs text-muted-foreground">{t("dashboard.syncLive")}</span>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================ */}
          {/* HOME TAB */}
          {/* ============================================================ */}
          {activeTab === "home" && (
            <>
              {/* Welcome section */}
              <div className="mb-8">
                <h2 className="text-2xl font-bold mb-2 text-foreground">
                  {t("dashboard.welcomeBack", { name: user?.fullName ?? t("dashboard.student") })}
                </h2>
                <p className="text-muted-foreground line-length">
                  {t("dashboard.welcomeHint")}
                </p>
              </div>


              <StudyGuideOverview />
              {/* Stat cards - interactive Liquid Glass shortcuts */}
              <div
                className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-8"
                role="list"
                aria-label={t("dashboard.statsAria")}
              >
                {quickStats.map((stat, index) => (
                  <div
                    key={stat.id}
                    className="stagger-item"
                    style={{ animationDelay: `${index * 40}ms` }}
                    role="listitem"
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setActiveTab(stat.tab)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setActiveTab(stat.tab);
                        }
                      }}
                      style={{ borderRadius: 22 }}
                      className="glass-surface cursor-pointer h-full flex flex-col justify-between gap-3 p-[18px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        {isLoadingCourses && courses.length === 0 ? (
                          <Skeleton className="h-4 w-20" />
                        ) : (
                          <span className="text-sm font-medium text-muted-foreground">
                            {stat.label}
                          </span>
                        )}
                        {isLoadingCourses && courses.length === 0 ? (
                          <Skeleton className="h-7 w-7 rounded-full" />
                        ) : (
                          <span className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${stat.bg}`}>
                            <stat.icon className={`w-4 h-4 ${stat.color}`} aria-hidden="true" />
                          </span>
                        )}
                      </div>
                      {isLoadingCourses && courses.length === 0 ? (
                        <Skeleton className="h-8 w-14" />
                      ) : (
                        <div className="text-3xl font-bold text-foreground tabular-nums tracking-tight">
                          {stat.value}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Today's / Next Allocate+ Class spotlight (shown when classes exist) */}
              {(() => {
                const mergedTimetable = mergeTimetableSessions(timetableClasses, timetableIcsClasses, courses);
                const spotlight = findCurrentOrNextClass(mergedTimetable);
                if (!spotlight) return null;
                const tt = phase3Copy(lang).timetable;
                const countdown =
                  spotlight.status === "live"
                    ? tt.endsInMinutes(spotlight.diffMinutes)
                    : spotlight.diffMinutes < 60
                      ? tt.inMinutes(spotlight.diffMinutes)
                      : tt.inHoursMinutes(Math.floor(spotlight.diffMinutes / 60), spotlight.diffMinutes % 60);
                return (
                  <div className="mb-6">
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="text-lg font-semibold text-foreground">{tt.todayClassesTitle}</h3>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-muted-foreground"
                        onClick={() => setActiveTab("timetable")}
                      >
                        {tt.viewTimetable}
                        <ChevronRight className="w-4 h-4 ml-1" />
                      </Button>
                    </div>
                    <div
                      onClick={() =>
                        spotlight.session.courseId
                          ? setSelectedCourseId(spotlight.session.courseId)
                          : setActiveTab("timetable")
                      }
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          if (spotlight.session.courseId) setSelectedCourseId(spotlight.session.courseId);
                          else setActiveTab("timetable");
                        }
                      }}
                      className="cursor-pointer rounded-2xl glass-surface border border-primary/20 p-4 flex items-center justify-between gap-4 hover:shadow-md transition-all"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className="w-11 h-11 rounded-2xl flex items-center justify-center text-white text-[11px] font-bold shrink-0 shadow-sm"
                          style={{ background: getUnitGradient(spotlight.session.courseCode).background }}
                        >
                          {spotlight.session.courseCode.slice(0, 7)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                                spotlight.status === "live"
                                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                  : "bg-primary/15 text-primary"
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  spotlight.status === "live" ? "bg-emerald-500 animate-pulse" : "bg-primary"
                                }`}
                              />
                              {spotlight.status === "live" ? tt.inProgressLabel : tt.nextClassLabel}
                            </span>
                            <span className="text-xs font-semibold tabular-nums text-foreground">{countdown}</span>
                            <Badge variant="outline" className="text-[11px]">{spotlight.session.activityType}</Badge>
                          </div>
                          <p className="text-sm font-semibold text-foreground truncate mt-1">
                            {spotlight.session.courseCode} · {spotlight.session.courseName}
                          </p>
                          <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5 flex-wrap">
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Clock className="w-3.5 h-3.5" />
                              {spotlight.session.date} {spotlight.session.startTime}–{spotlight.session.endTime}
                            </span>
                            {spotlight.session.location && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5" />
                                {spotlight.session.location}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                    </div>
                  </div>
                );
              })()}

              {/* Due in the next 7 days (unified deadline timeline) */}
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-semibold text-foreground">{t("dashboard.dueIn7")}</h3>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground"
                  onClick={() => setActiveTab("calendar")}
                >
                  {t("dashboard.viewCalendar")}
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
              {dueSoonCount === 0 && (isLoadingCourses || syncStatus.isRunning) && assignments.length === 0 ? (
                // Still syncing with nothing cached: "nothing due" would be a false negative.
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6" aria-busy="true" aria-label={t("dashboard.syncingData")}>
                  {[0, 1].map((i) => (
                    <div key={i} className="rounded-2xl border border-border bg-card p-4 flex items-center gap-3">
                      <Skeleton className="h-9 w-9 rounded-xl" />
                      <div className="flex-1 space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/3" /></div>
                      <Skeleton className="h-6 w-16 rounded-full" />
                    </div>
                  ))}
                </div>
              ) : dueSoonCount === 0 ? (
                <div className="mb-6">
                  <p className="text-sm text-muted-foreground">{t("dashboard.upcomingEmpty")}</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6" role="list" aria-label={t("dashboard.dueIn7")}>
                  {deadlineItems
                    .filter((d) => {
                      const diff = getCalendarDayDiff(d.ts);
                      return d.ts >= Date.now() && diff !== null && diff >= 0 && diff <= 7;
                    })
                    .slice(0, 6)
                    .map(renderDeadlineCard)}
                </div>
              )}

              {/* Exam timetable */}
              <div className="mb-3 flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <h3 className="text-lg font-semibold text-foreground">{t("dashboard.examsTitle")}</h3>
                  <p className="text-xs text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span>{t("dashboard.examsSubtitle")}</span>
                    <span aria-hidden="true">·</span>
                    <span>{t("dashboard.examsAutomatic")}</span>
                    {(examsCheckedAt || examsFetchedAt) && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{t("dashboard.examsCheckedAt")}: {new Date(examsCheckedAt || examsFetchedAt!).toLocaleString(lang)}</span>
                      </>
                    )}
                  </p>
                </div>
                {exams.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 px-3 text-xs gap-1.5 shrink-0"
                    onClick={async () => {
                      const p1 = phase1Copy(lang);
                      const icsEvents: IcsExportEvent[] = exams
                        .map((exam) => {
                          const startMs = new Date(exam.startAt || exam.date).getTime();
                          const endMs = exam.endAt
                            ? new Date(exam.endAt).getTime()
                            : exam.durationMinutes
                              ? startMs + exam.durationMinutes * 60_000
                              : startMs + 120 * 60_000;
                          const location = [exam.location, exam.seatNumber ? `Seat ${exam.seatNumber}` : ""]
                            .filter(Boolean)
                            .join(" · ");
                          return {
                            key: `exam-${exam.id}`,
                            summary: `${exam.courseCode} ${exam.examType}`,
                            startMs,
                            endMs,
                            location: location || undefined,
                            description: exam.instructions || exam.courseName,
                            url: exam.url,
                            category: "EXAM",
                          };
                        })
                        .filter((e) => Number.isFinite(e.startMs) && e.startMs > 0);
                      if (icsEvents.length === 0) {
                        showToast(p1.ics.nothingToExport);
                        return;
                      }
                      try {
                        const ok = await exportCalendarIcs(
                          "monash-exams.ics",
                          buildMusterIcs(icsEvents, { calendarName: "Monash Exams (Muster)" }),
                        );
                        if (ok) showToast(p1.ics.exported(icsEvents.length));
                      } catch (err) {
                        showToast(err instanceof Error ? err.message : String(err));
                      }
                    }}
                  >
                    <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    {phase1Copy(lang).ics.exportExams}
                  </Button>
                )}
              </div>
              {examLoadStatus === "error" && (
                <p role="alert" className="mb-3 text-sm text-destructive">
                  {t(examErrorKey(examError))}{" "}
                  <button type="button" className="underline underline-offset-2 font-medium hover:opacity-80" onClick={() => reportProblem(`Exam timetable: ${examError ?? "unknown error"}`)}>
                    {t("feedback.reportThis")}
                  </button>
                </p>
              )}
              {exams.length === 0 ? (
                <div style={{ borderRadius: 20 }} className="glass-surface mb-8 flex items-center gap-3 p-[14px] px-[18px]">
                  <span className="w-8 h-8 rounded-full bg-secondary/80 flex items-center justify-center shrink-0">
                    <CalendarDays className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
                  </span>
                  <p className="text-sm text-muted-foreground">
                    {examLoadStatus === "loading" ? t("dashboard.examsLoading") : examsFetched && examLoadStatus !== "error" ? t("dashboard.examsEmpty") : t("dashboard.examsNotLoaded")}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-8" role="list" aria-label={t("dashboard.examsTitle")}>
                  {exams.map((exam) => (
                    <ExamCard key={exam.id} exam={exam} />
                  ))}
                </div>
              )}

              {/* Grades progress */}
              {(() => {
                const p1 = phase1Copy(lang);
                const homeTargetMark = GRADE_BAND_MARKS[homeGradeBand];
                return (
                  <>
                    <div className="mb-4 flex items-center justify-between gap-3 flex-wrap">
                      <h3 className="text-lg font-semibold text-foreground">{t("dashboard.gradesProgress")}</h3>
                      <div className="flex items-center gap-2 flex-wrap">
                        {courseGrades.length > 0 && (
                          <SegmentedControl
                            size="sm"
                            aria-label={p1.grades.targetLabel}
                            value={homeGradeBand}
                            onValueChange={(v) => setHomeGradeBand(v as GradeBand)}
                            items={(["P", "C", "D", "HD"] as GradeBand[]).map((band) => ({
                              value: band,
                              label: p1.grades.bandLabel(band, GRADE_BAND_MARKS[band]),
                            }))}
                          />
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 px-3 text-xs gap-1.5"
                          onClick={() => setWamOpen(true)}
                        >
                          <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
                          {p1.wam.openButton}
                        </Button>
                      </div>
                    </div>
                    {courseGrades.length > 0 && <GradeLegend className="mb-3" targetMark={homeTargetMark} />}
                    {courseGrades.length === 0 && (isLoadingCourses || syncStatus.isRunning) ? (
                      <div style={{ borderRadius: 22 }} className="glass-surface mb-8 divide-y divide-border/60 p-2" aria-busy="true" aria-label={t("dashboard.syncingData")}>
                        {[0, 1, 2].map((i) => (
                          <div key={i} className="px-4 py-3 space-y-2">
                            <div className="flex justify-between gap-4"><Skeleton className="h-4 w-1/3" /><Skeleton className="h-3 w-24" /></div>
                            <Skeleton className="h-2 w-full rounded-full" />
                            <Skeleton className="h-3 w-1/2" />
                          </div>
                        ))}
                      </div>
                    ) : courseGrades.length === 0 ? (
                      <div style={{ borderRadius: 22 }} className="glass-surface mb-8 p-6 text-center">
                        <GradeEmptyIllustration className="w-28 h-28 mx-auto mb-3" />
                        <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
                          {t("dashboard.gradesNoData")}
                        </p>
                      </div>
                    ) : (
                      <div style={{ borderRadius: 22 }} className="glass-surface mb-8 divide-y divide-border/60 p-2" role="list" aria-label={t("dashboard.gradesProgress")}>
                        {courseGrades.map(({ course, grade }) => (
                          <div key={course.id} role="listitem">
                            <CourseGradeRow
                              code={course.code}
                              name={course.term && courseGrades.filter((x) => x.course.name === course.name).length > 1 ? `${course.name} (${course.term})` : course.name}
                              grade={grade}
                              targetMark={homeTargetMark}
                              onOpen={() => { setSelectedCourseTab("assignments"); setSelectedCourseId(course.id); }}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                );
              })()}

              {/* Course grid */}
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-semibold text-foreground">{t("dashboard.myCourses")}</h3>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground"
                  onClick={() => setActiveTab("courses")}
                >
                  {t("dashboard.viewAll")}
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>

              {loadError && (
                <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-destructive/10 border border-destructive/20 text-sm text-destructive flex items-start justify-between gap-3">
                  <div className="min-w-0 leading-relaxed">
                    {/decoding response body|Failed to read courses page|PORTAL_NETWORK/i.test(loadError)
                      ? t("dashboard.courseNetworkError")
                      : loadError}{" "}
                    <button type="button" className="underline underline-offset-2 font-medium hover:opacity-80" onClick={() => reportProblem(`Course loading: ${loadError}`)}>
                      {t("feedback.reportThis")}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLoadError(null)}
                    aria-label={t("common.close") || "Close"}
                    className="p-1 -mr-1 -mt-0.5 rounded-lg text-destructive/75 hover:text-destructive hover:bg-destructive/15 transition-colors shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {renderCourseGrid()}
            </>
          )}

          {/* ============================================================ */}
          {/* TIMETABLE TAB (Allocate+ Dedicated Weekly UI/UX) */}
          {/* ============================================================ */}
          {activeTab === "timetable" && (
            <TimetableView
              onOpenCourse={(cid) => setSelectedCourseId(cid)}
              onOpenExternalUrl={async (url, title) => {
                try {
                  const { invoke } = await import("@tauri-apps/api/core");
                  await invoke("open_in_app_webview", { url, title: title || "Monash" });
                } catch {
                  try {
                    const { openUrl } = await import("@tauri-apps/plugin-opener");
                    await openUrl(url);
                  } catch { /* silent */ }
                }
              }}
            />
          )}

          {/* ============================================================ */}
          {/* CALENDAR TAB */}
          {/* ============================================================ */}
          {activeTab === "calendar" && (
            <>
              <div className="mb-8 flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <h2 className="text-2xl font-bold mb-2 text-foreground">{t("dashboard.calendarTitle")}</h2>
                  <p className="text-muted-foreground line-length">
                    {t("dashboard.calendarSubtitle")}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-10 px-3 text-xs gap-1.5"
                    onClick={async () => {
                      const p1 = phase1Copy(lang);
                      const scoped = calFilter === "all"
                        ? deadlineItems
                        : deadlineItems.filter((d) => String(d.courseId) === calFilter);
                      const icsEvents: IcsExportEvent[] = scoped.map((d) => {
                        const course = courses.find((cc) => cc.id === d.courseId);
                        const courseTag = course?.shortName || course?.fullName || "";
                        const examMatch = d.kind === "exam"
                          ? exams.find((ex) => `exam:${ex.id}` === d.key)
                          : undefined;
                        const endMs = examMatch?.endAt
                          ? new Date(examMatch.endAt).getTime()
                          : examMatch?.durationMinutes
                            ? d.ts + examMatch.durationMinutes * 60_000
                            : undefined;
                        const location = examMatch
                          ? [examMatch.location, examMatch.seatNumber ? `Seat ${examMatch.seatNumber}` : ""]
                              .filter(Boolean)
                              .join(" · ")
                          : undefined;
                        return {
                          key: d.key,
                          summary: courseTag ? `[${courseTag}] ${d.title}` : d.title,
                          startMs: d.ts,
                          endMs,
                          location: location || undefined,
                          description: course?.fullName || undefined,
                          category: d.kind.toUpperCase(),
                        };
                      });
                      if (icsEvents.length === 0) {
                        showToast(p1.ics.nothingToExport);
                        return;
                      }
                      try {
                        const ok = await exportCalendarIcs(
                          "monash-deadlines.ics",
                          buildMusterIcs(icsEvents, { calendarName: "Monash Deadlines (Muster)" }),
                        );
                        if (ok) showToast(p1.ics.exported(icsEvents.length));
                      } catch (err) {
                        showToast(err instanceof Error ? err.message : String(err));
                      }
                    }}
                  >
                    <CalendarPlus className="w-4 h-4" aria-hidden="true" />
                    {phase1Copy(lang).ics.exportCalendar}
                  </Button>
                  <GlisseSelect
                    aria-label={t("dashboard.allCourses")}
                    value={calFilter}
                    onValueChange={setCalFilter}
                    items={[
                      { value: "all", label: t("dashboard.allCourses") },
                      ...(courses || [])
                        .filter((cc) => deadlineItems.some((d) => d.courseId === cc.id))
                        .map((cc) => ({
                          value: String(cc.id),
                          label: cc.shortName || cc.fullName,
                        })),
                    ]}
                  />
                </div>
              </div>

              {deadlineItems.length === 0 ? (
                <p className="text-muted-foreground">{t("dashboard.noEvents")}</p>
              ) : (
                (() => {
                  const now = Date.now();
                  const groups: { label: string; items: typeof deadlineItems }[] = [
                    {
                      label: t("dashboard.today"),
                      items: deadlineItems.filter((d) => d.ts >= now && getCalendarDayDiff(d.ts) === 0),
                    },
                    {
                      label: t("dashboard.next7"),
                      items: deadlineItems.filter((d) => {
                        const diff = getCalendarDayDiff(d.ts);
                        return diff !== null && diff >= 1 && diff <= 7;
                      }),
                    },
                    {
                      label: t("dashboard.thisMonth"),
                      items: deadlineItems.filter((d) => {
                        const diff = getCalendarDayDiff(d.ts);
                        return diff !== null && diff > 7 && diff <= 30;
                      }),
                    },
                    {
                      label: t("dashboard.later"),
                      items: deadlineItems.filter((d) => {
                        const diff = getCalendarDayDiff(d.ts);
                        return diff !== null && diff > 30;
                      }),
                    },
                  ];
                  const visible = groups
                    .map((g) => ({
                      ...g,
                      items: g.items.filter((d) => calFilter === "all" || String(d.courseId) === calFilter),
                    }))
                    .filter((g) => g.items.length > 0);
                  return visible.length === 0 ? (
                    <p className="text-muted-foreground">{t("dashboard.noEvents")}</p>
                  ) : (
                    visible.map((g) => (
                      <div key={g.label}>
                        <h3 className="text-lg font-semibold text-foreground mb-3">{g.label}</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6" role="list">
                          {g.items.map(renderDeadlineCard)}
                        </div>
                      </div>
                    ))
                  );
                })()
              )}
            </>
          )}

          {/* ============================================================ */}
          {/* COURSES TAB */}
          {/* ============================================================ */}
          {activeTab === "courses" && (
            <>
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold mb-1 text-foreground">
                    {t("dashboard.coursesTitle")}
                  </h2>
                  <p className="text-muted-foreground text-sm line-length">
                    {t("dashboard.coursesSubtitle")}
                  </p>
                </div>
                <span className="text-sm text-muted-foreground font-mono flex-shrink-0">
                  {t("dashboard.coursesCount", { count: displayCourses.length })}
                </span>
              </div>

              {/* Semester Filter Segmented Pills */}
              <div
                className="flex items-center gap-2 mb-6 overflow-x-auto pb-1.5 scrollbar-none"
                role="tablist"
                aria-label={t("dashboard.coursesTitle")}
              >
                <Button
                  variant={selectedSemesterTab === "current" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSelectedSemesterTab("current")}
                  className="gap-1.5 shrink-0 rounded-full font-medium"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>{t("courses.filterCurrent")}</span>
                </Button>

                {semesterTabs.map((tab) => (
                  <Button
                    key={tab.key}
                    variant={selectedSemesterTab === tab.key ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSelectedSemesterTab(tab.key)}
                    className="gap-1.5 shrink-0 rounded-full"
                  >
                    <span>{tab.label}</span>
                    <span className="text-[11px] px-1.5 py-0.2 rounded-full bg-muted/60 font-mono">
                      {tab.count}
                    </span>
                  </Button>
                ))}

                <Button
                  variant={selectedSemesterTab === "all" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSelectedSemesterTab("all")}
                  className="shrink-0 rounded-full"
                >
                  <span>{t("courses.filterAll")}</span>
                </Button>

                {hiddenCourseIds.length > 0 && (
                  <Button
                    variant={selectedSemesterTab === "hidden" ? "secondary" : "ghost"}
                    size="sm"
                    onClick={() => setSelectedSemesterTab("hidden")}
                    className="gap-1.5 shrink-0 rounded-full text-muted-foreground hover:text-foreground ml-auto border border-dashed border-border/80"
                  >
                    <EyeOff className="w-3.5 h-3.5 text-amber-500" />
                    <span>{t("courses.filterHidden", { count: hiddenCourseIds.length })}</span>
                  </Button>
                )}
              </div>

              {loadError && (
                <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-destructive/10 border border-destructive/20 text-sm text-destructive flex items-start justify-between gap-3">
                  <div className="min-w-0 leading-relaxed">
                    {/decoding response body|Failed to read courses page|PORTAL_NETWORK/i.test(loadError)
                      ? t("dashboard.courseNetworkError")
                      : loadError}{" "}
                    <button type="button" className="underline underline-offset-2 font-medium hover:opacity-80" onClick={() => reportProblem(`Course loading: ${loadError}`)}>
                      {t("feedback.reportThis")}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLoadError(null)}
                    aria-label={t("common.close") || "Close"}
                    className="p-1 -mr-1 -mt-0.5 rounded-lg text-destructive/75 hover:text-destructive hover:bg-destructive/15 transition-colors shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {renderCourseGrid()}
            </>
          )}

          {/* ============================================================ */}
          {/* RESOURCES TAB */}
          {/* ============================================================ */}
          {activeTab === "resources" && (
            <>
              <div className="mb-8 flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold mb-2 text-foreground">{t("dashboard.resourcesTitle")}</h2>
                  <p className="text-muted-foreground line-length">
                    {t("dashboard.resourcesSubtitle")}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleManualSync}
                  // `disabled` would apply pointer-events-none (button.tsx) and swallow the
                  // native title tooltip — use aria-disabled + visual dimming instead; the
                  // click guard lives inside handleManualSync.
                  className={"gap-2" + (syncStatus.isRunning || isLoadingCourses || manualSyncCooldown ? " opacity-50 cursor-not-allowed" : "")}
                  title={
                    syncStatus.isRunning
                      ? t("dashboard.syncing")
                      : manualSyncCooldown
                        ? t("dashboard.refreshCooldown")
                        : t("dashboard.refresh")
                  }
                  aria-disabled={syncStatus.isRunning || isLoadingCourses || manualSyncCooldown}
                >
                  {syncStatus.isRunning ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{t("dashboard.syncing")}</span>
                    </>
                  ) : (
                    <>
                      <CloudDownload className="w-4 h-4" />
                      <span>{manualSyncCooldown ? t("dashboard.refreshCooldown") : t("dashboard.refresh")}</span>
                    </>
                  )}
                </Button>
              </div>

              <div className="mb-3 max-w-md">
                <SearchField
                  aria-label={t("dashboard.resourcesSearchPlaceholder")}
                  placeholder={t("dashboard.resourcesSearchPlaceholder")}
                  value={resourceQuery}
                  onValueChange={setResourceQuery}
                  clearable
                  style={{ width: "100%", maxWidth: "none" }}
                />
              </div>

              {/* Unit primary selector: picking a course renders only that course, fixing overload/lag */}
              <div className="flex items-center gap-2 mb-4 overflow-x-auto pb-1" role="tablist" aria-label={t("dashboard.resourcesUnitFilterLabel")}>
                <Button
                  variant={selectedResourceCourseId == null ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSelectedResourceCourseId(null)}
                  aria-pressed={selectedResourceCourseId == null}
                  className="shrink-0"
                >
                  {t("dashboard.resourcesAllUnits")}
                  <span className="ml-1 text-xs opacity-70">{resources.filter((r) => r.courseId !== 1).length}</span>
                </Button>
                {unitOptions.map((opt) => (
                  <Button
                    key={opt.id}
                    variant={selectedResourceCourseId === opt.id ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSelectedResourceCourseId(opt.id)}
                    aria-pressed={selectedResourceCourseId === opt.id}
                    className="shrink-0"
                  >
                    {opt.label}
                    <span className="ml-1 text-xs opacity-70">{opt.count}</span>
                  </Button>
                ))}
              </div>

              {/* Type filter (secondary): all / files / links / folders, applied to the current Unit */}
              <div className="flex items-center gap-2 mb-5 flex-wrap">
                <SegmentedControl
                  size="sm"
                  aria-label={t("dashboard.resourcesFilterAll")}
                  value={resourceTypeFilter}
                  onValueChange={(v) => setResourceTypeFilter(v as "all" | "file" | "link" | "folder")}
                  items={[
                    { value: "all", label: t("dashboard.resourcesFilterAll") },
                    { value: "file", label: t("dashboard.resourcesFilterFiles") },
                    { value: "link", label: t("dashboard.resourcesFilterLinks") },
                    { value: "folder", label: t("dashboard.resourcesFilterFolders") },
                  ]}
                />
                {filteredDownloadable.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={toggleSelectAll}
                    className="ml-auto shrink-0"
                  >
                    {allFilteredSelected ? t("dashboard.deselectAll") : t("dashboard.selectAll")}
                  </Button>
                )}
              </div>

              {/* Batch-download action bar: appears once at least one resource is selected */}
              {selectedResourceUrls.size > 0 && (
                <div style={{ borderRadius: 16 }} className="glass-surface flex items-center gap-3 mb-4 p-2.5 px-4">
                  <span className="text-sm font-medium">{t("dashboard.selectedCount", { count: selectedResourceUrls.size })}</span>
                  <div className="ml-auto flex items-center gap-2">
                    <Button size="sm" variant="outline" onClick={() => setSelectedResourceUrls(new Set())} disabled={batchDownloading}>
                      {t("common.cancel")}
                    </Button>
                    <Button size="sm" onClick={handleBatchDownloadSelected} disabled={batchDownloading}>
                      {batchDownloading ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                          {batchProgress
                            ? `${batchProgress.done}/${batchProgress.total}`
                            : ""}
                        </>
                      ) : (
                        <Download className="w-4 h-4 mr-1" />
                      )}
                      {t("dashboard.downloadSelected")}
                    </Button>
                  </div>
                </div>
              )}

              {unitScopedResources.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-14 text-center">
                  <EmptyBox className="w-32 h-32 mb-4" />
                  <p className="text-sm font-medium text-muted-foreground">{t("dashboard.noResources")}</p>
                  <p className="text-xs text-muted-foreground/60 mt-1">{t("dashboard.noResourcesHint")}</p>
                </div>
              ) : selectedResourceCourseId != null ? (
                // Single Unit mode: render that course grouped by week directly (no per-course wrapper, lighter)
                (() => {
                  const course = courses.find((c) => c.id === selectedResourceCourseId);
                  const unitLabel =
                    course?.shortName ||
                    course?.fullName ||
                    `Course ${selectedResourceCourseId}`;
                  return (
                    <section aria-label={unitLabel}>
                      <div className="flex items-center gap-2 mb-3">
                        <h3 className="font-semibold text-foreground truncate">{unitLabel}</h3>
                        <Badge variant="secondary" className="text-xs shrink-0">{unitScopedResources.length}</Badge>
                      </div>
                      {renderWeekGroups(unitScopedResources, unitLabel)}
                    </section>
                  );
                })()
              ) : (
                // All Units mode: course -> week, truncated to 30 items per course by default
                <div className="space-y-6">
                  {groupedResources.map(([courseId, items]) => {
                    const course = courses.find((c) => c.id === courseId);
                    const label =
                      course?.shortName ||
                      course?.fullName ||
                      (courseId === 0 ? t("dashboard.resourcesUnknownCourse") : `Course ${courseId}`);
                    const expanded = expandedCourses.has(courseId);
                    const visible = expanded ? items : items.slice(0, 30);
                    return (
                      <section key={courseId} aria-label={label}>
                        <div className="flex items-center gap-2 mb-3">
                          <h3 className="font-semibold text-foreground truncate">{label}</h3>
                          <Badge variant="secondary" className="text-xs shrink-0">{items.length}</Badge>
                          {items.length > 30 && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="ml-auto shrink-0"
                              onClick={() => toggleExpand(courseId)}
                            >
                              {expanded
                                ? t("dashboard.resourcesShowLess")
                                : `${t("dashboard.resourcesShowAll")} (${items.length - 30})`}
                            </Button>
                          )}
                        </div>
                        {renderWeekGroups(visible, label)}
                      </section>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* NOTIFICATIONS TAB */}
          {/* ============================================================ */}
          {activeTab === "notifications" && (
            <>
              <div className="mb-8 flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold mb-2 text-foreground">{t("dashboard.notificationsTitle")}</h2>
                  <p className="text-muted-foreground line-length">
                    {t("dashboard.notificationsSubtitle")}
                  </p>
                </div>
                {/* Show only while there are unread items; the button disappears once everything is read */}
                {(announcements || []).some((a: any) => !readAnnouncementIds.includes(a.id)) && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="shrink-0"
                    onClick={() => markAllAnnouncementsRead()}
                  >
                    <CheckCheck className="w-4 h-4 mr-2" />
                    {t("dashboard.markAllRead")}
                  </Button>
                )}
              </div>

              {(() => {
                const list = (announcements || []) as any[];
                if (list.length === 0) {
                  // Empty state, three ways: syncing / sync failed (retryable) / genuinely no announcements
                  if (syncStatus.isRunning || isLoadingCourses) {
                    return (
                      <div className="space-y-3" aria-hidden="true">
                        {Array.from({ length: 3 }).map((_, i) => (
                          <div key={i} className="flex items-start gap-4 p-4 rounded-2xl border bg-card">
                            <Skeleton className="h-10 w-10 rounded-xl" />
                            <div className="flex-1 space-y-2">
                              <Skeleton className="h-4 w-1/3" />
                              <Skeleton className="h-3 w-2/3" />
                              <Skeleton className="h-3 w-1/4" />
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  }
                  if (!syncStatus.lastSync) {
                    return (
                      <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/20 text-sm text-destructive flex items-center gap-3 flex-wrap">
                        <span>{t("dashboard.notifSyncFailed")}</span>
                        <Button variant="outline" size="sm" onClick={() => syncAllData()}>
                          {t("dashboard.sync")}
                        </Button>
                      </div>
                    );
                  }
                  return (
                    <div className="flex flex-col items-center justify-center py-14 text-center">
                      <EmptyBox className="w-32 h-32 mb-4" />
                      <p className="text-sm font-medium text-muted-foreground">{t("dashboard.noNotifications")}</p>
                    </div>
                  );
                }
                const unreadCount = list.filter((a: any) => !readAnnouncementIds.includes(a.id)).length;
                const ALL_TYPES = ["all", "assignment", "quiz", "exam", "resource", "grade", "general"] as const;
                const typeOf = (a: any) => classifyAnnouncement(a.title || "", a.content || "");
                const availableTypes = ALL_TYPES.filter(
                  (ty) => ty === "all" || list.some((a) => typeOf(a) === ty)
                );
                // Course options for the course filter chips (only courses that have announcements)
                const courseNotifCounts = new Map<number, number>();
                for (const a of list) {
                  const cid = a.courseId ?? 0;
                  courseNotifCounts.set(cid, (courseNotifCounts.get(cid) ?? 0) + 1);
                }
                const courseNotifOptions = Array.from(courseNotifCounts.entries())
                  .map(([cid, count]) => {
                    const c = courses.find((cc) => cc.id === cid);
                    const label = cid === 0 ? t("dashboard.generalNotices") : c?.shortName || c?.fullName || `Course ${cid}`;
                    return { cid, count, label };
                  })
                  .sort((a, b) => {
                    if (a.cid === 0) return 1;          // general notices last
                    if (b.cid === 0) return -1;
                    return a.label.localeCompare(b.label);
                  });
                const filtered =
                  notifTypeFilter === "all"
                    ? list
                    : list.filter((a) => typeOf(a) === notifTypeFilter);
                const courseFiltered =
                  notifCourseFilter == null
                    ? filtered
                    : filtered.filter((a) => (a.courseId ?? 0) === notifCourseFilter);
                // Group by course: unread first within a group, newest first; groups ordered by their most recent announcement, newest first
                const groups = new Map<number, any[]>();
                for (const a of courseFiltered) {
                  const k = a.courseId ?? 0;
                  if (!groups.has(k)) groups.set(k, []);
                  groups.get(k)!.push(a);
                }
                const sortByDate = (arr: any[]) =>
                  [...arr].sort((x, y) => {
                    const tx = new Date(x.date || x.postedDate || 0).getTime() || 0;
                    const ty = new Date(y.date || y.postedDate || 0).getTime() || 0;
                    return ty - tx;
                  });
                const ordered = [...groups.entries()]
                  .map(([cid, items]) => [cid, sortByDate(items)] as const)
                  .sort((x, y) => {
                    const t1 = new Date(x[1][0]?.date || x[1][0]?.postedDate || 0).getTime() || 0;
                    const t2 = new Date(y[1][0]?.date || y[1][0]?.postedDate || 0).getTime() || 0;
                    return t2 - t1;
                  });
                const notifTypeBadge: Record<string, string> = {
                  assignment: "warning",
                  quiz: "secondary",
                  exam: "destructive",
                  resource: "info",
                  grade: "success",
                  general: "outline",
                };
                return (
                  <>
                    <div className="flex items-center gap-2 mb-4 flex-wrap">
                      <span className="text-sm text-muted-foreground mr-1">
                        {t("dashboard.notifUnreadCount", { count: unreadCount, total: list.length })}
                      </span>
                      {availableTypes.map((ty) => (
                        <button
                          key={ty}
                          onClick={() => setNotifTypeFilter(ty)}
                          className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                            notifTypeFilter === ty
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-card text-muted-foreground border-border hover:border-primary/50"
                          }`}
                        >
                          {t(`dashboard.notifType.${ty}`)}
                        </button>
                      ))}
                    </div>
                    {/* Course filter chips — only shown when there are announcements in >1 course */}
                    {courseNotifOptions.length > 1 && (
                      <div className="flex items-center gap-2 mb-5 flex-wrap" role="tablist" aria-label={t("dashboard.notificationsAria")}>
                        <button
                          key="all-courses"
                          onClick={() => setNotifCourseFilter(null)}
                          className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all shrink-0 ${
                            notifCourseFilter == null
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-card text-muted-foreground border-border hover:border-primary/50"
                          }`}
                        >
                          {t("dashboard.allCourses")}
                        </button>
                        {courseNotifOptions.map((opt) => (
                          <button
                            key={opt.cid}
                            onClick={() => setNotifCourseFilter(opt.cid)}
                            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all shrink-0 ${
                              notifCourseFilter === opt.cid
                                ? "bg-primary text-primary-foreground border-primary"
                                : "bg-card text-muted-foreground border-border hover:border-primary/50"
                            }`}
                          >
                            {opt.label}
                            <span className={`ml-1 text-[10px] ${notifCourseFilter === opt.cid ? "text-primary-foreground/70" : "text-muted-foreground/60"}`}>
                              {opt.count}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    {ordered.length === 0 ? (
                      <p className="text-muted-foreground">{t("dashboard.noNotifications")}</p>
                    ) : (
                      (() => {
                        const termEndedOf = (cid: number) => {
                          const course = (courses || []).find((cc) => cc.id === cid);
                          return isTermEnded(course?.fullName, academicCalendar);
                        };
                        const activeGroups = ordered.filter(([cid]) => !termEndedOf(cid));
                        const historyGroups = ordered.filter(([cid]) => termEndedOf(cid));
                        const historyCount = historyGroups.reduce((n, [, items]) => n + items.length, 0);
                        const renderGroup = ([cid, items]: readonly [number, any[]]) => {
                        const course = (courses || []).find((cc) => cc.id === cid);
                        const cname = course?.shortName || (cid ? `Course ${cid}` : t("dashboard.generalNotices"));
                        const unread = items.filter((a: any) => !readAnnouncementIds.includes(a.id)).length;
                        return (
                          <div key={cid} className="mb-6">
                            <div className="flex items-center gap-2 mb-2">
                              <h3 className="text-sm font-semibold text-foreground">{cname}</h3>
                              {unread > 0 && <Badge variant="warning">{unread}</Badge>}
                            </div>
                            <div className="space-y-3 announcements-list" role="list" aria-label={t("dashboard.notificationsAria")}>
                              {items.map((a: any, index: number) => {
                                const isUnread = !readAnnouncementIds.includes(a.id);
                                const type = typeOf(a);
                                return (
                                  <div
                                    key={a.id || `${cid}-${index}`}
                                    className="stagger-item"
                                    style={{ animationDelay: `${index * 40}ms` }}
                                    role="listitem"
                                  >
                                    <Card
                                      className={`card-hover cursor-pointer border-l-4 ${
                                        isUnread ? "border-l-primary" : "border-l-transparent opacity-70"
                                      }`}
                                      onClick={() => {
                                        markAnnouncementRead(a.id);
                                        const url =
                                          a.url ||
                                          (a.id
                                            ? `https://learning.monash.edu/mod/forum/discuss.php?d=${a.id}`
                                            : "");
                                        if (url) openAnnouncement(url);
                                      }}
                                    >
                                      <CardContent className="flex items-start gap-4 p-4">
                                        {getNotificationIcon(type)}
                                        <div className="flex-1 min-w-0">
                                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                                            <Badge variant={notifTypeBadge[type] as any}>
                                              {t(`dashboard.notifType.${type}`)}
                                            </Badge>
                                            <h4 className={`text-foreground ${isUnread ? "font-semibold" : "font-normal"}`}>
                                              {a.title}
                                            </h4>
                                            {isUnread && (
                                              <span
                                                className="w-2 h-2 rounded-full bg-accent flex-shrink-0"
                                                aria-label={t("dashboard.unreadLabel")}
                                              />
                                            )}
                                          </div>
                                          <p className="text-sm text-muted-foreground mb-2">{a.content}</p>
                                          <div className="flex items-center gap-2">
                                            <span className="text-xs text-muted-foreground">
                                              {a.author ? `${a.author} · ` : ""}
                                              {a.date || a.postedDate || ""}
                                            </span>
                                          </div>
                                        </div>
                                      </CardContent>
                                    </Card>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                        };
                        return (
                          <>
                            {activeGroups.map(renderGroup)}
                            {historyGroups.length > 0 && (
                              <div className="mb-4">
                                <button
                                  onClick={() => setNotifHistoryOpen(!notifHistoryOpen)}
                                  className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-all w-full text-left"
                                >
                                  <span className={`inline-block transition-transform ${notifHistoryOpen ? "" : "-rotate-90"}`}>▾</span>
                                  {t("dashboard.notifHistory", { count: historyCount })}
                                </button>
                                {notifHistoryOpen && historyGroups.map(renderGroup)}
                              </div>
                            )}
                          </>
                        );
                      })()
                    )}
                  </>
                );
              })()}
            </>
          )}
          </div>
            </div>
          </main>
        </SidebarInset>
      </SidebarProvider>
    </div>
  );
}
