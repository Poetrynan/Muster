import type { Assignment } from "../services/api";

/** Monash overall pass mark. Unit hurdles are not modelled (shown as a note instead). */
export const PASS_MARK = 50;

export type ItemState = "graded" | "hidden" | "pending";

export interface ItemScore {
  id: number;
  name: string;
  /** Share of the final mark (category weight split equally across its items). */
  share: number;
  /** 0–100 when a score could be read. */
  percent: number | null;
  state: ItemState;
  grade?: string;
  /** Stand-in for a category whose items aren't published yet (typically the exam). */
  placeholder?: boolean;
}

export interface CategoryScore {
  key: string;
  name: string;
  weight: number;
  items: ItemScore[];
  /** Final-mark points earned in this category. */
  earned: number;
  gradedWeight: number;
  pendingWeight: number;
  hiddenWeight: number;
}

export type Outcome = "passed" | "on-track" | "at-risk" | "unreachable" | "not-started" | "no-data";

export interface CourseGrade {
  categories: CategoryScore[];
  totalWeight: number;
  earned: number;
  gradedWeight: number;
  pendingWeight: number;
  hiddenWeight: number;
  /** Points still needed for the pass mark (0 when already passed). */
  needed: number;
  /** Average % needed on the still-pending weight, when meaningful. */
  requiredAverage: number | null;
  outcome: Outcome;
  /** Category weights add up to ~100%. */
  weightsComplete: boolean;
}

/**
 * Read a grade string as a percentage. Handles "80.25 / 100", "11.00 out of 13.00",
 * "85%", and a bare score with the gradebook maximum. Letter grades return null.
 */
export function parseScorePercent(grade: string | undefined, max?: number): number | null {
  const g = (grade ?? "").replace(/,/g, "").trim();
  if (!g || g === "-" || g === "–") return null;
  const ratio = g.match(/(-?\d+(?:\.\d+)?)\s*(?:\/|out of)\s*(\d+(?:\.\d+)?)/i);
  if (ratio) {
    const total = Number(ratio[2]);
    return total > 0 ? Math.max(0, (Number(ratio[1]) / total) * 100) : null;
  }
  const pct = g.match(/(-?\d+(?:\.\d+)?)\s*%/);
  if (pct) return Math.max(0, Number(pct[1]));
  const bare = g.match(/^(-?\d+(?:\.\d+)?)$/);
  if (bare && max && max > 0) return Math.max(0, (Number(bare[1]) / max) * 100);
  return null;
}

/** Rows synced before `isCategory` existed: a widget page has "1. Quiz / Test"-style rows. */
const looksLikeWidget = (rows: Assignment[]) => rows.some((a) => a.isCategory || (!a.url && /^\d+\.\s/.test(a.name)));

/**
 * On widget pages every linkless row is a category: the parser only keeps items that
 * carry an activity link. This also catches unnumbered, unweighted rows such as
 * FIT5122's "Supplementary assessment", which would otherwise join the previous category.
 */
function isCategoryRow(a: Assignment, widget: boolean): boolean {
  return a.isCategory ?? (widget && !a.url);
}

/** Weight written in an item's own name: "Final Thesis Paper (80%)", "Too Many Chefs (Weight: 32%)". */
function statedWeight(name: string): number | null {
  const m = name.match(/\((?:weight(?:ing)?\s*:?\s*)?(\d+(?:\.\d+)?)\s*%\)/i);
  return m ? Number(m[1]) : null;
}

export function isNonCountingAssessment(a: Assignment): boolean {
  const weight = statedWeight(a.name);
  if (weight != null) return weight === 0;
  // FIT5222 lists this practice activity under the weighted Project heading.
  // The widget copies that heading's weight onto the practice activity as well.
  return a.weight === 0 || /^flatland\s+challenge\s+warm[\s-]*up$/i.test(a.name.trim());
}

/**
 * Split a category's weight across its items: an item that states its own weight in its
 * name keeps it, and the rest is shared equally by the others. Inconsistent data (stated
 * weights exceeding the category) falls back to an equal split.
 */
function shares(items: Assignment[], weight: number): number[] {
  const stated = items.map((a) => statedWeight(a.name));
  const statedTotal = stated.reduce<number>((t, w) => t + (w ?? 0), 0);
  const unstated = stated.filter((w) => w == null).length;
  if (statedTotal === 0 || statedTotal > weight + 0.01) return items.map(() => weight / items.length);
  const rest = unstated > 0 ? (weight - statedTotal) / unstated : 0;
  return stated.map((w) => w ?? rest);
}

const keyOf = (a: Assignment) => (a.categoryId != null ? `id:${a.categoryId}` : `name:${(a.category ?? "").toLowerCase()}`);

function scoreItem(a: Assignment, share: number): ItemScore {
  const percent = parseScorePercent(a.grade, a.gradeMax);
  const state: ItemState = percent != null ? "graded" : a.status === "graded" ? "hidden" : "pending";
  return { id: a.id, name: a.name, share, percent, state, grade: a.grade };
}

function category(key: string, name: string, weight: number, items: ItemScore[]): CategoryScore {
  const sum = (s: ItemState) => items.filter((i) => i.state === s).reduce((t, i) => t + i.share, 0);
  const earned = items.reduce((t, i) => t + (i.percent != null ? (i.share * i.percent) / 100 : 0), 0);
  return { key, name, weight, items, earned, gradedWeight: sum("graded"), pendingWeight: sum("pending"), hiddenWeight: sum("hidden") };
}

/** Build the per-category breakdown and pass outlook for one course's assessments. */
export function buildCourseGrade(assessments: Assignment[]): CourseGrade {
  const widget = looksLikeWidget(assessments);
  const isCat = (a: Assignment) => isCategoryRow(a, widget);
  const cats = assessments.filter(isCat);
  const categories: CategoryScore[] = [];

  if (cats.length > 0) {
    // Owner of each item: its categoryId (synced by v0.4+), else the nearest preceding
    // category row — the widget lists each category's items right after it. Names alone
    // can't be used: FIT5201 has two "Artefact" rows, FIT5222 two "Project" rows.
    const catKey = new Map<Assignment, string>();
    const owner = new Map<Assignment, string>();
    let current: string | undefined;
    assessments.forEach((a, i) => {
      if (isCat(a)) {
        current = a.categoryId != null ? `id:${a.categoryId}` : `row:${i}`;
        catKey.set(a, current);
      } else {
        owner.set(a, a.categoryId != null ? `id:${a.categoryId}` : current ?? keyOf(a));
      }
    });
    // Widget pages: allocate the category weight only among assessments that count.
    for (const cat of cats) {
      const weight = cat.categoryWeight ?? cat.weight ?? 0;
      if (!(weight > 0)) continue; // e.g. "Supplementary assessment"
      const key = catKey.get(cat)!;
      const children = assessments.filter((a) => owner.get(a) === key && !isNonCountingAssessment(a));
      const split = shares(children, weight);
      const items = children.length
        ? children.map((a, i) => scoreItem(a, split[i]))
        // Not yet published (typically the final exam): the whole category is still to come.
        : [{ id: cat.id, name: cat.name, share: weight, percent: null, state: "pending" as const, placeholder: true }];
      categories.push(category(key, (cat.category ?? cat.name).trim(), weight, items));
    }
  } else {
    // Older templates: each item carries its own weight; group by category heading for display.
    const groups = new Map<string, Assignment[]>();
    for (const a of assessments) {
      if (!(a.weight && a.weight > 0) || isNonCountingAssessment(a)) continue;
      const name = a.category?.trim() || "Other";
      groups.set(name, [...(groups.get(name) ?? []), a]);
    }
    for (const [name, list] of groups) {
      const items = list.map((a) => scoreItem(a, a.weight!));
      categories.push(category(`name:${name.toLowerCase()}`, name, items.reduce((t, i) => t + i.share, 0), items));
    }
  }

  // Some pages carry several assessment structures — the Master thesis lists five sets of
  // the same three categories (500% in total) but only one set holds items. Over 100%,
  // keep the categories that actually hold items (an empty exam category in a page that
  // sums to 100% is kept as "still to come").
  if (categories.reduce((t, c) => t + c.weight, 0) > 100.5) {
    const populated = categories.filter((c) => !c.items[0]?.placeholder);
    if (populated.length) categories.splice(0, categories.length, ...populated);
  }

  const total = (f: (c: CategoryScore) => number) => categories.reduce((t, c) => t + f(c), 0);
  const totalWeight = total((c) => c.weight);
  const earned = total((c) => c.earned);
  const gradedWeight = total((c) => c.gradedWeight);
  const pendingWeight = total((c) => c.pendingWeight);
  const hiddenWeight = total((c) => c.hiddenWeight);
  const needed = Math.max(0, PASS_MARK - earned);
  const requiredAverage = needed > 0 && pendingWeight > 0 ? (needed / pendingWeight) * 100 : null;

  let outcome: Outcome;
  if (totalWeight <= 0) outcome = "no-data";
  else if (earned >= PASS_MARK) outcome = "passed";
  else if (earned + pendingWeight + hiddenWeight < PASS_MARK) outcome = "unreachable";
  else if (gradedWeight <= 0) outcome = "not-started";
  else if (requiredAverage != null && requiredAverage > PASS_MARK) outcome = "at-risk";
  else outcome = "on-track";

  return {
    categories, totalWeight, earned, gradedWeight, pendingWeight, hiddenWeight, needed, requiredAverage, outcome,
    weightsComplete: Math.abs(totalWeight - 100) < 0.5,
  };
}

export type GradeBand = "P" | "C" | "D" | "HD";

export const GRADE_BAND_MARKS: Record<GradeBand, number> = {
  P: 50,
  C: 60,
  D: 70,
  HD: 80,
};

export function gradeBandForMark(mark: number): "N" | GradeBand {
  if (mark >= 80) return "HD";
  if (mark >= 70) return "D";
  if (mark >= 60) return "C";
  if (mark >= 50) return "P";
  return "N";
}

export function evaluateCourseTarget(
  grade: Pick<CourseGrade, "totalWeight" | "earned" | "gradedWeight" | "pendingWeight" | "hiddenWeight">,
  targetMark: number = PASS_MARK,
): { targetMark: number; needed: number; requiredAverage: number | null; outcome: Outcome } {
  const needed = Math.max(0, targetMark - grade.earned);
  const requiredAverage = needed > 0 && grade.pendingWeight > 0 ? (needed / grade.pendingWeight) * 100 : null;

  let outcome: Outcome;
  if (grade.totalWeight <= 0) outcome = "no-data";
  else if (grade.earned >= targetMark) outcome = "passed";
  else if (grade.earned + grade.pendingWeight + grade.hiddenWeight < targetMark - 1e-6) outcome = "unreachable";
  else if (grade.gradedWeight <= 0) outcome = "not-started";
  else if (requiredAverage != null && requiredAverage > targetMark) outcome = "at-risk";
  else outcome = "on-track";

  return { targetMark, needed, requiredAverage, outcome };
}

export interface SimulatedCourseGrade extends CourseGrade {
  simulatedEarned: number;
  simulatedWeight: number;
  isSimulated: boolean;
  targetMark: number;
}

/**
 * Apply hypothetical scores (`0–100`) to pending or hidden items without mutating graded items.
 * Override keys use `${category.key}:${item.id}`.
 */
export function simulateCourseGrade(
  grade: CourseGrade,
  overrides: Record<string, number>,
  targetMark: number = PASS_MARK,
): SimulatedCourseGrade {
  let actualEarned = 0;
  let actualGradedWeight = 0;
  let simulatedEarned = 0;
  let simulatedWeight = 0;
  let pendingWeight = 0;
  let hiddenWeight = 0;

  const categories: CategoryScore[] = grade.categories.map((cat) => {
    let catEarned = 0;
    let catGradedWeight = 0;
    let catPendingWeight = 0;
    let catHiddenWeight = 0;

    const items = cat.items.map((item) => {
      if (item.state === "graded" && item.percent != null) {
        const pts = (item.share * item.percent) / 100;
        actualEarned += pts;
        actualGradedWeight += item.share;
        catEarned += pts;
        catGradedWeight += item.share;
        return item;
      }

      const rawOverride = overrides[`${cat.key}:${item.id}`];
      if (rawOverride !== undefined && Number.isFinite(rawOverride)) {
        const pct = Math.max(0, Math.min(100, rawOverride));
        const pts = (item.share * pct) / 100;
        simulatedEarned += pts;
        simulatedWeight += item.share;
        catEarned += pts;
        catGradedWeight += item.share;
        return { ...item, percent: pct };
      }

      if (item.state === "hidden") {
        hiddenWeight += item.share;
        catHiddenWeight += item.share;
      } else {
        pendingWeight += item.share;
        catPendingWeight += item.share;
      }
      return item;
    });

    return {
      ...cat,
      items,
      earned: catEarned,
      gradedWeight: catGradedWeight,
      pendingWeight: catPendingWeight,
      hiddenWeight: catHiddenWeight,
    };
  });

  const earned = actualEarned + simulatedEarned;
  const gradedWeight = actualGradedWeight + simulatedWeight;
  const targetEval = evaluateCourseTarget(
    { totalWeight: grade.totalWeight, earned, gradedWeight, pendingWeight, hiddenWeight },
    targetMark,
  );

  return {
    ...grade,
    categories,
    earned,
    gradedWeight,
    pendingWeight,
    hiddenWeight,
    needed: targetEval.needed,
    requiredAverage: targetEval.requiredAverage,
    outcome: targetEval.outcome,
    simulatedEarned,
    simulatedWeight,
    isSimulated: simulatedWeight > 0,
    targetMark,
  };
}

/** Round for display without adding trailing zeroes. */
export const fmtPoints = (n: number, digits = 1) => {
  const scale = 10 ** digits;
  return String(Math.round(n * scale) / scale);
};
