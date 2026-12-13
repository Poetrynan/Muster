import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Checkbox, Input as GlisseInput, Select as GlisseSelect } from 'glisse';
import { CalendarClock, Check, ChevronLeft, ChevronRight, ClipboardList, Copy, ExternalLink, FileCheck2, FileText, GraduationCap, Loader2, Megaphone, MessageSquareText, RefreshCw, Sparkles, Upload } from 'lucide-react';
import { extractLocalFileText, fetchCourseGradebook, generateSummaryStream, listLocalCourseFiles, type Assignment, type Course, type GradeEntry, type LocalCourseFile } from '../services/api';
import { useAppStore } from '../stores/useAppStore';
import { buildAiUrl, splitAiUrl } from '../services/aiUrl';
import { generateGuide, type GuideAttempt } from '../services/studyGuide';
import { runQuickAnswer } from '../services/quickAnswer';
import { buildExamCramPrompt, buildRubricCheckPrompt } from '../services/localAiTools';
import { extractUnitCode } from '../lib/wamCalculator';
import { accountScope, fingerprint, guideKey, localDay, selectGuideSources, shiftDate, weekStart } from '../lib/studyGuide/sources';
import { buildGuideContext, buildGuideFacts } from '../lib/studyGuide/facts';
import type { GuideCard as CardData, GuideScope, SourceRecord } from '../lib/studyGuide/types';
import { quickKey, selectQuickEvidence, unitExams, type AiPreset, type QuickAnswer, type QuickPreset } from '../lib/studyGuide/quick';
import { guideCopy } from '../lib/studyGuide/copy';
import { quickCopy } from '../lib/studyGuide/quickCopy';
import { humanizeAiError } from '../lib/aiError';
import { useAcademicCalendar } from '../lib/academicCalendar';
import { resolveTeachingWeek } from '../lib/unitTeachingWeek';
import { useTranslation } from '../i18n/useTranslation';
import { GuideCard } from './GuideCard';
import { GuideSources } from './GuideSources';
import { Button } from './ui/button';
import { MarkdownRenderer } from './ui/MarkdownRenderer';

type PanelQuickTab = QuickPreset | 'rubricCheck' | 'cram';

const QUICK_ACTIONS: { id: PanelQuickTab; icon: typeof Sparkles }[] = [
    { id: 'plan', icon: Sparkles },
    { id: 'announcements', icon: Megaphone },
    { id: 'brief', icon: ClipboardList },
    { id: 'feedback', icon: MessageSquareText },
    { id: 'rubricCheck', icon: FileCheck2 },
    { id: 'cram', icon: GraduationCap },
];

/** Open a source the same way the rest of the app does (Monash pages in the signed-in window). */
async function openSource(url?: string, title?: string) {
    if (!url) return;
    if ('__TAURI_INTERNALS__' in window) {
        const { openLink } = await import('../lib/monashLinks');
        await openLink(url, title);
    } else window.open(url, '_blank', 'noopener,noreferrer');
}

function SourceChips({ sources }: { sources: SourceRecord[] }) {
    const chip = 'inline-flex max-w-full items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-[11px] text-primary';
    return <div className="mt-1.5 flex flex-wrap gap-1.5">{sources.map(s => s.url
        ? <button key={s.id} type="button" onClick={() => void openSource(s.url, s.title)} title={s.title} className={`${chip} hover:bg-primary/15 focus-visible:ring-2 focus-visible:ring-primary`}><FileText className="h-3 w-3 shrink-0" aria-hidden="true"/><span className="truncate">{s.title}</span><ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true"/></button>
        : <span key={s.id} title={s.title} className={chip}><FileText className="h-3 w-3 shrink-0" aria-hidden="true"/><span className="truncate">{s.title}</span></span>)}</div>;
}

export function StudyGuidePanel({ course }: {
    course: Course;
}) {
    const state = useAppStore(), { t } = useTranslation(), settings = state.settings, c = guideCopy(settings.language), q = quickCopy(settings.language);
    const [clock, setClock] = useState(() => new Date());
    useEffect(() => { const timer = window.setInterval(() => setClock(new Date()), 60000); return () => window.clearInterval(timer); }, []);
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', localDate = localDay(clock, timezone), currentWeekId = weekStart(localDate);
    const academicCalendar = useAcademicCalendar();
    const teaching = resolveTeachingWeek(course, state.unitDashboards[course.id]?.currentWeek, academicCalendar, clock);
    const teachingWeek = teaching.status === 'teaching' ? teaching.number : null;
    const [weekId, setWeekId] = useState(currentWeekId), [selectedWeek, setSelectedWeek] = useState<number | null | undefined>(undefined), [hours, setHours] = useState(2);
    const effectiveWeek = selectedWeek === undefined ? teachingWeek : selectedWeek;
    const scope: GuideScope = { accountScope: accountScope(state.cacheOwnerEmail || state.user?.email || ''), courseId: course.id, weekId, selectedWeek: effectiveWeek, localDate, timezone, now: clock.toISOString(), language: settings.language, model: settings.aiModel, availableMinutes: Math.round(hours * 60), provider: fingerprint([settings.aiBaseUrl, settings.aiFormat, settings.aiCompatType]) };
    const resources = state.courseResources[course.id] ?? state.allResources.filter(r => r.courseId === course.id);
    const selection = useMemo(() => selectGuideSources({ resources, assignments: state.assignments, announcements: state.announcements, events: state.calendarEvents, unitInfo: state.unitInfos[course.id], schedule: state.schedules[course.id], syncedAt: state.syncStatus.lastSync }, scope), [resources, state.assignments, state.announcements, state.calendarEvents, state.unitInfos, state.schedules, state.syncStatus.lastSync, course.id, scope.accountScope, weekId, effectiveWeek, localDate, timezone, settings.language, settings.aiModel, settings.aiBaseUrl, settings.aiFormat, settings.aiCompatType, hours]);
    const facts = buildGuideFacts(selection.included, scope), context = buildGuideContext(selection, facts, scope), key = guideKey(scope), artifact = state.studyGuides[key], progress = state.guideProgress[key] ?? {};
    const allSources = useMemo(() => [...selection.included, ...selection.excluded], [selection]);
    const isLocalAi = /127\.0\.0\.1|localhost/i.test(settings.aiBaseUrl || '');
    const hasKey = !!settings.aiBaseUrl && (!!settings.aiApiKey || isLocalAi);
    const apiUrl = settings.aiBaseUrl ? buildAiUrl(settings.aiBaseUrl, settings.aiFormat ?? splitAiUrl(settings.aiBaseUrl).format) : '';
    const dateText = (value: string | number) => Number.isFinite(new Date(value).getTime()) ? new Intl.DateTimeFormat(settings.language, { timeZone: timezone, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : c.unknown;
    /** A calendar day (YYYY-MM-DD) as "26 Nov" / "11月26日", without shifting it through a timezone. */
    const dayText = (day: string) => new Intl.DateTimeFormat(settings.language, { timeZone: 'UTC', month: 'short', day: 'numeric' }).format(new Date(day + 'T12:00:00Z'));

    // ---- Study plan (existing generator, unchanged behaviour) ----
    const requestIdentity = `${key}:${context.inputHash}:${settings.aiBaseUrl}:${settings.aiFormat}:${settings.aiApiKey}`;
    const identity = useRef(requestIdentity);
    identity.current = requestIdentity;
    const generation = useRef<AbortController | null>(null), [running, setRunning] = useState(false), [stream, setStream] = useState(''), [attempt, setAttempt] = useState<GuideAttempt | null>(null);
    useEffect(() => { setRunning(false); setStream(''); setAttempt(null); return () => { generation.current?.abort(); }; }, [requestIdentity]);
    const stale = !!artifact && artifact.inputHash !== context.inputHash;
    const fallback = state.guideFallbacks[key];
    async function generatePlan() {
        if (running || !hasKey || !context.includedSourceIds.length) return;
        const request = requestIdentity, controller = new AbortController();
        generation.current = controller;
        setRunning(true); setStream(''); setAttempt(null);
        const result = await generateGuide({ scope, selection, facts, context, signal: controller.signal, apiKey: settings.aiApiKey, apiUrl, model: settings.aiModel }, text => {
            if (identity.current === request && !controller.signal.aborted) setStream(text);
        });
        if (identity.current !== request || controller.signal.aborted) return;
        if (result.artifact) useAppStore.getState().saveStudyGuide(result.artifact);
        setAttempt(result); setRunning(false);
    }
    const artifactSources = (ids: string[]) => (artifact?.sources ?? selection.included).filter(s => ids.includes(s.id));

    // ---- Week switching: arrows move the calendar week and the teaching week together ----
    const moveWeek = (delta: number) => {
        setWeekId(shiftDate(weekId, delta * 7));
        setSelectedWeek(effectiveWeek == null ? null : Math.max(1, effectiveWeek + delta));
    };

    // ---- This week's to-dos ----
    const todo = facts.actions.map(card => {
        const source = selection.included.find(s => s.id === card.sourceIds[0]);
        const due = String(facts.facts.find(f => card.factIds.includes(f.id) && f.field === 'dueAt')?.value ?? '');
        return { card, source, assignment: source?.assignment, due };
    });
    const countdown = (due: string) => {
        const at = Date.parse(due);
        if (!Number.isFinite(at)) return { label: c.unknown, tone: 'muted' as const };
        if (at < clock.getTime()) return { label: q.overdue, tone: 'danger' as const };
        const days = Math.round((Date.parse(localDay(new Date(at), timezone)) - Date.parse(localDate)) / 86400000);
        if (days <= 0) return { label: q.today, tone: 'danger' as const };
        if (days === 1) return { label: q.tomorrow, tone: 'warning' as const };
        return { label: q.inDays(days), tone: days <= 3 ? 'warning' as const : 'muted' as const };
    };
    const retired = Object.entries(progress).filter(([id, p]) => p.card && (p.done || p.text) && !facts.actions.some(a => a.id === id) && !artifact?.cards.some(card => card.kind === 'plan' && card.id === id));

    // ---- Quick actions ----
    const [active, setActive] = useState<PanelQuickTab>('plan');
    // Assessments of this unit a targeted action can be about (category summary rows excluded).
    const unitAssessments = useMemo(() => state.assignments
        .filter(a => a.courseId === course.id && !a.isCategory)
        .sort((a, b) => (a.dueDateIso || '9').localeCompare(b.dueDateIso || '9')), [state.assignments, course.id]);
    const [targetId, setTargetId] = useState<number | null>(null);
    const target: Assignment | null = unitAssessments.find(a => a.id === targetId)
        ?? unitAssessments.find(a => a.status === 'pending' || a.status === 'upcoming') ?? unitAssessments[0] ?? null;
    const [gradebook, setGradebook] = useState<GradeEntry[] | undefined>(undefined), [gradebookState, setGradebookState] = useState<'idle' | 'loading' | 'failed'>('idle');
    const quickRun = useRef<AbortController | null>(null);
    const [quickBusy, setQuickBusy] = useState<string | null>(null), [quickError, setQuickError] = useState<{ key: string; message: string } | null>(null);
    useEffect(() => () => quickRun.current?.abort(), []);
    const evidenceFor = (preset: AiPreset, rows = gradebook) => selectQuickEvidence(
        preset, scope, allSources, state.announcements, preset === 'brief' ? target ?? undefined : undefined, { gradebook: rows },
    );
    const keyFor = (preset: AiPreset) => quickKey(scope, preset, preset === 'brief' ? target?.id : undefined);
    /** Feedback lives in the gradebook, which is only opened when the student asks for it. */
    async function loadGradebook(): Promise<GradeEntry[] | undefined> {
        setGradebookState('loading');
        try {
            const rows = await fetchCourseGradebook(course.id);
            setGradebook(rows); setGradebookState('idle');
            return rows;
        } catch {
            setGradebookState('failed');
            return undefined;
        }
    }
    async function ask(preset: AiPreset) {
        if (!hasKey || quickBusy) return;
        let rows = gradebook;
        if (preset === 'feedback' && !rows) { rows = await loadGradebook(); if (!rows) return; }
        const ev = evidenceFor(preset, rows), k = keyFor(preset);
        if (!ev.available) return;
        const controller = new AbortController();
        quickRun.current = controller;
        setQuickBusy(k); setQuickError(null);
        const run = await runQuickAnswer(k, preset, ev, { apiKey: settings.aiApiKey, apiUrl, model: settings.aiModel }, controller.signal);
        if (controller.signal.aborted) return;
        if (run.answer) useAppStore.getState().saveQuickAnswer(run.answer);
        else setQuickError({ key: k, message: humanizeAiError(run.error ?? '', t).headline });
        setQuickBusy(null);
    }
    const tone = { danger: 'border-red-500/30 bg-red-500/[0.06]', warning: 'border-amber-500/30 bg-amber-500/[0.06]', muted: 'border-border bg-card' };
    const badge = { danger: 'bg-red-500/10 text-red-700 dark:text-red-300', warning: 'bg-amber-500/15 text-amber-800 dark:text-amber-300', muted: 'bg-muted text-muted-foreground' };

    // ---- Local AI tools: Rubric pre-check & Exam cram ----
    const [draftName, setDraftName] = useState('');
    const [draftPages, setDraftPages] = useState<number | null>(null);
    const [draftText, setDraftText] = useState('');
    const [rubricBusy, setRubricBusy] = useState(false);
    const [rubricOut, setRubricOut] = useState('');
    const [rubricErr, setRubricErr] = useState<string | null>(null);
    const [rubricCopied, setRubricCopied] = useState(false);
    const rubricCtrl = useRef<AbortController | null>(null);

    const [localFiles, setLocalFiles] = useState<LocalCourseFile[]>([]);
    const [selectedFilePaths, setSelectedFilePaths] = useState<string[]>([]);
    const [cramTopic, setCramTopic] = useState('');
    const [cramScanning, setCramScanning] = useState(false);
    const [cramBusy, setCramBusy] = useState(false);
    const [cramOut, setCramOut] = useState('');
    const [cramErr, setCramErr] = useState<string | null>(null);
    const [cramCopied, setCramCopied] = useState(false);
    const cramCtrl = useRef<AbortController | null>(null);

    useEffect(() => () => { rubricCtrl.current?.abort(); cramCtrl.current?.abort(); }, []);

    const scanCourseFiles = async () => {
        setCramScanning(true);
        try {
            const code = extractUnitCode(course.shortName || course.fullName) || undefined;
            const list = await listLocalCourseFiles(settings.downloadPath || '', code);
            setLocalFiles(list);
            setSelectedFilePaths(prev => prev.length > 0 ? prev : list.slice(0, 5).map(f => f.filePath));
        } catch {
            setLocalFiles([]);
        } finally {
            setCramScanning(false);
        }
    };

    useEffect(() => {
        if (active === 'cram' && localFiles.length === 0 && !cramScanning) {
            void scanCourseFiles();
        }
    }, [active, course.id]);

    const pickDraftFile = async () => {
        try {
            const { open } = await import('@tauri-apps/plugin-dialog');
            const selected = await open({
                multiple: false,
                filters: [{ name: 'Documents', extensions: ['pdf', 'docx', 'md', 'txt', 'ipynb', 'csv'] }],
            });
            if (!selected || Array.isArray(selected)) return;
            const doc = await extractLocalFileText(selected, 32_000);
            setDraftName(doc.fileName);
            setDraftPages(doc.pageCount);
            setDraftText(doc.text);
            setRubricErr(null);
        } catch (err) {
            setRubricErr(err instanceof Error ? err.message : String(err));
        }
    };

    const addCramFiles = async () => {
        try {
            const { open } = await import('@tauri-apps/plugin-dialog');
            const picked = await open({
                multiple: true,
                filters: [{ name: 'Course materials', extensions: ['pdf', 'pptx', 'docx', 'md', 'txt', 'ipynb', 'csv'] }],
            });
            if (!picked) return;
            const paths = Array.isArray(picked) ? picked : [picked];
            const added: LocalCourseFile[] = paths.map(p => ({
                filePath: p,
                fileName: p.split(/[\\/]/).pop() || p,
                ext: p.split('.').pop()?.toLowerCase() || '',
                sizeBytes: 0,
                modifiedTs: 0,
            }));
            setLocalFiles(prev => {
                const seen = new Set(prev.map(f => f.filePath));
                return [...prev, ...added.filter(a => !seen.has(a.filePath))];
            });
            setSelectedFilePaths(prev => [...new Set([...prev, ...paths])]);
        } catch (err) {
            setCramErr(err instanceof Error ? err.message : String(err));
        }
    };

    const runRubricPreCheck = async () => {
        if (!hasKey || rubricBusy || !target) return;
        if (!draftText.trim()) {
            setRubricErr(q.rubricCheckUi.needDraft);
            return;
        }
        const ctrl = new AbortController();
        rubricCtrl.current = ctrl;
        setRubricBusy(true);
        setRubricOut('');
        setRubricErr(null);
        let text = '';
        const prompt = buildRubricCheckPrompt({
            courseName: course.fullName || course.shortName,
            assignment: target,
            draftName: draftName || undefined,
            draftText,
            language: settings.language,
        });
        try {
            await generateSummaryStream(prompt, settings.aiApiKey || '', apiUrl, settings.aiModel, 'rubric_check', {
                signal: ctrl.signal,
                onChunk: (chunk, thinking) => {
                    if (!thinking) {
                        text += chunk;
                        setRubricOut(text);
                    }
                },
                onDone: () => setRubricBusy(false),
                onError: (msg) => {
                    setRubricErr(humanizeAiError(msg, t).headline);
                    setRubricBusy(false);
                },
            });
        } catch (err) {
            if (!ctrl.signal.aborted) {
                setRubricErr(humanizeAiError(err instanceof Error ? err.message : String(err), t).headline);
            }
            setRubricBusy(false);
        }
    };

    const runExamCram = async () => {
        if (!hasKey || cramBusy) return;
        if (selectedFilePaths.length === 0) {
            setCramErr(q.cramUi.needFiles);
            return;
        }
        const ctrl = new AbortController();
        cramCtrl.current = ctrl;
        setCramBusy(true);
        setCramOut('');
        setCramErr(null);
        try {
            const perFileChars = Math.max(3000, Math.floor(36_000 / selectedFilePaths.length));
            const docs = await Promise.all(
                selectedFilePaths.map(async p => {
                    const meta = localFiles.find(f => f.filePath === p);
                    const extracted = await extractLocalFileText(p, perFileChars);
                    return {
                        fileName: extracted.fileName,
                        weekLabel: meta?.weekLabel,
                        text: extracted.text,
                    };
                }),
            );
            if (ctrl.signal.aborted) return;
            const prompt = buildExamCramPrompt({
                courseName: course.fullName || course.shortName,
                exams: unitExams(state.exams, course.id, course.shortName || course.fullName || ''),
                unitInfo: state.unitInfos[course.id],
                docs,
                focusTopic: cramTopic,
                language: settings.language,
            });
            let text = '';
            await generateSummaryStream(prompt, settings.aiApiKey || '', apiUrl, settings.aiModel, 'cram', {
                signal: ctrl.signal,
                onChunk: (chunk, thinking) => {
                    if (!thinking) {
                        text += chunk;
                        setCramOut(text);
                    }
                },
                onDone: () => setCramBusy(false),
                onError: (msg) => {
                    setCramErr(humanizeAiError(msg, t).headline);
                    setCramBusy(false);
                },
            });
        } catch (err) {
            if (!ctrl.signal.aborted) {
                setCramErr(humanizeAiError(err instanceof Error ? err.message : String(err), t).headline);
            }
            setCramBusy(false);
        }
    };

    const copyText = async (val: string, setter: (b: boolean) => void) => {
        try {
            await navigator.clipboard.writeText(val);
            setter(true);
            window.setTimeout(() => setter(false), 1800);
        } catch { /* silent */ }
    };

    const renderRubricCheck = () => {
        if (!target) return <p className="text-sm text-muted-foreground">{q.pickBrief}</p>;
        const hasRubric = !!(target.rubric && target.rubric.some(cr => cr.levels.length > 0));
        return <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${hasRubric ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'bg-muted text-muted-foreground'}`}>
              {hasRubric ? q.rubricCheckUi.hasRubric : q.rubricCheckUi.noRubric}
            </span>
            <Button type="button" variant="outline" size="sm" className="h-8 text-xs gap-1.5" onClick={() => void pickDraftFile()}>
              <Upload className="h-3.5 w-3.5" />
              {q.rubricCheckUi.pickFile}
            </Button>
            {draftName && draftPages != null && (
              <span className="text-xs text-muted-foreground">{q.rubricCheckUi.loadedFile(draftName, draftPages)}</span>
            )}
          </div>
          <label className="block text-xs text-muted-foreground">
            {q.rubricCheckUi.orPaste}
            <textarea
              rows={5}
              value={draftText}
              onChange={e => setDraftText(e.target.value)}
              placeholder={q.rubricCheckUi.pastePlaceholder}
              className="mt-1 block w-full rounded-xl border border-border bg-background p-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" disabled={!hasKey || rubricBusy} onClick={() => void runRubricPreCheck()} className="gap-1.5">
              {rubricBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileCheck2 className="h-4 w-4" />}
              {q.rubricCheckUi.run}
            </Button>
            {rubricBusy && (
              <Button size="sm" variant="outline" onClick={() => { rubricCtrl.current?.abort(); setRubricBusy(false); }}>
                {q.rubricCheckUi.stop}
              </Button>
            )}
            {rubricOut && (
              <Button size="sm" variant="ghost" className="ml-auto gap-1.5 text-xs" onClick={() => void copyText(rubricOut, setRubricCopied)}>
                {rubricCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {rubricCopied ? q.rubricCheckUi.copied : q.rubricCheckUi.copy}
              </Button>
            )}
          </div>
          {!hasKey && <p className="text-sm text-muted-foreground">{q.noKey}</p>}
          {rubricErr && <p role="status" className="rounded-lg bg-muted p-3 text-sm text-destructive">{rubricErr}</p>}
          {rubricOut && (
            <div className="max-h-[45dvh] overflow-y-auto rounded-xl border border-border bg-muted/25 p-4 text-sm">
              <MarkdownRenderer allowLinks={false} content={rubricOut} />
            </div>
          )}
        </div>;
    };

    const renderCram = () => (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">{q.cramUi.selectSlides}</span>
          <div className="flex items-center gap-1.5">
            <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs gap-1" onClick={() => void scanCourseFiles()} disabled={cramScanning}>
              <RefreshCw className={`h-3 w-3 ${cramScanning ? 'animate-spin' : ''}`} />
              {q.cramUi.refreshFiles}
            </Button>
            <Button type="button" variant="outline" size="sm" className="h-7 px-2.5 text-xs gap-1" onClick={() => void addCramFiles()}>
              <Upload className="h-3 w-3" />
              {q.cramUi.addFile}
            </Button>
          </div>
        </div>
        {localFiles.length === 0 ? (
          <p className="rounded-xl bg-muted/40 p-3 text-xs text-muted-foreground">{q.cramUi.noFiles}</p>
        ) : (
          <ul className="max-h-40 overflow-y-auto space-y-1.5 rounded-xl border border-border p-2.5">
            {localFiles.map(f => {
              const checked = selectedFilePaths.includes(f.filePath);
              return (
                <li key={f.filePath}>
                  <label className="flex items-center gap-2 text-xs cursor-pointer hover:bg-muted/40 rounded-lg px-2 py-1">
                    <Checkbox
                      checked={checked}
                      onCheckedChange={isChecked => {
                        setSelectedFilePaths(prev =>
                          isChecked ? [...prev, f.filePath] : prev.filter(p => p !== f.filePath)
                        );
                      }}
                      className="shrink-0"
                    />
                    {f.weekLabel && <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] text-muted-foreground shrink-0">{f.weekLabel}</span>}
                    <span className="truncate flex-1" title={f.filePath}>{f.fileName}</span>
                    <span className="text-[10px] uppercase text-muted-foreground shrink-0">{f.ext}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
        <label className="block text-xs text-muted-foreground">
          {q.cramUi.topicLabel}
          <GlisseInput
            size="sm"
            aria-label={q.cramUi.topicLabel}
            value={cramTopic}
            onValueChange={setCramTopic}
            placeholder={q.cramUi.topicPlaceholder}
            className="mt-1"
            style={{ width: '100%', maxWidth: 'none' }}
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" disabled={!hasKey || cramBusy || selectedFilePaths.length === 0} onClick={() => void runExamCram()} className="gap-1.5">
            {cramBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <GraduationCap className="h-4 w-4" />}
            {q.cramUi.run}
          </Button>
          {cramBusy && (
            <Button size="sm" variant="outline" onClick={() => { cramCtrl.current?.abort(); setCramBusy(false); }}>
              {q.cramUi.stop}
            </Button>
          )}
          {cramOut && (
            <Button size="sm" variant="ghost" className="ml-auto gap-1.5 text-xs" onClick={() => void copyText(cramOut, setCramCopied)}>
              {cramCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {cramCopied ? q.cramUi.copied : q.cramUi.copy}
            </Button>
          )}
        </div>
        {!hasKey && <p className="text-sm text-muted-foreground">{q.noKey}</p>}
        {cramErr && <p role="status" className="rounded-lg bg-muted p-3 text-sm text-destructive">{cramErr}</p>}
        {cramOut && (
          <div className="max-h-[45dvh] overflow-y-auto rounded-xl border border-border bg-muted/25 p-4 text-sm">
            <MarkdownRenderer allowLinks={false} content={cramOut} />
          </div>
        )}
      </div>
    );

    const renderAnswer = (preset: AiPreset): ReactNode => {
        if (preset === 'brief' && !target) return <p className="text-sm text-muted-foreground">{q.pickBrief}</p>;
        const k = keyFor(preset), saved: QuickAnswer | undefined = state.quickAnswers[k];
        const pending = preset === 'feedback' && !gradebook;
        const ev = pending ? null : evidenceFor(preset);
        if (ev && !ev.available) return <p className="text-sm text-muted-foreground">{q.reasons[ev.reason]}</p>;
        const busy = quickBusy === k || (pending && gradebookState === 'loading'), outdated = !!saved && !!ev?.available && saved.inputHash !== ev.inputHash;
        return <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" disabled={!hasKey || !!quickBusy || busy} onClick={() => void ask(preset)} className="gap-2">{busy ? <Loader2 className="h-4 w-4 animate-spin"/> : <RefreshCw className="h-4 w-4"/>}{pending && !saved ? q.loadFeedback : saved ? q.regenerate : q.generate}</Button>
            {busy && <span className="text-xs text-muted-foreground">{pending ? q.loadingFeedback : q.running(ev?.available ? ev.sources.length : 0)}</span>}
            {!busy && saved && <span className="text-xs text-muted-foreground">{q.generated} {dateText(saved.generatedAt)}</span>}
          </div>
          {!hasKey && <p className="text-sm text-muted-foreground">{q.noKey}</p>}
          {preset === 'feedback' && pending && <p className="text-xs text-muted-foreground">{q.feedbackNote}</p>}
          {preset === 'feedback' && gradebookState === 'failed' && <p role="status" className="rounded-lg bg-muted p-3 text-sm">{q.feedbackFailed}</p>}
          {quickError?.key === k && <p role="status" className="rounded-lg bg-muted p-3 text-sm">{q.failed} {quickError.message}</p>}
          {outdated && <p role="status" className="rounded-lg bg-amber-500/10 p-3 text-sm">{q.stale}</p>}
          {saved && (saved.points.length ? <ul className="space-y-2.5">{saved.points.map((p, i) => <li key={i} className={`rounded-xl border p-3 text-sm leading-relaxed ${p.action ? 'border-primary/25 bg-primary/[0.04]' : 'border-border'}`}>{p.action && <span className="mr-2 rounded bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-primary">{q.mustDo}</span>}{p.text}<SourceChips sources={saved.sources.filter(s => p.sourceIds.includes(s.id))}/></li>)}</ul> : <p className="text-sm text-muted-foreground">{preset === 'announcements' && !outdated && saved.rejected === 0 ? q.noChanges : q.empty}</p>)}
          {saved && saved.rejected > 0 && saved.points.length > 0 && <p className="text-xs text-muted-foreground">{q.rejected(saved.rejected)}</p>}
        </div>;
    };

    const renderPlan = () => <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs text-muted-foreground">{q.hours}<input type="number" min={0.5} max={40} step={0.5} value={hours} onChange={e => { const n = Number(e.target.value); if (Number.isFinite(n)) setHours(Math.max(.5, Math.min(40, n))); }} className="mt-1 block w-24 rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm text-foreground"/></label>
        <Button size="sm" disabled={running || !hasKey || !context.includedSourceIds.length} onClick={() => void generatePlan()} className="gap-2">{running ? <Loader2 className="h-4 w-4 animate-spin"/> : <RefreshCw className="h-4 w-4"/>}{running ? c.generating : artifact ? q.regenerate : q.generate}</Button>
      </div>
      {!hasKey && <p className="text-sm text-muted-foreground">{q.noKey}</p>}
      {stale && <p role="status" className="rounded-lg bg-amber-500/10 p-3 text-sm">{c.stale}</p>}
      {attempt && (attempt.status === 'failed' || attempt.status === 'partial') && <div role="status" className="rounded-lg bg-muted p-3 text-sm"><p>{attempt.status === 'partial' ? c.partial : c.failed}</p>{attempt.error && <p className="mt-1 text-muted-foreground">{humanizeAiError(attempt.error, t).headline}</p>}</div>}
      {running && <div aria-live="polite" aria-busy="true" className="max-h-[40dvh] overflow-y-auto rounded-xl bg-muted/40 p-4"><p className="mb-2 text-xs text-muted-foreground">{c.streaming}</p><MarkdownRenderer allowLinks={false} content={stream || c.generating}/></div>}
      {artifact ? <>
        <p className="text-xs text-muted-foreground">{q.generated} {dateText(artifact.generatedAt)} · {c.budget}: {artifact.cards.reduce((sum, card) => sum + (card.suggestedMinutes ?? 0), 0)} {c.minutes}</p>
        {artifact.cards.filter(card => card.kind === 'plan').map(card => <GuideCard key={card.id} card={card} sources={artifactSources(card.sourceIds)} language={settings.language} progress={progress[card.id]} onProgress={p => state.setGuideProgress(key, card.id, { ...p, card })}/>)}
        {artifact.warnings > 0 && <p className="text-xs text-muted-foreground">{c.unsupported}</p>}
        {!artifact.cards.some(card => card.kind === 'plan') && artifact.markdown && <details><summary className="cursor-pointer text-sm text-muted-foreground">{c.raw}</summary><div className="mt-2 max-h-[45dvh] overflow-y-auto rounded-xl border border-border p-4"><MarkdownRenderer allowLinks={false} content={artifact.markdown}/></div></details>}
      </> : !running && <p className="text-sm text-muted-foreground">{context.includedSourceIds.length ? c.noPlan : c.noEvidence}</p>}
      {fallback && <details className="rounded-xl border border-border p-3 text-sm"><summary className="cursor-pointer">{fallback.cards.length ? c.partialSuggestions : c.textOnly}</summary><div className="mt-2 max-h-[45dvh] space-y-3 overflow-y-auto">{fallback.cards.map(card => <GuideCard key={card.id} card={card} sources={(fallback.sources ?? []).filter(s => card.sourceIds.includes(s.id))} language={settings.language} progress={progress[card.id]} onProgress={p => state.setGuideProgress(key, card.id, { ...p, card })}/>)}</div></details>}
    </div>;

    // ---- Rubric self-check (no AI): ticks persist per account, unit and assessment ----
    const renderRubric = (assignment: Assignment) => {
        const criteria = assignment.rubric;
        if (!criteria?.some(criterion => criterion.levels.length > 0)) return null;
        const rubricKey = JSON.stringify([scope.accountScope, 'rubric', course.id, assignment.id]);
        const rubricProgress = state.guideProgress[rubricKey] ?? {};
        return <details className="mt-2 space-y-2">
          <summary className="cursor-pointer text-xs font-medium text-primary">{q.rubric}</summary>
      <p className="text-xs text-muted-foreground">{q.rubricHint}</p>
      <ul className="space-y-2">{criteria.map((cr, i) => {
          if (!cr.levels.length) return null;
          const top = cr.levels[cr.levels.length - 1], done = rubricProgress[`c${i}`]?.done ?? false;
          return <li key={i} className={`rounded-xl border p-3 text-sm ${done ? 'border-emerald-500/30 bg-emerald-500/[0.05]' : 'border-border'}`}>
            <label className="flex cursor-pointer items-start gap-2.5"><Checkbox checked={done} onCheckedChange={isChecked => state.setGuideProgress(rubricKey, `c${i}`, { done: isChecked })} className="mt-0.5 shrink-0"/><span className="min-w-0"><span className="block font-medium">{cr.criterion}</span><span className="mt-1 block text-xs text-muted-foreground"><span className="font-medium text-foreground/80">{q.topLevel}{top.score ? ` · ${top.score}` : ''}: </span>{top.definition}</span></span></label>
            {cr.levels.length > 1 && <details className="mt-2 pl-6 text-xs text-muted-foreground"><summary className="cursor-pointer">{q.otherLevels}</summary><ul className="mt-1 space-y-1">{cr.levels.slice(0, -1).reverse().map((l, j) => <li key={j}>{l.score ? <b className="font-medium">{l.score}: </b> : null}{l.definition}</li>)}</ul></details>}
          </li>;
      })}</ul>
      {assignment.url && <SourceChips sources={[{ id: `rubric-src:${assignment.id}`, courseId: course.id, kind: 'assignment', title: assignment.name, url: assignment.url, excerpt: '', locator: assignment.name, coverage: 'body', week: null, contentHash: '' }]}/>}
        </details>;
    };

    // Picker for the actions that are about one assessment.
    const renderPicker = () => (
      <label className="mb-3 block text-xs text-muted-foreground">
        {q.pickAssessment}
        <div className="mt-1">
          <GlisseSelect
            size="sm"
            aria-label={q.pickAssessment}
            value={target?.id != null ? String(target.id) : ''}
            onValueChange={v => setTargetId(Number(v))}
            items={unitAssessments.map(a => ({ value: String(a.id), label: a.name }))}
            style={{ width: '100%' }}
          />
        </div>
      </label>
    );
    const legacy = state.summaries[course.id], legacyPlan = state.aiInsights.plans[course.id];



    return <div className="min-w-0 space-y-4 [overflow-wrap:anywhere]">
    {/* Week bar */}
    <div className="flex flex-wrap items-center gap-1.5 text-sm">
      <Button variant="ghost" size="sm" aria-label={q.prevWeek} onClick={() => moveWeek(-1)}><ChevronLeft className="h-4 w-4"/></Button>
      {effectiveWeek != null && <span className="font-semibold">{q.week(effectiveWeek)}</span>}
      <span className="text-muted-foreground">{dayText(weekId)} – {dayText(shiftDate(weekId, 6))}</span>
      <Button variant="ghost" size="sm" aria-label={q.nextWeek} onClick={() => moveWeek(1)}><ChevronRight className="h-4 w-4"/></Button>
      {(weekId !== currentWeekId || selectedWeek !== undefined) && <Button variant="outline" size="sm" className="h-7 px-2.5 text-xs" onClick={() => { setWeekId(currentWeekId); setSelectedWeek(undefined); }}>{q.thisWeek}</Button>}
    </div>

    {facts.conflicts.length > 0 && <div role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm"><p className="mb-3">{c.conflicts}</p><GuideSources sources={allSources.filter(s => facts.conflicts.flat().includes(s.id))} language={settings.language}/></div>}

    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      {/* Left: this week's to-dos */}
      <div style={{ borderRadius: 22 }} className="glass-surface min-w-0 p-[18px]">
        <div className="mb-3 flex items-center justify-between gap-2"><h2 id="guide-todo" className="flex items-center gap-2 font-semibold"><CalendarClock className="h-4 w-4 text-primary"/>{q.todo}</h2>{todo.length > 0 && <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs text-primary">{q.items(todo.length)}</span>}</div>
        {todo.length ? <ul className="space-y-2">{todo.map(({ card, assignment, due }) => {
            const done = progress[card.id]?.done ?? false, cd = done ? { label: q.done, tone: 'muted' as const } : countdown(due);
            const tip = !stale && artifact?.cards.find(s => s.kind === 'action' && s.sourceIds.includes(card.sourceIds[0]));
            return <li key={card.id} className={`rounded-2xl border p-3 glass-surface ${tone[cd.tone]}`}>
              <div className="flex items-start gap-2.5">
                <Checkbox checked={done} onCheckedChange={checked => state.setGuideProgress(key, card.id, { done: checked, card })} aria-label={`${q.markDone}: ${card.title}`} className="mt-0.5 shrink-0"/>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2"><p className={`text-sm font-medium leading-snug ${done ? 'text-muted-foreground line-through' : ''}`}>{progress[card.id]?.text || card.title}</p><span className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-medium ${badge[cd.tone]}`}>{cd.label}</span></div>
                  <p className="mt-1 text-xs text-muted-foreground">{[assignment ? (assignment.weight != null ? q.weight(assignment.weight) : q.noWeight) : null, due && Number.isFinite(Date.parse(due)) ? `${q.due} ${dateText(due)}` : null].filter(Boolean).join(' · ')}</p>
                  {tip && <p className="mt-1.5 text-xs text-foreground/80">{q.aiTip}: {tip.explanation || tip.title}</p>}
                  {assignment && <>
                    <button type="button" onClick={() => { setTargetId(assignment.id); setActive('brief'); }} className="mt-1.5 text-xs font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-primary">{q.requirements}</button>
                    {renderRubric(assignment)}
                  </>}
                </div>
              </div>
            </li>;
        })}</ul> : <p className="rounded-xl bg-muted/40 p-4 text-sm text-muted-foreground">{q.noTodo}</p>}
        {retired.length > 0 && <details className="mt-3 text-sm"><summary className="cursor-pointer text-muted-foreground">{q.saved} · {retired.length}</summary><div className="mt-2 space-y-2">{retired.map(([id, p]) => <GuideCard key={id} card={p.card as CardData} sources={artifactSources((p.card as CardData).sourceIds)} language={settings.language} progress={p} onProgress={next => state.setGuideProgress(key, id, { ...next, card: p.card })}/>)}</div></details>}
      </div>

      {/* Right: quick actions */}
      <div style={{ borderRadius: 22 }} className="glass-surface min-w-0 p-[18px]">
        <h2 id="guide-quick" className="flex items-center gap-2 font-semibold"><Sparkles className="h-4 w-4 text-primary"/>{q.quick}</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">{q.quickHint}</p>
        <div role="tablist" aria-label={q.quick} className="mt-3 grid grid-cols-2 gap-2">
          {QUICK_ACTIONS.map(({ id, icon: Icon }) => {
            const [label, hint] = q.presets[id], selected = active === id;
            return <button key={id} type="button" role="tab" aria-selected={selected} onClick={() => setActive(id)} className={`flex min-w-0 items-start gap-2 rounded-2xl border p-2.5 text-left transition-all focus-visible:ring-2 focus-visible:ring-primary ${selected ? 'border-primary/50 bg-primary/12 shadow-xs' : 'glass-surface border-border/50 hover:bg-muted/40'}`}>
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${selected ? 'text-primary' : 'text-muted-foreground'}`} aria-hidden="true"/>
              <span className="min-w-0"><span className="block text-sm font-medium leading-snug">{label}</span><span className="block text-[11px] leading-snug text-muted-foreground">{hint}</span></span>
            </button>;
          })}
        </div>
        <div role="tabpanel" className="mt-4 border-t border-border/60 pt-4">
          {(active === 'brief' || active === 'rubricCheck') && unitAssessments.length > 0 && renderPicker()}
          {active === 'plan'
            ? renderPlan()
            : active === 'rubricCheck'
              ? renderRubricCheck()
              : active === 'cram'
                ? renderCram()
                : renderAnswer(active)}
        </div>
      </div>
    </div>

    {/* More: materials and old summaries, on demand */}
    <div className="space-y-2">
      <details className="rounded-xl border border-border bg-card px-4 py-2.5 text-sm"><summary className="cursor-pointer font-medium">{q.materials} · {selection.included.length}</summary><p className="mt-2 text-xs text-muted-foreground">{c.updated}: {state.syncStatus.lastSync ? dateText(state.syncStatus.lastSync) : c.notSynced} · {c.coverageHint}</p><div className="mt-2 max-h-[50dvh] overflow-y-auto"><GuideSources sources={selection.included} language={settings.language}/></div></details>
      {(legacy || legacyPlan) && <details className="rounded-xl border border-border bg-card px-4 py-2.5 text-sm"><summary className="cursor-pointer font-medium">{q.legacy}</summary><p className="my-2 text-muted-foreground">{c.legacyHint}</p>{legacy && <div className="max-h-80 overflow-y-auto"><MarkdownRenderer allowLinks={false} content={legacy.markdown || legacy.content}/></div>}{legacyPlan && <div className="mt-3 max-h-80 overflow-y-auto"><h3>{c.oldPlan}</h3>{legacyPlan.days.map((d, i) => <div key={i} className="mt-2"><b>{d.day}</b>{d.tasks.map((task, j) => <p key={j}>{task.done ? '✓ ' : ''}{task.text}</p>)}</div>)}</div>}</details>}
    </div>
  </div>;
}
