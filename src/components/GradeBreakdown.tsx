import { useMemo, useState } from "react";
import { SegmentedControl } from "glisse";
import { ChevronRight, ExternalLink, RotateCcw, SlidersHorizontal } from "lucide-react";
import { useTranslation } from "../i18n/useTranslation";
import {
  GRADE_BAND_MARKS,
  PASS_MARK,
  evaluateCourseTarget,
  fmtPoints,
  gradeBandForMark,
  simulateCourseGrade,
  type CategoryScore,
  type CourseGrade,
  type GradeBand,
  type ItemScore,
} from "../lib/gradeBreakdown";
import { monashHandbookUnitUrl, openLink } from "../lib/monashLinks";
import { phase1Copy } from "../lib/phase1Copy";
import { Button } from "./ui/button";

const OUTCOME_TONE: Record<CourseGrade["outcome"], string> = {
  passed: "text-emerald-600 dark:text-emerald-400",
  "on-track": "text-foreground",
  "at-risk": "text-amber-600 dark:text-amber-400",
  unreachable: "text-destructive",
  "not-started": "text-muted-foreground",
  "no-data": "text-muted-foreground",
};

const BANDS: GradeBand[] = ["P", "C", "D", "HD"];

/** One sentence answering "how far am I from my target mark?". */
export function useOutlook(grade: CourseGrade, targetMark: number = PASS_MARK): string {
  const { t, lang } = useTranslation();
  const p1 = phase1Copy(lang);
  const evaluated = targetMark === PASS_MARK
    ? { targetMark: PASS_MARK, needed: grade.needed, requiredAverage: grade.requiredAverage, outcome: grade.outcome }
    : evaluateCourseTarget(grade, targetMark);
  const remaining = fmtPoints(grade.pendingWeight);
  const band = gradeBandForMark(targetMark);

  switch (evaluated.outcome) {
    case "passed":
      return targetMark === PASS_MARK
        ? t("grades.passed", { earned: fmtPoints(grade.earned) })
        : p1.grades.targetReached(band, targetMark, fmtPoints(grade.earned));
    case "unreachable":
      return targetMark === PASS_MARK
        ? t("grades.unreachable", { remaining })
        : p1.grades.targetUnreachable(targetMark, remaining);
    case "not-started":
      return t("grades.notStarted", { remaining });
    case "no-data":
      return t("grades.noStructure");
    default:
      return t("grades.needMore", {
        needed: fmtPoints(evaluated.needed),
        avg: fmtPoints(evaluated.requiredAverage ?? 0),
        remaining,
      });
  }
}

/**
 * Final-mark bar on a 0–100 scale: earned, simulated (if any), lost on graded work,
 * graded-but-hidden, and still-to-come, with a tick at the target mark.
 */
export function GradeBar({
  grade,
  label,
  targetMark = PASS_MARK,
  simulatedEarned = 0,
}: {
  grade: CourseGrade;
  label: string;
  targetMark?: number;
  simulatedEarned?: number;
}) {
  const scale = Math.max(grade.totalWeight, 100);
  const pct = (n: number) => `${Math.max(0, (n / scale) * 100)}%`;
  const actualEarned = Math.max(0, grade.earned - simulatedEarned);
  const lost = Math.max(0, grade.gradedWeight - grade.earned);
  return (
    <div className="relative h-2 w-full rounded-full bg-secondary overflow-visible" role="img" aria-label={label}>
      <div className="absolute inset-0 flex rounded-full overflow-hidden">
        <div className={`h-full ${SEGMENTS[0].swatch}`} style={{ width: pct(actualEarned) }} />
        {simulatedEarned > 0 && (
          <div className="h-full bg-sky-500/75" style={{ width: pct(simulatedEarned) }} />
        )}
        <div className={`h-full ${SEGMENTS[1].swatch}`} style={{ width: pct(lost) }} />
        <div className={`h-full ${SEGMENTS[2].swatch}`} style={{ width: pct(grade.hiddenWeight) }} />
      </div>
      <div
        className="absolute -top-1 -bottom-1 w-px bg-foreground/70 transition-[left] duration-150"
        style={{ left: pct(targetMark) }}
        aria-hidden="true"
      />
    </div>
  );
}

// Shared with GradeBar so the legend swatches always match the bar segments.
const SEGMENTS = [
  { key: "grades.legendEarned", swatch: "bg-primary" },
  { key: "grades.legendLost", swatch: "bg-muted-foreground/25" },
  { key: "grades.legendHidden", swatch: "bg-amber-500/30" },
  { key: "grades.legendRemaining", swatch: "bg-secondary ring-1 ring-inset ring-border" },
] as const;

/** Key for the bar colours and the target-mark tick. */
export function GradeLegend({
  className = "",
  targetMark = PASS_MARK,
  showSimulated = false,
}: {
  className?: string;
  targetMark?: number;
  showSimulated?: boolean;
}) {
  const { t, lang } = useTranslation();
  const p1 = phase1Copy(lang);
  return (
    <ul className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground ${className}`} aria-label={t("grades.breakdownTitle")}>
      <li className="inline-flex items-center gap-1.5">
        <span className={`inline-block h-2 w-4 rounded-full ${SEGMENTS[0].swatch}`} aria-hidden="true" />
        {t(SEGMENTS[0].key)}
      </li>
      {showSimulated && (
        <li className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2 w-4 rounded-full bg-sky-500/75" aria-hidden="true" />
          {p1.grades.legendSimulated}
        </li>
      )}
      {SEGMENTS.slice(1).map((s) => (
        <li key={s.key} className="inline-flex items-center gap-1.5">
          <span className={`inline-block h-2 w-4 rounded-full ${s.swatch}`} aria-hidden="true" />
          {t(s.key)}
        </li>
      ))}
      <li className="inline-flex items-center gap-1.5">
        <span className="inline-block h-3 w-px bg-foreground/70" aria-hidden="true" />
        {targetMark === PASS_MARK
          ? t("grades.legendPass", { mark: PASS_MARK })
          : p1.grades.legendTarget(targetMark)}
      </li>
    </ul>
  );
}

/** Compact Home row: one course, its bar and the target outlook. */
export function CourseGradeRow({
  code,
  name,
  grade,
  targetMark = PASS_MARK,
  onOpen,
}: {
  code: string | null;
  name: string;
  grade: CourseGrade;
  targetMark?: number;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const outlook = useOutlook(grade, targetMark);
  const outcome = targetMark === PASS_MARK ? grade.outcome : evaluateCourseTarget(grade, targetMark).outcome;
  const title = code ? `${code} · ${name}` : name;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={t("grades.openCourse", { course: code ?? name })}
      className="w-full text-left px-4 py-3 flex items-center gap-4 hover:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl transition-colors"
    >
      <div className="flex-1 min-w-0 space-y-2">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-sm font-medium truncate" title={title}>{title}</p>
          <p className="text-xs text-muted-foreground tabular-nums shrink-0">
            {t("grades.earned", { earned: fmtPoints(grade.earned), graded: fmtPoints(grade.gradedWeight + grade.hiddenWeight) })}
          </p>
        </div>
        <GradeBar grade={grade} label={outlook} targetMark={targetMark} />
        <p className={`text-xs ${OUTCOME_TONE[outcome]}`}>{outlook}</p>
      </div>
      <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" aria-hidden="true" />
    </button>
  );
}

function itemStatus(item: ItemScore, t: ReturnType<typeof useTranslation>["t"]) {
  if (item.state === "graded") return `${fmtPoints(item.percent!, 2)}%`;
  if (item.state === "hidden") return t("grades.itemHidden");
  return item.placeholder ? t("grades.itemUpcoming") : t("grades.itemPending");
}

function CategoryBlock({
  category,
  whatIfActive,
  overrides,
  onOverrideChange,
  simLabel,
}: {
  category: CategoryScore;
  whatIfActive: boolean;
  overrides: Record<string, number>;
  onOverrideChange: (key: string, value: number | null) => void;
  simLabel: (pct: string) => string;
}) {
  const { t } = useTranslation();
  const graded = category.items.filter((i) => i.state !== "pending").length;
  const filled = category.weight > 0 ? (category.earned / category.weight) * 100 : 0;
  return (
    <section className="rounded-2xl glass-surface p-4" aria-label={`${category.name} ${fmtPoints(category.weight)}%`}>
      <div className="flex items-baseline justify-between gap-3">
        <h4 className="text-sm font-semibold truncate">{category.name}</h4>
        <p className="text-sm tabular-nums shrink-0">
          {t("grades.categoryEarned", { earned: fmtPoints(category.earned), weight: fmtPoints(category.weight) })}
        </p>
      </div>
      <div className="mt-2 h-1.5 rounded-full bg-secondary overflow-hidden" aria-hidden="true">
        <div className="h-full bg-primary transition-[width] duration-150" style={{ width: `${Math.min(100, filled)}%` }} />
      </div>
      {category.items[0]?.placeholder && !whatIfActive ? (
        <p className="mt-1.5 text-xs text-muted-foreground">{t("grades.itemUpcoming")}</p>
      ) : (
        <>
          {!category.items[0]?.placeholder && (
            <p className="mt-1.5 text-xs text-muted-foreground">{t("grades.itemsGraded", { graded, total: category.items.length })}</p>
          )}
          <ul className="mt-3 space-y-2">
            {category.items.map((item) => {
              const overrideKey = `${category.key}:${item.id}`;
              const hasOverride = overrides[overrideKey] !== undefined;
              const canSimulate = whatIfActive && item.state !== "graded";
              const sliderVal = overrides[overrideKey] ?? 70;
              return (
                <li key={item.id} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-3 text-xs">
                    <span className="truncate text-muted-foreground" title={item.name}>{item.name}</span>
                    <span className={`shrink-0 tabular-nums ${
                      item.state === "graded"
                        ? "text-foreground font-medium"
                        : hasOverride
                          ? "text-sky-600 dark:text-sky-400 font-medium"
                          : "text-muted-foreground"
                    }`}>
                      {item.state !== "graded" && hasOverride
                        ? simLabel(fmtPoints(overrides[overrideKey], 0))
                        : itemStatus(item, t)}
                    </span>
                  </div>
                  {canSimulate && (
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={sliderVal}
                        aria-label={`${item.name} What-If %`}
                        onChange={(e) => onOverrideChange(overrideKey, Number(e.target.value))}
                        className="flex-1 h-1.5 accent-sky-500 cursor-pointer"
                      />
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={1}
                        value={hasOverride ? overrides[overrideKey] : ""}
                        placeholder="--"
                        aria-label={`${item.name} %`}
                        onChange={(e) => {
                          const raw = e.target.value.trim();
                          if (!raw) {
                            onOverrideChange(overrideKey, null);
                            return;
                          }
                          const num = Number(raw);
                          if (Number.isFinite(num)) {
                            onOverrideChange(overrideKey, Math.max(0, Math.min(100, num)));
                          }
                        }}
                        className="w-14 h-6 rounded-md border border-border bg-background px-1.5 text-right text-xs tabular-nums text-foreground"
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}

/** Course detail: overall outlook, P/C/D/HD target switcher, What-If simulator, Handbook link, and category breakdown. */
export function GradeBreakdownPanel({
  grade,
  courseCode,
  courseYear,
}: {
  grade: CourseGrade;
  courseCode?: string | null;
  courseYear?: number | null;
}) {
  const { t, lang } = useTranslation();
  const p1 = phase1Copy(lang);
  const [targetBand, setTargetBand] = useState<GradeBand>("P");
  const [whatIfActive, setWhatIfActive] = useState(false);
  const [overrides, setOverrides] = useState<Record<string, number>>({});

  const targetMark = GRADE_BAND_MARKS[targetBand];
  const canSimulate = grade.pendingWeight + grade.hiddenWeight > 0;

  const activeGrade = useMemo(
    () => (whatIfActive ? simulateCourseGrade(grade, overrides, targetMark) : null),
    [grade, overrides, targetMark, whatIfActive],
  );
  const displayGrade = activeGrade ?? grade;
  const simulatedEarned = activeGrade?.simulatedEarned ?? 0;
  const isSimulated = activeGrade?.isSimulated ?? false;

  const outlook = useOutlook(displayGrade, targetMark);
  const displayOutcome = targetMark === PASS_MARK
    ? displayGrade.outcome
    : evaluateCourseTarget(displayGrade, targetMark).outcome;

  const handbookUrl = monashHandbookUnitUrl(courseCode, courseYear);
  const resolvedYear = courseYear && Number.isFinite(courseYear) ? Math.trunc(courseYear) : null;

  if (grade.outcome === "no-data") return null;

  const handleOverrideChange = (key: string, value: number | null) => {
    setOverrides((prev) => {
      const next = { ...prev };
      if (value === null) delete next[key];
      else next[key] = value;
      return next;
    });
  };

  return (
    <div className="rounded-[22px] glass-surface p-5 space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h3 className="text-base font-semibold">{t("grades.breakdownTitle")}</h3>
          <span className="text-xs text-muted-foreground">
            {targetMark === PASS_MARK ? t("grades.passMark", { mark: PASS_MARK }) : p1.grades.targetMarkLabel(targetMark)}
          </span>
          {isSimulated && (
            <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-xs font-medium text-sky-700 dark:text-sky-300 tabular-nums">
              {p1.grades.projectedFinal(fmtPoints(displayGrade.earned), gradeBandForMark(displayGrade.earned))}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <SegmentedControl
            size="sm"
            aria-label={p1.grades.targetLabel}
            value={targetBand}
            onValueChange={(v) => setTargetBand(v as GradeBand)}
            items={BANDS.map((band) => ({
              value: band,
              label: p1.grades.bandLabel(band, GRADE_BAND_MARKS[band]),
            }))}
          />
          {canSimulate && (
            <Button
              type="button"
              variant={whatIfActive ? "default" : "outline"}
              size="sm"
              className="h-7 px-2.5 text-xs gap-1.5"
              aria-pressed={whatIfActive}
              onClick={() => setWhatIfActive((v) => !v)}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              {p1.grades.whatIfToggle}
            </Button>
          )}
          {whatIfActive && Object.keys(overrides).length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs gap-1"
              onClick={() => setOverrides({})}
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              {p1.grades.whatIfReset}
            </Button>
          )}
          {handbookUrl && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2.5 text-xs gap-1.5"
              onClick={() => void openLink(handbookUrl, `${courseCode || "Unit"} Handbook`)}
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              {p1.grades.handbook(resolvedYear)}
            </Button>
          )}
        </div>
      </div>

      {whatIfActive && (
        <p className="text-xs text-sky-700 dark:text-sky-300 bg-sky-500/10 border border-sky-500/20 rounded-lg px-3 py-2">
          {p1.grades.whatIfHint}
        </p>
      )}

      <div className="space-y-2">
        <p className="text-sm text-muted-foreground tabular-nums">
          {t("grades.earned", { earned: fmtPoints(displayGrade.earned), graded: fmtPoints(displayGrade.gradedWeight + displayGrade.hiddenWeight) })}
        </p>
        <GradeBar grade={displayGrade} label={outlook} targetMark={targetMark} simulatedEarned={simulatedEarned} />
        <GradeLegend targetMark={targetMark} showSimulated={isSimulated} />
        <p className={`text-sm ${OUTCOME_TONE[displayOutcome]}`} role="status">{outlook}</p>
        {displayGrade.hiddenWeight > 0 && (
          <p className="text-xs text-muted-foreground">{t("grades.hidden", { hidden: fmtPoints(displayGrade.hiddenWeight) })}</p>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {displayGrade.categories.map((c) => (
          <CategoryBlock
            key={c.key}
            category={c}
            whatIfActive={whatIfActive}
            overrides={overrides}
            onOverrideChange={handleOverrideChange}
            simLabel={p1.grades.simulatedValue}
          />
        ))}
      </div>

      <ul className="text-xs text-muted-foreground space-y-1 list-disc pl-4">
        {!displayGrade.weightsComplete && <li>{t("grades.weightsIncomplete", { total: fmtPoints(displayGrade.totalWeight) })}</li>}
        <li>{t("grades.equalSplit")}</li>
      </ul>
    </div>
  );
}
