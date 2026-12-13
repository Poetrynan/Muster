import { motion } from "framer-motion";
import {
  Button as GlisseButton,
  ScrollArea,
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarProvider,
  Toolbar,
  ToolbarTitle,
} from "glisse";
import {
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  AlertCircle,
  ArrowDownWideNarrow,
  ArrowLeft,
  ArrowUpNarrowWide,
  ClipboardList,
  ExternalLink,
  HelpCircle,
  Loader2,
} from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { invoke } from "@tauri-apps/api/core";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Card, CardContent } from "../components/ui/card";
import { Dialog } from "../components/ui/dialog";
import { Progress } from "../components/ui/progress";
import { Tabs } from "../components/ui/tabs";
import { useAppStore } from "../stores/useAppStore";
import { inferActiveSemesterKey, isCourseActiveForSemester } from "../lib/courseHelpers";
import { useAcademicCalendar } from "../lib/academicCalendar";
import { isNonCountingAssessment } from "../lib/gradeBreakdown";
import { getEffectiveAssignmentStatus, parseDueTimestamp, getCalendarDayDiff, getDaysUntilDue } from "../lib/utils";

// Determine whether a course term has ended (Monash: S1 ≈ late Feb - Jun, S2 ≈ late Jul - Nov).
import { useTranslation } from "../i18n/useTranslation";
import type { TranslationKey } from "../i18n/translations";
import { fetchAssignmentSubmission, fetchCourseGradebook } from "../services/api";
import type { SubmissionStatus, GradeEntry } from "../services/api";

interface AssignmentsPageProps {
  onBack: () => void;
}

export function AssignmentsPage({ onBack }: AssignmentsPageProps) {
  const [activeTab, setActiveTab] = useState("all");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [helpOpen, setHelpOpen] = useState(false);
  // Task #39 — submission status / feedback dialog for a single assignment
  const [submission, setSubmission] = useState<SubmissionStatus | null>(null);
  // Gradebook (grade report): matched against to fill in missing feedback/grades
  const [gradebook, setGradebook] = useState<GradeEntry[]>([]);
  const [submissionLoading, setSubmissionLoading] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [submissionForId, setSubmissionForId] = useState<number | null>(null);
  const { assignments, courses, settings } = useAppStore();
  const hiddenCourseIds = settings?.hiddenCourseIds || [];
  const { t } = useTranslation();

  // Task #46/#47 — top-level Unit selector: picking a course renders only that course's assignments, fixing the clutter of mixing all courses.
  // The chip badge shows the "to-do count" (effective pending/upcoming/overdue), which drives action better than a total count.
  const [selectedAssignmentCourseId, setSelectedAssignmentCourseId] = useState<number | null>(null);
  const [collapsedBuckets, setCollapsedBuckets] = useState<Set<string>>(new Set());

  // Open the assignment page in an in-app WebView window.
  // Shares the SSO session cookie, so the user does not need to sign in again.
  const handleOpenInBrowser = async (url?: string) => {
    if (!url) return;
    try {
      await invoke("open_in_app_webview", { url, title: "Moodle Assignments" });
    } catch (err) {
      // If the host is blocked (not monash.edu) or anything else fails, fall back to the external browser
      console.warn("In-app open failed, falling back to external:", err);
      try { await openUrl(url); } catch { /* silent */ }
    }
  };

  // Task #39 — open the submission status / feedback dialog for a single assignment
  const handleOpenSubmission = async (courseId: number, assignmentId: number, assessmentType?: "assignment" | "quiz") => {
    setSubmissionForId(assignmentId);
    setSubmissionLoading(true);
    setSubmissionError(null);
    setSubmission(null);
    try {
      const res = await fetchAssignmentSubmission(courseId, assignmentId, assessmentType);
      setSubmission(res);
      // Fetch the gradebook in parallel to fill in feedback/grades (does not block the dialog)
      fetchCourseGradebook(courseId).then(setGradebook).catch(() => {});
    } catch (err) {
      setSubmissionError(t("assignments.submission.error", { error: String(err) }));
    } finally {
      setSubmissionLoading(false);
    }
  };

  const closeSubmission = () => {
    setSubmissionForId(null);
    setSubmission(null);
    setSubmissionError(null);
  };

  // Tab ids independent of the current language (avoids hardcoded English/Chinese keys)
  const tabKeyMap: Record<string, "all" | "pending" | "submitted" | "graded"> = {
    all: "all",
    pending: "pending",
    submitted: "submitted",
    graded: "graded",
  };
  const tabs = [
    { id: "all", label: t("assignments.tab.all") },
    { id: "pending", label: t("assignments.tab.pending") },
    { id: "submitted", label: t("assignments.tab.submitted") },
    { id: "graded", label: t("assignments.tab.graded") },
  ];

  const courseMap = new Map(courses.map((c) => [c.id, c.shortName || c.fullName]));
  const courseFullMap = new Map(courses.map((c) => [c.id, c.fullName || c.shortName || ""]));
  // Semester-aware activity: assignments from past semesters must never land in
  // "overdue" — their courses are finished even when the persisted name is the
  // truncated Moodle dropdown text (no semester token left to parse).
  const academicCalendar = useAcademicCalendar();
  const currentSemesterKey = useMemo(() => inferActiveSemesterKey(courses, academicCalendar), [courses, academicCalendar]);
  const latestDueByCourse = useMemo(() => {
    const m = new Map<number, number>();
    for (const a of assignments) {
      const iso = a.dueDateIso || a.dueDate;
      if (!iso) continue;
      const ts = parseDueTimestamp(iso);
      if (Number.isNaN(ts) || ts <= 0) continue;
      const prev = m.get(a.courseId);
      if (prev === undefined || ts > prev) m.set(a.courseId, ts);
    }
    return m;
  }, [assignments]);
  const isCourseActive = useCallback(
    (courseId: number) =>
      isCourseActiveForSemester(courseFullMap.get(courseId), currentSemesterKey, latestDueByCourse.get(courseId)),
    [courseFullMap, currentSemesterKey, latestDueByCourse]
  );
  const annotated = assignments.map((a) => ({
    ...a,
    course: courseMap.get(a.courseId) || t("course.courseNumber", { id: a.courseId }),
  }));

  const currentTab = tabKeyMap[activeTab] ?? "all";
  const filteredAssignments = annotated.filter((assignment) => {
    if (currentTab === "all") return true;
    if (currentTab === "pending")
      return (
        (assignment.status === "pending" || assignment.status === "upcoming") &&
        isCourseActive(assignment.courseId)
      );
    if (currentTab === "submitted") return assignment.status === "submitted";
    if (currentTab === "graded") return assignment.status === "graded";
    return true;
  });

  // Sort by due date. Ascending by default (soonest first); the header button toggles descending.
  // Entries without a dueDate always sort last, so NaN cannot scramble the order.
  const sortedAssignments = [...filteredAssignments].sort((a, b) => {
    const ad = a.dueDateIso || a.dueDate;
    const bd = b.dueDateIso || b.dueDate;
    const at = ad ? new Date(ad).getTime() : NaN;
    const bt = bd ? new Date(bd).getTime() : NaN;
    const aInvalid = Number.isNaN(at);
    const bInvalid = Number.isNaN(bt);
    if (aInvalid && bInvalid) return 0;
    if (aInvalid) return 1;
    if (bInvalid) return -1;
    return sortDir === "asc" ? at - bt : bt - at;
  });

  // ── Unit selector: aggregate the to-do count per course (effective pending/upcoming/overdue), excluding the portal course courseId=1
  const unitOptions = (() => {
    const map = new Map<number, { label: string; pending: number; isHidden: boolean }>();
    for (const a of annotated) {
      const isHidden = hiddenCourseIds.includes(a.courseId);
      const entry = map.get(a.courseId) ?? { label: a.course, pending: 0, isHidden };
      const eff = getEffectiveAssignmentStatus(a.status, a.dueDateIso || a.dueDate);
      if (
        !isHidden &&
        (eff === "pending" || eff === "upcoming" || eff === "overdue") &&
        isCourseActive(a.courseId)
      )
        entry.pending += 1;
      map.set(a.courseId, entry);
    }
    return [...map.entries()]
      .filter(([id]) => id !== 1)
      .map(([id, v]) => ({ id, label: v.label, count: v.pending, isHidden: v.isHidden }))
      .sort((a, b) => {
        if (a.isHidden !== b.isHidden) return a.isHidden ? 1 : -1;
        return b.count - a.count || a.label.localeCompare(b.label);
      });
  })();

  const allPendingCount = annotated.filter((a) => {
    if (hiddenCourseIds.includes(a.courseId)) return false;
    const eff = getEffectiveAssignmentStatus(a.status, a.dueDateIso || a.dueDate);
    return (
      (eff === "pending" || eff === "upcoming" || eff === "overdue") &&
      isCourseActive(a.courseId)
    );
  }).length;

  // Assignments within the currently selected Unit scope (reuses the due-date ordering of sortedAssignments)
  const unitScoped =
    selectedAssignmentCourseId == null
      ? sortedAssignments
      : sortedAssignments.filter((a) => a.courseId === selectedAssignmentCourseId);

  // ── Bucket by due date: assignments have no week field, so due_date_iso is the natural grouping axis.
  // submitted and graded get separate buckets so the two states are never visually mixed.
  const bucketOf = (a: (typeof annotated)[number]): string => {
    const eff = getEffectiveAssignmentStatus(a.status, a.dueDateIso || a.dueDate);
    // Anything from an ended term or ignored course → archived bucket, whatever its state.
    if (hiddenCourseIds.includes(a.courseId) || !isCourseActive(a.courseId)) return "archived";
    if (eff === "submitted") return "submitted";
    if (eff === "graded") return "graded";
    const iso = a.dueDateIso || a.dueDate;
    if (!iso) return "noDate";
    const dueMs = parseDueTimestamp(iso);
    // An unparseable due string must NOT fall through to "later" — NaN fails every
    // comparison below, which silently dumped such items into the wrong bucket.
    if (Number.isNaN(dueMs) || dueMs <= 0) return "noDate";
    const diff = getCalendarDayDiff(dueMs);
    if (diff === null) return "noDate";
    if (dueMs < Date.now() || diff < 0) return "overdue";
    if (diff === 0) return "today";
    if (diff <= 7) return "thisWeek";
    if (diff <= 14) return "nextWeek";
    return "later";
  };

  const BUCKET_ORDER = ["overdue", "today", "thisWeek", "nextWeek", "later", "noDate", "submitted", "graded", "archived"];
  const bucketLabelKey: Record<string, TranslationKey> = {
    overdue: "assignments.bucketOverdue",
    today: "assignments.bucketToday",
    thisWeek: "assignments.bucketThisWeek",
    nextWeek: "assignments.bucketNextWeek",
    later: "assignments.bucketLater",
    noDate: "assignments.bucketNoDate",
    submitted: "assignments.bucketSubmitted",
    graded: "assignments.bucketGraded",
    archived: "assignments.bucketArchived",
  };

  const groupedByBucket = (() => {
    const m = new Map<string, (typeof annotated)[number][]>();
    for (const a of unitScoped) {
      const b = bucketOf(a);
      const arr = m.get(b) ?? [];
      arr.push(a);
      m.set(b, arr);
    }
    return m;
  })();

  const toggleBucket = (key: string) =>
    setCollapsedBuckets((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  // A single assignment card (reused by every bucket); index drives the entrance animation stagger (capped so the tail is not too slow)
  const renderAssignmentCard = (assignment: (typeof annotated)[number], index: number) => {
    const daysUntil = getDaysUntilDue(assignment.dueDateIso || assignment.dueDate);
    // Grade display: prefer the assignment's own grade (which carries "X / Y" from detail pages).
    // Fall back to the gradebook row matched by normalized name so graded quizzes show the full
    // max score in the list instead of a bare number.
    const norm = (s?: string) =>
      (s || "").toLowerCase().replace(/\(\d+(?:\.\d+)?%\)/g, "").replace(/\s+/g, " ").trim();
    const gbForCard = gradebook.length > 0
      ? gradebook.find((g) => norm(g.item) === norm(assignment.name))
      : undefined;
    const gradeForCard = (() => {
      const ag = assignment.grade;
      if (!ag) return;
      // Already has "X / Y" format from the detail-page or new gradebook path: use directly.
      if (ag.includes("/")) return ag;
      // Bare number: try to append the gradebook range so the list shows the max score too.
      if (gbForCard?.range) return `${ag} / ${gbForCard.range}`;
      return ag;
    })();
    return (
      <motion.div
        key={assignment.id}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: Math.min(index, 12) * 0.04 }}
      >
        <Card className="card-hover">
          <CardContent className="p-4">
            <div className="flex items-start gap-4">
              {getStatusIcon(getEffectiveAssignmentStatus(assignment.status, assignment.dueDateIso || assignment.dueDate))}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <h3 className="font-semibold">{assignment.name}</h3>
                  {assignment.assessmentType === "quiz" && (
                    <Badge variant="secondary">{t("assignments.type.quiz")}</Badge>
                  )}
                  {assignment.assessmentType === "assignment" && (
                    <Badge variant="outline">{t("assignments.type.assignment")}</Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground mb-2">
                  {assignment.course}
                </p>
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-sm text-muted-foreground">
                    {assignment.dueDate
                      ? t("assignments.dueDate", { date: assignment.dueDate })
                      : t("assignments.dueDate", { date: t("course.dueUnset") })}
                  </span>
                  {daysUntil !== null && daysUntil >= 0 && (assignment.status === "pending" || assignment.status === "upcoming") &&
                    (daysUntil === 0 ? (
                      <Badge variant="danger" className="font-bold">
                        {t("dashboard.dueToday")}
                      </Badge>
                    ) : daysUntil === 1 ? (
                      <Badge variant="danger" className="font-bold">
                        {t("dashboard.dueTomorrow")}
                      </Badge>
                    ) : daysUntil <= 7 ? (
                      <Badge variant="danger" className="font-bold">
                        {t("assignments.dueIn", { days: daysUntil })}
                      </Badge>
                    ) : (
                      <span className="text-sm text-muted-foreground">
                        {t("assignments.dueIn", { days: daysUntil })}
                      </span>
                    ))}
                  {isNonCountingAssessment(assignment) ? (
                    <Badge variant="secondary">{t("assignments.nonCounting")}</Badge>
                  ) : assignment.weight != null && (
                    <Badge variant="warning">
                      {t("assignments.weight", { weight: assignment.weight })}
                    </Badge>
                  )}
                  {assignment.category && (
                    <Badge variant="info">
                      {t("assignments.category", { category: assignment.category })}
                    </Badge>
                  )}
                  {assignment.grade && gradeForCard && (
                    <span className="text-sm text-green-600">{t("assignments.grade", { grade: gradeForCard })}</span>
                  )}
                </div>
              </div>
              <div className="flex flex-col items-end gap-2">
                {(() => {
                  const effBadge = getEffectiveAssignmentStatus(assignment.status, assignment.dueDate);
                  if (
                    effBadge !== "submitted" &&
                    effBadge !== "graded" &&
                    !isCourseActive(assignment.courseId)
                  ) {
                    return <Badge variant="secondary">{t("assignments.termEnded")}</Badge>;
                  }
                  return getStatusBadge(effBadge);
                })()}
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    title={t("assignments.submission.view")}
                    aria-label={t("assignments.submission.view")}
                    onClick={() => handleOpenSubmission(assignment.courseId, assignment.id, assignment.assessmentType)}
                  >
                    <ClipboardList className="w-4 h-4" />
                  </Button>
                  {assignment.url && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      title={t("assignments.openInBrowser")}
                      aria-label={t("assignments.openInBrowser")}
                      onClick={() => handleOpenInBrowser(assignment.url)}
                    >
                      <ExternalLink className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    );
  };

  // Progress only counts assignments that "have a submission status" (hasSubmissionStatus !== false);
  // those without one ("-" / no submission entry) go to untracked and are excluded from the percentage.
  const tracked = annotated.filter((a) => a.hasSubmissionStatus !== false);
  const untracked = annotated.filter((a) => a.hasSubmissionStatus === false);
  const totalCount = tracked.length;
  const pendingCount = tracked.filter((a) => {
    const eff = getEffectiveAssignmentStatus(a.status, a.dueDateIso || a.dueDate);
    return (eff === "pending" || eff === "upcoming" || eff === "overdue") &&
      isCourseActive(a.courseId);
  }).length;
  const doneCount = tracked.filter((a) => a.status === "submitted" || a.status === "graded").length;
  const completionPct = totalCount === 0 ? 0 : Math.round((doneCount / totalCount) * 100);

  const now = Date.now();
  const upcoming = annotated
    .filter((a) => (a.dueDateIso || a.dueDate) && (a.status === "pending" || a.status === "upcoming"))
    .map((a) => ({ ...a, _due: parseDueTimestamp((a.dueDateIso || a.dueDate)!) }))
    .filter((a) => a._due >= now)
    .sort((a, b) => a._due - b._due)[0];
  const upcomingDays = upcoming ? getCalendarDayDiff(upcoming._due) : null;

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "pending":
        return <Clock className="w-5 h-5 text-yellow-500" />;
      case "submitted":
        return <CheckCircle2 className="w-5 h-5 text-blue-500" />;
      case "graded":
        return <CheckCircle2 className="w-5 h-5 text-green-500" />;
      case "overdue":
        return <AlertCircle className="w-5 h-5 text-red-500" />;
      case "upcoming":
        return <CalendarDays className="w-5 h-5 text-purple-500" />;
      default:
        return <Clock className="w-5 h-5 text-gray-500" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge variant="warning">{t("assignments.status.pending")}</Badge>;
      case "submitted":
        return <Badge variant="info">{t("assignments.status.submitted")}</Badge>;
      case "graded":
        return <Badge variant="success">{t("assignments.status.graded")}</Badge>;
      case "overdue":
        return <Badge variant="danger">{t("assignments.status.overdue")}</Badge>;
      case "upcoming":
        return <Badge variant="secondary">{t("assignments.status.upcoming")}</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  return (
    <div className="h-screen overflow-hidden flex" style={{ "--lg-sidebar-width": "276px" } as React.CSSProperties}>
      <SidebarProvider defaultOpen={true}>
        <Sidebar aria-label={t("assignments.title")}>
          <SidebarHeader>
            <div className="px-1 py-1 space-y-3">
              <GlisseButton icon={<ArrowLeft />} onClick={onBack}>
                {t("common.back")}
              </GlisseButton>
              <div className="px-1 pb-5">
                <h2 className="text-lg font-bold leading-tight">{t("assignments.title")}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{t("assignments.subtitle")}</p>
              </div>
            </div>
          </SidebarHeader>

          {/* No bar={...}: with a bar Glisse pins the header absolutely over the
              list, so the first row slides under a 112px frosted strip and the
              title looks boxed-in. In normal flow the header sits above the list. */}
          <ScrollArea foot={120}>
            <SidebarContent>
              <div className="px-3 space-y-3">
                <Card>
                  <CardContent className="p-4 pt-4">
                    <div className="flex items-end justify-between mb-2.5">
                      <div>
                        <span className="block text-xs text-muted-foreground">{t("assignments.completion")}</span>
                        <span className="text-2xl font-bold leading-tight tabular-nums">
                          {doneCount}
                          <span className="text-sm font-medium text-muted-foreground"> / {totalCount}</span>
                        </span>
                      </div>
                      <span className="text-xl font-bold text-primary tabular-nums">{completionPct}%</span>
                    </div>
                    <Progress value={completionPct} size="md" />
                    {untracked.length > 0 && (
                      <p className="text-[11px] text-muted-foreground/80 mt-2 leading-relaxed">
                        {t("assignments.untracked", { count: untracked.length })}
                      </p>
                    )}
                  </CardContent>
                </Card>

                <div className="grid grid-cols-2 gap-2.5">
                  <Card>
                    <CardContent className="p-3.5 pt-3.5 text-center">
                      <div className="text-2xl font-bold text-amber-500 tabular-nums">{pendingCount}</div>
                      <div className="text-xs text-muted-foreground">{t("assignments.pending")}</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-3.5 pt-3.5 text-center">
                      <div className="text-2xl font-bold text-emerald-500 tabular-nums">{doneCount}</div>
                      <div className="text-xs text-muted-foreground">{t("assignments.completed")}</div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </SidebarContent>
          </ScrollArea>

          <SidebarFooter>
            <div className="rounded-2xl glass-surface p-3.5 border border-amber-500/30 bg-amber-500/10">
              <div className="flex items-center gap-2 mb-1.5">
                <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" strokeWidth={2.4} />
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  {t("assignments.dueSoon")}
                </span>
              </div>
              {upcoming ? (
                <div className="space-y-1.5">
                  <p className="text-sm font-semibold text-foreground line-clamp-2">
                    {upcoming.name}
                  </p>
                  <Badge variant="danger" className="font-bold text-xs shadow-sm">
                    {upcomingDays === 0
                      ? t("dashboard.dueToday")
                      : upcomingDays === 1
                      ? t("dashboard.dueTomorrow")
                      : t("assignments.dueIn", { days: upcomingDays ?? 0 })}
                  </Badge>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  {totalCount === 0 ? t("assignments.noData") : t("assignments.dueSoon")}
                </p>
              )}
            </div>
          </SidebarFooter>
        </Sidebar>

        {/* Main content area */}
        <SidebarInset className="relative flex flex-col h-screen overflow-hidden bg-transparent">
          <main className="relative flex-1 flex flex-col overflow-hidden">
            {/* Content fades out as it scrolls up behind the floating toolbar,
                so rows never collide visually with the title. */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 z-[15] h-[68px]"
              style={{ background: "linear-gradient(to bottom, color-mix(in srgb, var(--color-background) 92%, transparent) 40%, transparent)" }}
            />
            <div
              className="pointer-events-none"
              style={{ position: "absolute", inset: "12px 16px auto", zIndex: 20 }}
            >
              <Toolbar
                aria-label={t("assignments.listTitle")}
                className="pointer-events-auto w-full"
                items={[
                  <ToolbarTitle
                    key="title"
                    title={t("assignments.listTitle")}
                    subtitle={t("assignments.count", { count: unitScoped.length })}
                  />,
                  "spacer",
                  [
                    {
                      label: t("assignments.help.title"),
                      icon: <HelpCircle />,
                      onSelect: () => setHelpOpen(true),
                    },
                    {
                      label: sortDir === "asc" ? t("assignments.sortAsc") : t("assignments.sortDesc"),
                      icon: sortDir === "asc" ? <ArrowUpNarrowWide /> : <ArrowDownWideNarrow />,
                      onSelect: () => setSortDir((d) => (d === "asc" ? "desc" : "asc")),
                    },
                  ],
                ]}
              />
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto">
              <div className="px-6 pt-20 pb-10 max-w-5xl mx-auto w-full fade-in">
            {/* Top-level Unit selector: picking a course renders only that course's assignments, fixing the clutter of mixing all courses.
                The badge shows the to-do count (pending/upcoming/overdue) so the most backed-up course is obvious at a glance. */}
            <div
              className="flex items-center gap-2 mb-4 overflow-x-auto pb-1"
              role="tablist"
              aria-label={t("assignments.unitFilterLabel")}
            >
              <Button
                variant={selectedAssignmentCourseId == null ? "default" : "outline"}
                size="sm"
                onClick={() => setSelectedAssignmentCourseId(null)}
                aria-pressed={selectedAssignmentCourseId == null}
                className="shrink-0 rounded-full"
              >
                {t("assignments.allUnits")}
                <span className="ml-1 text-xs opacity-70">{allPendingCount}</span>
              </Button>
              {unitOptions.map((opt) => (
                <Button
                  key={opt.id}
                  variant={selectedAssignmentCourseId === opt.id ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSelectedAssignmentCourseId(opt.id)}
                  aria-pressed={selectedAssignmentCourseId === opt.id}
                  className="shrink-0 rounded-full"
                >
                  {opt.label}
                  <span className="ml-1 text-xs opacity-70">{opt.count}</span>
                </Button>
              ))}
            </div>

            <Tabs tabs={tabs.map((tab) => tab.label)} activeTab={tabs.find((tab) => tab.id === activeTab)?.label || ""} onChange={(label) => {
              const found = tabs.find((tab) => tab.label === label);
              if (found) setActiveTab(found.id);
            }} className="mb-6" />

            {/* Collapsible rendering bucketed by due date: assignments have no week field, so due_date_iso is the natural grouping axis.
                Submitted/graded get their own bucket (done) and are not mixed into the urgency buckets. */}
            <div className="space-y-6 assignments-list">
              {unitScoped.length === 0 ? (
                <div className="text-center py-12">
                  <Calendar className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">
                    {totalCount === 0 ? t("assignments.noData") : t("assignments.noFilterMatch")}
                  </p>
                </div>
              ) : (
                BUCKET_ORDER.map((bucketKey) => {
                  const items = groupedByBucket.get(bucketKey);
                  if (!items || items.length === 0) return null;
                  const collapsed = collapsedBuckets.has(bucketKey);
                  return (
                    <section key={bucketKey} aria-label={t(bucketLabelKey[bucketKey])}>
                      <button
                        type="button"
                        onClick={() => toggleBucket(bucketKey)}
                        className="flex items-center gap-2 mb-3 w-full text-left"
                        aria-expanded={!collapsed}
                      >
                        <ChevronRight
                          className={`w-4 h-4 text-muted-foreground transition-transform ${collapsed ? "" : "rotate-90"}`}
                        />
                        <h3 className="font-semibold text-foreground">{t(bucketLabelKey[bucketKey])}</h3>
                        <Badge variant="secondary" className="text-xs shrink-0">{items.length}</Badge>
                      </button>
                      {!collapsed && (
                        <div className="space-y-3 px-1 py-1 -mx-1">
                          {items.map((assignment, index) => renderAssignmentCard(assignment, index))}
                        </div>
                      )}
                    </section>
                  );
                })
              )}
            </div>
          </div>
            </div>
          </main>
        </SidebarInset>
      </SidebarProvider>

      {/* Help dialog */}
      <Dialog open={helpOpen} onClose={() => setHelpOpen(false)} ariaLabel={t("assignments.help.title")}>
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-bold">{t("assignments.help.title")}</h2>
          </div>
          <div className="space-y-4 text-sm leading-relaxed">
            <div>
              <p className="font-semibold mb-1 flex items-center gap-2">
                <ExternalLink className="w-4 h-4 text-primary" />
                {t("assignments.help.buttonHeading")}
              </p>
              <p className="text-muted-foreground">{t("assignments.help.buttonBody")}</p>
            </div>
            <div>
              <p className="font-semibold mb-1">{t("assignments.help.loginHeading")}</p>
              <p className="text-muted-foreground">{t("assignments.help.loginBody")}</p>
            </div>
            <div>
              <p className="font-semibold mb-1">{t("assignments.help.missingHeading")}</p>
              <p className="text-muted-foreground">{t("assignments.help.missingBody")}</p>
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <Button onClick={() => setHelpOpen(false)}>{t("common.close")}</Button>
          </div>
        </div>
      </Dialog>

      {/* Submission status / feedback dialog */}
      <Dialog
        open={submissionForId !== null}
        onClose={closeSubmission}
        ariaLabel={t("assignments.submission.title")}
        className="max-w-2xl"
      >
        <div className="flex max-h-[75vh] flex-col">
          <div className="flex shrink-0 items-center justify-between gap-4 pb-3 border-b border-border/60">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-primary" />
              {t("assignments.submission.title")}
            </h2>
          </div>

          <div className="min-h-0 overflow-y-auto overscroll-contain py-4 [overflow-wrap:anywhere]">
            {submissionLoading && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
                <Loader2 className="w-4 h-4 animate-spin" />
                {t("assignments.submission.loading")}
              </div>
            )}
            {submissionError && <p className="text-sm text-destructive">{submissionError}</p>}
            {submission && (
              <div className="space-y-3 text-sm">
                {(() => {
                  const current = annotated.find((x) => x.id === submissionForId);
                  const norm = (s?: string) =>
                    (s || "").toLowerCase().replace(/\(\d+(?:\.\d+)?%\)/g, "").replace(/\s+/g, " ").trim();
                  const gb = gradebook.find((g) => norm(g.item) === norm(current?.name));
                  const gradeText = submission.grade || gb?.grade || undefined;
                  const rangeText = gb?.range || undefined;
                  const feedbackText = submission.feedback || gb?.feedback || undefined;
                  const hasGrade = !!gradeText && gradeText.trim() !== "" && gradeText.trim() !== "-";
                  return (
                    <>
                      <div className="flex items-center gap-2">
                        {hasGrade ? (
                          <Badge variant="success">
                            <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                            {t("assignments.submission.graded")}
                          </Badge>
                        ) : submission.submitted ? (
                          <Badge variant="info">
                            <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                            {t("assignments.submission.submitted")}
                          </Badge>
                        ) : (
                          <Badge variant="warning">{t("assignments.submission.notSubmitted")}</Badge>
                        )}
                      </div>
                      {submission.dueDate && (
                        <p className="text-muted-foreground">
                          {t("assignments.submission.dueDate", { date: submission.dueDate })}
                        </p>
                      )}
                      {gradeText && (
                        <p className="font-medium text-emerald-600 dark:text-emerald-400">
                          {t("assignments.submission.grade", {
                            grade: rangeText ? `${gradeText} (${rangeText})` : gradeText,
                          })}
                        </p>
                      )}
                      {feedbackText && (
                        <div className="rounded-xl glass-surface p-3">
                          <p className="text-sm text-muted-foreground whitespace-pre-line">
                            {t("assignments.submission.feedback", { feedback: feedbackText })}
                          </p>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            )}
          </div>
          <div className="flex shrink-0 justify-end border-t border-border/60 pt-3">
            <Button onClick={closeSubmission}>{t("assignments.submission.close")}</Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
