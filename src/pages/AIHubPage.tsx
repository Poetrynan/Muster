import { useMemo, useState } from 'react';
import { Button as GlisseButton, Toolbar, ToolbarTitle } from 'glisse';
import { ArrowLeft, Settings, Sparkles } from 'lucide-react';
import { useAppStore } from '../stores/useAppStore';
import { inferActiveSemesterKey, isCourseInSemester, parseSemester } from '../lib/courseHelpers';
import { useAcademicCalendar } from '../lib/academicCalendar';
import { guideCopy } from '../lib/studyGuide/copy';
import { quickCopy } from '../lib/studyGuide/quickCopy';
import { StudyGuidePanel } from '../components/StudyGuidePanel';
import { AllUnitsPanel } from '../components/AllUnitsPanel';

/** Relative "2 hours ago" in the interface language. */
function ago(iso: string | undefined, language: string): string | null {
    const at = iso ? Date.parse(iso) : NaN;
    if (!Number.isFinite(at)) return null;
    const minutes = Math.round((Date.now() - at) / 60000);
    const rtf = new Intl.RelativeTimeFormat(language, { numeric: 'auto' });
    if (minutes < 60) return rtf.format(-Math.max(0, minutes), 'minute');
    if (minutes < 60 * 24) return rtf.format(-Math.round(minutes / 60), 'hour');
    return rtf.format(-Math.round(minutes / 1440), 'day');
}

export function AIHubPage({ initialCourseId, onBack }: {
    initialCourseId?: number | null;
    onBack: () => void;
}) {
    const courses = useAppStore(s => s.courses), settings = useAppStore(s => s.settings), owner = useAppStore(s => s.cacheOwnerEmail || s.user?.email || ''), lastSync = useAppStore(s => s.syncStatus.lastSync);
    const c = guideCopy(settings.language), q = quickCopy(settings.language);
    const academicCalendar = useAcademicCalendar();
    const eligible = useMemo(() => { const visible = courses.filter(s => !s.isPortal && !settings.hiddenCourseIds?.includes(s.id)); const semester = inferActiveSemesterKey(visible, academicCalendar); return visible.filter(s => { const parsed = parseSemester(s.fullName || s.shortName); return parsed.key !== 'other' && isCourseInSemester(parsed, semester); }); }, [courses, settings.hiddenCourseIds, academicCalendar]);
    // 'all' shows every unit's week on one timeline; a number is one unit.
    const [selected, setSelected] = useState<number | 'all'>(() => { if (initialCourseId) return initialCourseId; try { const v = localStorage.getItem('muster.guideCourse'); return v === 'all' ? 'all' : Number(v || 0); } catch { return 0; } });
    const course = selected === 'all' ? undefined : eligible.find(s => s.id === selected) ?? eligible[0];
    const pick = (id: number | 'all') => { setSelected(id); try { localStorage.setItem('muster.guideCourse', String(id)); } catch { /* per-viewer convenience only */ } };
    const synced = ago(lastSync, settings.language);

    return (
      <div className="relative h-screen overflow-hidden flex flex-col">
        <div
          className="pointer-events-none"
          style={{ position: "absolute", inset: "12px 16px auto", zIndex: 20 }}
        >
          <Toolbar
            aria-label={c.title}
            className="pointer-events-auto mx-auto max-w-6xl w-full"
            items={[
              <GlisseButton key="back" icon={<ArrowLeft />} onClick={onBack}>
                {q.back}
              </GlisseButton>,
              <div key="title" className="flex items-center gap-2 min-w-0">
                <Sparkles className="h-4 w-4 text-primary shrink-0" />
                <ToolbarTitle title={c.title} subtitle={q.subtitle} />
              </div>,
              "spacer",
              <span
                key="sync"
                className={`hidden sm:inline-flex rounded-full px-3 py-1 text-xs ${
                  synced
                    ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    : 'bg-secondary text-muted-foreground'
                }`}
              >
                {synced ? `${q.synced} · ${synced}` : q.notSynced}
              </span>,
              <GlisseButton
                key="settings"
                icon={<Settings />}
                onClick={() => window.dispatchEvent(new CustomEvent('muster:open-settings', { detail: 'ai' }))}
              >
                {q.settings}
              </GlisseButton>,
            ]}
          />
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto">
          <div className="mx-auto w-full min-w-0 max-w-6xl px-4 pt-20 pb-12 sm:px-6 lg:px-8">
            {eligible.length ? (
              <>
                <nav aria-label={c.course} className="-mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-1">
                  {[{ id: 'all' as const, label: q.allUnits, title: q.allUnits }, ...eligible.map(s => ({ id: s.id, label: s.shortName || s.fullName, title: s.fullName }))].map(tab => {
                    const on = selected === 'all' ? tab.id === 'all' : tab.id === course?.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        aria-pressed={on}
                        title={tab.title}
                        onClick={() => pick(tab.id)}
                        className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm transition-all focus-visible:ring-2 focus-visible:ring-primary ${
                          on
                            ? 'bg-primary text-primary-foreground font-medium shadow-sm'
                            : 'glass-surface text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </nav>
                {course ? <StudyGuidePanel key={`${owner}:${course.id}`} course={course}/> : <AllUnitsPanel courses={eligible} onOpenUnit={pick}/>}
              </>
            ) : (
              <div style={{ borderRadius: 22 }} className="glass-surface p-6">
                <p className="text-muted-foreground">{c.noCourses}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    );
}
