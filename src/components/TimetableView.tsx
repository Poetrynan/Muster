import { useEffect, useMemo, useRef, useState } from "react";
import { Button as GlisseButton, Glass, SegmentedControl } from "glisse";
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Link2,
  MapPin,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useAppStore } from "../stores/useAppStore";
import { useTranslation } from "../i18n/useTranslation";
import { phase3Copy } from "../lib/phase3Copy";
import { phase1Copy } from "../lib/phase1Copy";
import { getUnitGradient } from "../lib/unitPalette";
import { buildMusterIcs, exportCalendarIcs, type IcsExportEvent } from "../lib/icsExport";
import type { ClassSession } from "../services/api";
import {
  findCurrentOrNextClass,
  importTimetableIcsFile,
  mergeTimetableSessions,
  refreshTimetable,
  subscribeTimetableIcsUrl,
} from "../services/timetable";
import { showToast } from "./ui/toast";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";

interface TimetableViewProps {
  onOpenCourse: (courseId: number) => void;
  onOpenExternalUrl: (url: string, title?: string) => void;
}

const HOUR_HEIGHT = 64; // px per hour on the spatial weekly grid

function startOfIsoWeek(d: Date): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = copy.getDay(); // 0=Sun..6=Sat
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function addDays(d: Date, days: number): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function parseHmMinutes(hm: string): number {
  const [h, m] = hm.split(":").map((n) => parseInt(n, 10));
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 9 * 60;
  return h * 60 + m;
}

interface PositionedSession {
  session: ClassSession;
  startMin: number;
  endMin: number;
  col: number;
  colCount: number;
  hasConflict: boolean;
}

function layoutDaySessions(sessions: ClassSession[]): PositionedSession[] {
  const items = sessions
    .map((session) => {
      const startMin = parseHmMinutes(session.startTime);
      const endMin = Math.max(startMin + 30, parseHmMinutes(session.endTime));
      return { session, startMin, endMin };
    })
    .sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);

  const result: PositionedSession[] = [];
  let cluster: typeof items = [];
  let clusterEnd = -1;

  const flushCluster = () => {
    if (cluster.length === 0) return;
    const colEnds: number[] = [];
    const assigned: { item: (typeof items)[number]; col: number }[] = [];
    for (const item of cluster) {
      let col = colEnds.findIndex((end) => end <= item.startMin);
      if (col === -1) {
        col = colEnds.length;
        colEnds.push(item.endMin);
      } else {
        colEnds[col] = item.endMin;
      }
      assigned.push({ item, col });
    }
    const colCount = colEnds.length;
    for (const { item, col } of assigned) {
      result.push({
        session: item.session,
        startMin: item.startMin,
        endMin: item.endMin,
        col,
        colCount,
        hasConflict: colCount > 1,
      });
    }
    cluster = [];
    clusterEnd = -1;
  };

  for (const item of items) {
    if (cluster.length === 0 || item.startMin < clusterEnd) {
      cluster.push(item);
      clusterEnd = Math.max(clusterEnd, item.endMin);
    } else {
      flushCluster();
      cluster.push(item);
      clusterEnd = item.endMin;
    }
  }
  flushCluster();
  return result;
}

export function TimetableView({ onOpenCourse, onOpenExternalUrl }: TimetableViewProps) {
  const { lang } = useTranslation();
  const copy = phase3Copy(lang).timetable;
  const p1 = phase1Copy(lang);

  const courses = useAppStore((s) => s.courses);
  const portalClasses = useAppStore((s) => s.timetableClasses);
  const icsClasses = useAppStore((s) => s.timetableIcsClasses);
  const icsUrl = useAppStore((s) => s.timetableIcsUrl);
  const loadStatus = useAppStore((s) => s.timetableLoadStatus);
  const checkedAt = useAppStore((s) => s.timetableCheckedAt);
  const clearTimetableIcs = useAppStore((s) => s.clearTimetableIcs);

  const [viewMode, setViewMode] = useState<"week" | "agenda">("week");
  const [weekStart, setWeekStart] = useState<Date>(() => startOfIsoWeek(new Date()));
  const [selectedSession, setSelectedSession] = useState<ClassSession | null>(null);
  const [icsModalOpen, setIcsModalOpen] = useState(false);
  const [icsUrlInput, setIcsUrlInput] = useState(icsUrl ?? "");
  const [icsBusy, setIcsBusy] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void refreshTimetable(false);
    const id = setInterval(() => setNowTick(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    setIcsUrlInput(icsUrl ?? "");
  }, [icsUrl]);

  const allSessions = useMemo(
    () => mergeTimetableSessions(portalClasses, icsClasses, courses),
    [portalClasses, icsClasses, courses]
  );

  const todayIso = useMemo(() => toIsoDate(new Date(nowTick)), [nowTick]);
  const currentWeekIso = useMemo(() => toIsoDate(startOfIsoWeek(new Date(nowTick))), [nowTick]);

  const weekDates = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart]
  );
  const weekIsoSet = useMemo(() => new Set(weekDates.map(toIsoDate)), [weekDates]);

  const weekSessions = useMemo(
    () => allSessions.filter((s) => weekIsoSet.has(s.date)),
    [allSessions, weekIsoSet]
  );

  const hasWeekendClasses = useMemo(
    () =>
      weekSessions.some((s) => {
        const idx = weekDates.findIndex((d) => toIsoDate(d) === s.date);
        return idx >= 5;
      }),
    [weekSessions, weekDates]
  );

  const visibleDays = useMemo(
    () => (hasWeekendClasses ? weekDates : weekDates.slice(0, 5)),
    [weekDates, hasWeekendClasses]
  );

  const sessionsByDate = useMemo(() => {
    const map = new Map<string, ClassSession[]>();
    for (const s of weekSessions) {
      const list = map.get(s.date) ?? [];
      list.push(s);
      map.set(s.date, list);
    }
    return map;
  }, [weekSessions]);

  const { startHour, endHour } = useMemo(() => {
    let minH = 8;
    let maxH = 19;
    for (const s of weekSessions) {
      const sh = Math.floor(parseHmMinutes(s.startTime) / 60);
      const eh = Math.ceil(parseHmMinutes(s.endTime) / 60);
      if (sh < minH) minH = Math.max(6, sh);
      if (eh > maxH) maxH = Math.min(23, eh);
    }
    return { startHour: minH, endHour: maxH };
  }, [weekSessions]);

  const hours = useMemo(
    () => Array.from({ length: endHour - startHour + 1 }, (_, i) => startHour + i),
    [startHour, endHour]
  );

  const totalHoursLabel = useMemo(() => {
    const mins = weekSessions.reduce(
      (sum, s) => sum + (s.durationMinutes ?? Math.max(30, parseHmMinutes(s.endTime) - parseHmMinutes(s.startTime))),
      0
    );
    return (mins / 60).toFixed(mins % 60 === 0 ? 0 : 1);
  }, [weekSessions]);

  const nextSpotlight = useMemo(
    () => findCurrentOrNextClass(allSessions, nowTick),
    [allSessions, nowTick]
  );

  // If the current week is empty (e.g., break), find the closest week that actually has classes
  const nearestPopulatedWeek = useMemo(() => {
    if (weekSessions.length > 0 || allSessions.length === 0) return null;
    const nowStart = weekStart.getTime();
    let best: ClassSession | null = null;
    let bestDiff = Infinity;
    for (const s of allSessions) {
      const t = Date.parse(s.startAt);
      if (!Number.isFinite(t)) continue;
      const diff = Math.abs(t - nowStart);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = s;
      }
    }
    if (!best) return null;
    const [y, m, d] = best.date.split("-").map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    return { weekStart: startOfIsoWeek(dt), label: best.date };
  }, [weekSessions.length, allSessions, weekStart]);

  const weekRangeLabel = useMemo(() => {
    const first = visibleDays[0];
    const last = visibleDays[visibleDays.length - 1];
    const fmt = (d: Date) =>
      d.toLocaleDateString(lang === "zh" ? "zh-CN" : lang, {
        month: "short",
        day: "numeric",
      });
    return `${first.getFullYear()} · ${fmt(first)} – ${fmt(last)}`;
  }, [visibleDays, lang]);

  const nowDate = new Date(nowTick);
  const nowMinutes = nowDate.getHours() * 60 + nowDate.getMinutes();
  const showNowLine =
    toIsoDate(weekStart) === currentWeekIso &&
    nowMinutes >= startHour * 60 &&
    nowMinutes <= (endHour + 1) * 60;

  const formatCountdown = (status: "live" | "upcoming", mins: number) => {
    if (status === "live") return copy.endsInMinutes(mins);
    if (mins < 60) return copy.inMinutes(mins);
    return copy.inHoursMinutes(Math.floor(mins / 60), mins % 60);
  };

  const handleExportIcs = async () => {
    const target = weekSessions.length > 0 ? weekSessions : allSessions;
    if (target.length === 0) {
      showToast(p1.ics.nothingToExport);
      return;
    }
    const events: IcsExportEvent[] = target
      .map((s) => ({
        key: `class-${s.id}`,
        summary: `${s.courseCode} ${s.activityType}`,
        startMs: Date.parse(s.startAt),
        endMs: Date.parse(s.endAt),
        location: s.location || undefined,
        description: [s.courseName, s.notes].filter(Boolean).join("\n") || undefined,
        category: s.activityType.toUpperCase(),
      }))
      .filter((e) => Number.isFinite(e.startMs));
    try {
      const ok = await exportCalendarIcs(
        "monash-timetable.ics",
        buildMusterIcs(events, { calendarName: "Monash Timetable (Muster)" })
      );
      if (ok) showToast(p1.ics.exported(events.length));
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err));
    }
  };

  const handleSubscribeUrl = async () => {
    if (!icsUrlInput.trim()) return;
    setIcsBusy(true);
    try {
      const count = await subscribeTimetableIcsUrl(icsUrlInput);
      showToast(copy.icsImported(count));
      setIcsModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err));
    } finally {
      setIcsBusy(false);
    }
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIcsBusy(true);
    try {
      const text = await file.text();
      const count = await importTimetableIcsFile(text);
      if (count === 0) {
        showToast(copy.icsInvalid);
      } else {
        showToast(copy.icsImported(count));
        setIcsModalOpen(false);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err));
    } finally {
      setIcsBusy(false);
      e.target.value = "";
    }
  };

  const handleManualSync = async () => {
    const res = await refreshTimetable(true);
    if (!res.ok) {
      showToast(copy.syncErrorHint);
    } else if (res.count > 0) {
      showToast(copy.syncSuccess(res.count));
    } else {
      showToast(copy.syncEmpty);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header row: title & subtitle on the left, view mode toggle on the right */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-2xl font-bold text-foreground tracking-tight">{copy.title}</h2>
            {weekSessions.length > 0 && (
              <Badge variant="secondary" className="text-xs font-medium tabular-nums">
                {copy.classCount(weekSessions.length)} · {copy.hoursCount(totalHoursLabel)}
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-1 leading-relaxed">{copy.subtitle}</p>
          {checkedAt && (
            <p className="text-[11px] text-muted-foreground/80 mt-1">
              {copy.lastChecked(new Date(checkedAt).toLocaleString(lang === "zh" ? "zh-CN" : lang))}
              {icsUrl ? ` · ${copy.sourceIcs}` : ""}
            </p>
          )}
        </div>

        <div className="shrink-0">
          <SegmentedControl
            size="sm"
            value={viewMode}
            onValueChange={(v) => setViewMode(v as "week" | "agenda")}
            items={[
              { value: "week", label: copy.viewWeek },
              { value: "agenda", label: copy.viewAgenda },
            ]}
          />
        </div>
      </div>

      {loadStatus === "error" && (
        <div className="rounded-2xl glass-surface border border-amber-500/25 px-4 py-3 text-xs text-amber-700 dark:text-amber-300 flex items-center justify-between gap-3">
          <span>{copy.syncErrorHint}</span>
          <button
            type="button"
            className="underline font-medium shrink-0"
            onClick={() => setIcsModalOpen(true)}
          >
            {copy.importIcs}
          </button>
        </div>
      )}

      {/* Live / Next Class Spotlight Banner */}
      {nextSpotlight && (
        <div
          className="rounded-2xl glass-surface border border-primary/20 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div
              className="w-12 h-12 rounded-2xl flex flex-col items-center justify-center text-white shrink-0 shadow-sm"
              style={{ background: getUnitGradient(nextSpotlight.session.courseCode).background }}
            >
              <span className="text-[11px] font-bold tracking-tight leading-none">
                {nextSpotlight.session.courseCode.slice(0, 7)}
              </span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                    nextSpotlight.status === "live"
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "bg-primary/15 text-primary"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      nextSpotlight.status === "live" ? "bg-emerald-500 animate-pulse" : "bg-primary"
                    }`}
                  />
                  {nextSpotlight.status === "live" ? copy.inProgressLabel : copy.nextClassLabel}
                </span>
                <span className="text-xs font-semibold text-foreground tabular-nums">
                  {formatCountdown(nextSpotlight.status, nextSpotlight.diffMinutes)}
                </span>
                <Badge variant="outline" className="text-[11px]">
                  {nextSpotlight.session.activityType}
                </Badge>
              </div>
              <p className="font-semibold text-sm text-foreground mt-1 truncate">
                {nextSpotlight.session.courseCode} · {nextSpotlight.session.courseName}
              </p>
              <div className="flex items-center gap-3 mt-0.5 text-xs text-muted-foreground flex-wrap">
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Clock className="w-3.5 h-3.5" />
                  {nextSpotlight.session.date} {nextSpotlight.session.startTime}–{nextSpotlight.session.endTime}
                </span>
                {nextSpotlight.session.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {nextSpotlight.session.location}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {nextSpotlight.session.courseId && (
              <GlisseButton
                size="sm"
                variant="filled"
                onClick={() => onOpenCourse(nextSpotlight.session.courseId!)}
              >
                {copy.jumpToCourse}
              </GlisseButton>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-xs gap-1"
              onClick={() => setSelectedSession(nextSpotlight.session)}
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Unified Week Navigation & Action Bar — all controls aligned on one row */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-8 w-8 rounded-full"
            aria-label={copy.prevWeek}
            onClick={() => setWeekStart((w) => addDays(w, -7))}
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 px-3 rounded-full text-xs"
            onClick={() => setWeekStart(startOfIsoWeek(new Date()))}
          >
            {copy.today}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-8 w-8 rounded-full"
            aria-label={copy.nextWeek}
            onClick={() => setWeekStart((w) => addDays(w, 7))}
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
          <span className="ml-2 text-sm font-semibold text-foreground tabular-nums">
            {weekRangeLabel}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 text-xs"
            disabled={loadStatus === "loading"}
            onClick={() => void handleManualSync()}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadStatus === "loading" ? "animate-spin" : ""}`} />
            {loadStatus === "loading" ? copy.syncing : copy.syncNow}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={() => setIcsModalOpen(true)}
          >
            <Link2 className="w-3.5 h-3.5" />
            {copy.importIcs}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={() => void handleExportIcs()}
          >
            <CalendarPlus className="w-3.5 h-3.5" />
            {copy.exportIcs}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 text-xs gap-1.5 text-muted-foreground"
            onClick={() => onOpenExternalUrl("https://my-timetable.monash.edu/", "Allocate+")}
          >
            <ExternalLink className="w-3.5 h-3.5" />
            {copy.openAllocate}
          </Button>
        </div>
      </div>

      {/* Main Content: Empty / Week Grid / Agenda List */}
      {weekSessions.length === 0 ? (
        <div className="rounded-3xl glass-surface p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
            <CalendarDays className="w-6 h-6" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="text-base font-semibold text-foreground">
              {allSessions.length === 0 ? copy.noClassesEver : copy.noClassesThisWeek}
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">{copy.noClassesHint}</p>
          </div>
          <div className="flex items-center justify-center gap-2.5 flex-wrap pt-1">
            {nearestPopulatedWeek && (
              <GlisseButton
                variant="filled"
                size="sm"
                onClick={() => setWeekStart(nearestPopulatedWeek.weekStart)}
              >
                {copy.jumpNearestWeek(nearestPopulatedWeek.label)}
              </GlisseButton>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5 text-xs"
              onClick={() => setIcsModalOpen(true)}
            >
              <Upload className="w-3.5 h-3.5" />
              {copy.importIcs}
            </Button>
          </div>
        </div>
      ) : viewMode === "week" ? (
        /* Spatial Liquid Glass Weekly Grid */
        <div className="rounded-3xl glass-surface overflow-hidden border border-black/[0.06] dark:border-white/[0.08]">
          {/* Day column headers */}
          <div
            className="grid border-b border-black/[0.06] dark:border-white/[0.08] bg-background/40"
            style={{ gridTemplateColumns: `64px repeat(${visibleDays.length}, minmax(0, 1fr))` }}
          >
            <div className="py-3 px-2 text-[11px] font-medium text-muted-foreground text-center">
              GMT
            </div>
            {visibleDays.map((day, idx) => {
              const iso = toIsoDate(day);
              const isToday = iso === todayIso;
              return (
                <div
                  key={iso}
                  className={`py-2.5 px-2 text-center border-l border-black/[0.05] dark:border-white/[0.06] ${
                    isToday ? "bg-primary/10" : ""
                  }`}
                >
                  <div
                    className={`text-[11px] font-medium ${
                      isToday ? "text-primary" : "text-muted-foreground"
                    }`}
                  >
                    {copy.weekdays[idx]}
                  </div>
                  <div
                    className={`mt-0.5 inline-flex items-center justify-center w-7 h-7 rounded-full text-sm font-bold tabular-nums ${
                      isToday ? "bg-primary text-primary-foreground shadow-sm" : "text-foreground"
                    }`}
                  >
                    {day.getDate()}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Scrollable hourly grid */}
          <div className="overflow-x-auto">
            <div
              className="relative grid min-w-[680px]"
              style={{
                gridTemplateColumns: `64px repeat(${visibleDays.length}, minmax(0, 1fr))`,
                height: `${hours.length * HOUR_HEIGHT}px`,
              }}
            >
              {/* Left time gutter */}
              <div className="relative select-none">
                {hours.map((h, i) => (
                  <div
                    key={h}
                    className="absolute inset-x-0 pr-2.5 text-right text-[11px] text-muted-foreground tabular-nums -translate-y-2"
                    style={{ top: `${i * HOUR_HEIGHT}px` }}
                  >
                    {`${String(h).padStart(2, "0")}:00`}
                  </div>
                ))}
              </div>

              {/* Day columns */}
              {visibleDays.map((day) => {
                const iso = toIsoDate(day);
                const isToday = iso === todayIso;
                const positioned = layoutDaySessions(sessionsByDate.get(iso) ?? []);
                return (
                  <div
                    key={iso}
                    className={`relative border-l border-black/[0.05] dark:border-white/[0.06] ${
                      isToday ? "bg-primary/[0.035]" : ""
                    }`}
                  >
                    {/* Hourly lines */}
                    {hours.map((h, i) => (
                      <div
                        key={h}
                        className="absolute inset-x-0 border-t border-black/[0.045] dark:border-white/[0.05]"
                        style={{ top: `${i * HOUR_HEIGHT}px` }}
                      />
                    ))}

                    {/* Current time indicator line */}
                    {showNowLine && isToday && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
                        style={{ top: `${((nowMinutes - startHour * 60) / 60) * HOUR_HEIGHT}px` }}
                      >
                        <span className="w-2 h-2 rounded-full bg-rose-500 -ml-1 shadow-sm" />
                        <span className="flex-1 h-[1.5px] bg-rose-500" />
                      </div>
                    )}

                    {/* Class blocks */}
                    {positioned.map(({ session, startMin, endMin, col, colCount, hasConflict }) => {
                      const topPx = ((startMin - startHour * 60) / 60) * HOUR_HEIGHT + 2;
                      const heightPx = Math.max(40, ((endMin - startMin) / 60) * HOUR_HEIGHT - 4);
                      const widthPct = 100 / colCount;
                      const leftPct = col * widthPct;
                      const palette = getUnitGradient(session.courseCode);

                      return (
                        <button
                          key={session.id}
                          type="button"
                          onClick={() => setSelectedSession(session)}
                          className="group absolute z-10 rounded-xl text-left overflow-hidden px-2.5 py-2 transition-transform duration-150 hover:scale-[1.015] hover:z-30 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring shadow-sm"
                          style={{
                            top: `${topPx}px`,
                            height: `${heightPx}px`,
                            left: `calc(${leftPct}% + 3px)`,
                            width: `calc(${widthPct}% - 6px)`,
                            background: palette.background,
                          }}
                        >
                          <div className="flex items-center justify-between gap-1 text-white">
                            <span className="font-bold text-xs tracking-tight truncate">
                              {session.courseCode}
                            </span>
                            {hasConflict && (
                              <span
                                className="inline-flex items-center gap-0.5 text-[10px] font-semibold bg-rose-600/90 px-1.5 py-0.5 rounded-full shrink-0"
                                title={copy.conflictBadge}
                              >
                                <AlertTriangle className="w-2.5 h-2.5" />
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-medium text-white/90 truncate leading-snug">
                            {session.activityType}
                            {session.activityGroup ? ` · ${session.activityGroup}` : ""}
                          </div>
                          {heightPx >= 64 && (
                            <div className="text-[10px] text-white/80 tabular-nums mt-0.5 truncate">
                              {session.startTime}–{session.endTime}
                            </div>
                          )}
                          {heightPx >= 82 && session.location && (
                            <div className="text-[10px] text-white/85 mt-0.5 flex items-center gap-1 truncate">
                              <MapPin className="w-2.5 h-2.5 shrink-0" />
                              <span className="truncate">{session.location}</span>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* Agenda List View */
        <div className="space-y-4">
          {visibleDays.map((day, idx) => {
            const iso = toIsoDate(day);
            const dayList = sessionsByDate.get(iso) ?? [];
            if (dayList.length === 0) return null;
            const isToday = iso === todayIso;
            return (
              <div key={iso} className="space-y-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                      isToday ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground"
                    }`}
                  >
                    {copy.weekdays[idx]} · {iso}
                  </span>
                  <span className="text-xs text-muted-foreground">{copy.classCount(dayList.length)}</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {dayList.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedSession(s)}
                      className="text-left rounded-2xl glass-surface p-4 hover:shadow-md transition-all flex items-center gap-3.5"
                    >
                      <div
                        className="w-1.5 self-stretch rounded-full shrink-0"
                        style={{ background: getUnitGradient(s.courseCode).background }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-foreground">{s.courseCode}</span>
                          <Badge variant="secondary" className="text-[11px]">
                            {s.activityType}
                          </Badge>
                          <span className="text-xs text-muted-foreground tabular-nums ml-auto">
                            {s.startTime}–{s.endTime}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground truncate mt-1">{s.courseName}</p>
                        {s.location && (
                          <p className="text-xs text-foreground/80 mt-1 flex items-center gap-1 truncate">
                            <MapPin className="w-3 h-3 shrink-0 text-muted-foreground" />
                            {s.location}
                          </p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Class Detail Popover / Sheet */}
      {selectedSession && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-sm p-4"
          onClick={() => setSelectedSession(null)}
        >
          <div className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <Glass variant="regular" style={{ borderRadius: 24, padding: 24 }} className="space-y-5 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-11 h-11 rounded-2xl flex items-center justify-center text-white text-xs font-bold shrink-0 shadow-sm"
                    style={{ background: getUnitGradient(selectedSession.courseCode).background }}
                  >
                    {selectedSession.courseCode.slice(0, 7)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-base text-foreground leading-snug">
                      {selectedSession.courseCode} · {selectedSession.activityType}
                    </h3>
                    <p className="text-xs text-muted-foreground truncate mt-0.5">
                      {selectedSession.courseName}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-full shrink-0"
                  aria-label={copy.close}
                  onClick={() => setSelectedSession(null)}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>

              <div className="space-y-2.5 text-sm">
                <div className="flex items-center justify-between gap-3 rounded-xl bg-secondary/45 px-3.5 py-2.5">
                  <span className="text-xs text-muted-foreground">{copy.detailTime}</span>
                  <span className="font-medium tabular-nums text-foreground">
                    {selectedSession.date} · {selectedSession.startTime}–{selectedSession.endTime}
                    {selectedSession.durationMinutes ? ` (${copy.detailDuration(selectedSession.durationMinutes)})` : ""}
                  </span>
                </div>
                {selectedSession.location && (
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-secondary/45 px-3.5 py-2.5">
                    <span className="text-xs text-muted-foreground">{copy.detailLocation}</span>
                    <span className="font-medium text-foreground text-right">{selectedSession.location}</span>
                  </div>
                )}
                {selectedSession.activityGroup && (
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-secondary/45 px-3.5 py-2.5">
                    <span className="text-xs text-muted-foreground">{copy.detailGroup}</span>
                    <span className="font-medium text-foreground">{selectedSession.activityGroup}</span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-3 rounded-xl bg-secondary/45 px-3.5 py-2.5">
                  <span className="text-xs text-muted-foreground">{copy.detailSource}</span>
                  <span className="font-medium text-foreground">
                    {selectedSession.source === "ics" ? copy.sourceIcs : copy.sourcePortal}
                  </span>
                </div>
                {selectedSession.notes && (
                  <div className="rounded-xl bg-secondary/45 px-3.5 py-2.5 space-y-1">
                    <span className="text-xs text-muted-foreground block">{copy.detailNotes}</span>
                    <p className="text-xs text-foreground leading-relaxed whitespace-pre-line">
                      {selectedSession.notes}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-xs gap-1.5"
                  onClick={() => onOpenExternalUrl("https://my-timetable.monash.edu/", "Allocate+")}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  {copy.openAllocate}
                </Button>
                {selectedSession.courseId && (
                  <GlisseButton
                    size="sm"
                    variant="filled"
                    onClick={() => {
                      const cid = selectedSession.courseId!;
                      setSelectedSession(null);
                      onOpenCourse(cid);
                    }}
                  >
                    {copy.jumpToCourse}
                  </GlisseButton>
                )}
              </div>
            </Glass>
          </div>
        </div>
      )}

      {/* Allocate+ .ics Subscription / File Import Modal */}
      {icsModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-sm p-4"
          onClick={() => setIcsModalOpen(false)}
        >
          <div className="w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            <Glass variant="regular" style={{ borderRadius: 24, padding: 24 }} className="space-y-5 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-bold text-base text-foreground">{copy.icsModalTitle}</h3>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{copy.icsModalDesc}</p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-full shrink-0"
                  aria-label={copy.close}
                  onClick={() => setIcsModalOpen(false)}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-foreground block">{copy.icsUrlLabel}</label>
                <input
                  type="url"
                  value={icsUrlInput}
                  onChange={(e) => setIcsUrlInput(e.target.value)}
                  placeholder={copy.icsUrlPlaceholder}
                  className="w-full h-10 rounded-xl border border-border bg-background/80 px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".ics,text/calendar"
                    className="hidden"
                    onChange={handleFileImport}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-xs gap-1.5"
                    disabled={icsBusy}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {copy.icsUploadFile}
                  </Button>
                  {(icsUrl || icsClasses.length > 0) && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-xs gap-1 text-destructive hover:text-destructive"
                      disabled={icsBusy}
                      onClick={() => {
                        clearTimetableIcs();
                        setIcsUrlInput("");
                        setIcsModalOpen(false);
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {copy.icsClearSub}
                    </Button>
                  )}
                </div>

                <GlisseButton
                  size="sm"
                  variant="filled"
                  loading={icsBusy}
                  disabled={!icsUrlInput.trim()}
                  onClick={() => void handleSubscribeUrl()}
                >
                  {copy.icsSaveAndSync}
                </GlisseButton>
              </div>
            </Glass>
          </div>
        </div>
      )}
    </div>
  );
}
