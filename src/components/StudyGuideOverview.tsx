import { BookOpen, ChevronRight } from 'lucide-react';
import { useAppStore } from '../stores/useAppStore';
import { guideCopy } from '../lib/studyGuide/copy';
import { buildGuideFacts } from '../lib/studyGuide/facts';
import { accountScope, localDay, selectGuideSources, weekStart } from '../lib/studyGuide/sources';
import { inferActiveSemesterKey, isCourseInSemester, parseSemester } from '../lib/courseHelpers';
import { useAcademicCalendar } from '../lib/academicCalendar';
import { resolveTeachingWeek } from '../lib/unitTeachingWeek';
/** "What's next" lists only work still ahead. Recently overdue items stay in the study
 *  guide (marked overdue there), but at the top of the home page they read as the next step. */
export function isUpcomingDue(due: string, now: Date): boolean {
    const at = Date.parse(due);
    return Number.isFinite(at) && at >= now.getTime();
}
/** Action ids the student ticked as done in any study-guide view (any week / course scope). */
export function doneActionIds(progress: Record<string, Record<string, { done?: boolean } | undefined>>): Set<string> {
    const ids = new Set<string>();
    for (const entries of Object.values(progress ?? {}))
        for (const [id, p] of Object.entries(entries ?? {}))
            if (p?.done) ids.add(id);
    return ids;
}
/** Local rules only: opening the dashboard never incurs an AI request. */
export function StudyGuideOverview() {
    const state = useAppStore(), c = guideCopy(state.settings.language), now = new Date(), timezone = Intl.DateTimeFormat().resolvedOptions().timeZone, day = localDay(now, timezone);
    const academicCalendar = useAcademicCalendar();
    const done = doneActionIds(state.guideProgress);
    const courses = state.courses.filter(c => !c.isPortal && !state.settings.hiddenCourseIds?.includes(c.id)), semester = inferActiveSemesterKey(courses, academicCalendar, now);
    const actions = courses.filter(c => { const s = parseSemester(c.fullName || c.shortName); return s.key !== 'other' && isCourseInSemester(s, semester); }).flatMap(course => {
        const teaching = resolveTeachingWeek(course, state.unitDashboards[course.id]?.currentWeek, academicCalendar, now);
        const scope = { accountScope: accountScope(state.cacheOwnerEmail || ''), courseId: course.id, weekId: weekStart(day), selectedWeek: teaching.status === 'teaching' ? teaching.number : null, timezone, now: now.toISOString(), localDate: day, language: state.settings.language, model: state.settings.aiModel, availableMinutes: 120 };
        const sources = selectGuideSources({ resources: [], assignments: state.assignments, announcements: state.announcements, events: state.calendarEvents }, scope);
        const facts = buildGuideFacts(sources.included, scope);
        return facts.actions.filter(a => a.priority !== 'normal').map(action => ({ action, course, due: String(facts.facts.find(f => action.factIds.includes(f.id) && f.field === 'dueAt')?.value ?? '') }));
    // Gone once the deadline passes or the student marked it done. Moodle-submitted and
    // graded work never becomes an action in the first place (buildGuideFacts).
    }).filter(item => isUpcomingDue(item.due, now) && !done.has(item.action.id)).sort((a, b) => a.due.localeCompare(b.due) || a.action.id.localeCompare(b.action.id)).slice(0, 3);
    if (!actions.length)
        return null;
    return <div style={{ borderRadius: 22 }} className="glass-surface mb-6 p-[18px]"><h3 className="mb-3 flex items-center gap-2 font-semibold"><BookOpen className="h-4 w-4 text-primary"/>{c.actions}</h3><div className="space-y-2">{actions.map(({ action, course, due }) => <button type="button" key={action.id} className="flex w-full min-w-0 items-center gap-3 rounded-2xl glass-surface p-3 text-left hover:bg-white/75 dark:hover:bg-white/12 transition-colors focus-visible:ring-2 focus-visible:ring-primary" onClick={() => window.dispatchEvent(new CustomEvent('muster:open-study-guide', { detail: course.id }))}><div className="min-w-0 flex-1"><p className="text-sm font-medium [overflow-wrap:anywhere]">{action.title}</p><p className="mt-1 text-xs text-muted-foreground">{course.shortName} · {new Intl.DateTimeFormat(state.settings.language, { timeZone: timezone, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(due))}</p></div><ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground"/></button>)}</div></div>;
}
