import { useMemo, useState } from "react";
import { Checkbox, Input as GlisseInput, SegmentedControl, Select } from "glisse";
import { ExternalLink, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useAppStore } from "../stores/useAppStore";
import { useTranslation } from "../i18n/useTranslation";
import { monashHandbookUnitUrl, openLink } from "../lib/monashLinks";
import { phase1Copy } from "../lib/phase1Copy";
import {
  buildWamUnits,
  calculateMonashWamGpa,
  inferDefaultDegreeLevel,
  inferUnitLevel,
  wamLevelWeight,
  type DegreeLevel,
  type WamUnitEntry,
} from "../lib/wamCalculator";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader } from "./ui/dialog";

interface WamCalculatorDialogProps {
  open: boolean;
  onClose: () => void;
}

const CP_OPTIONS = [6, 12, 18, 24];

/** "Undergraduate (L1 = 0.5x)" -> "Undergraduate"; keeps every locale single-line. */
const shortLevelLabel = (label: string) => label.split(/\s*[（(]/)[0].trim();

export function WamCalculatorDialog({ open, onClose }: WamCalculatorDialogProps) {
  const { lang } = useTranslation();
  const p1 = phase1Copy(lang);
  const { courses, gradeOverview, assignments, wamConfig, setWamConfig, resetWamConfig } = useAppStore();

  const [newCode, setNewCode] = useState("");
  const [newName, setNewName] = useState("");
  const [newMark, setNewMark] = useState("");
  const [newCp, setNewCp] = useState(6);

  const defaultDegreeLevel = useMemo(() => inferDefaultDegreeLevel(courses), [courses]);
  const degreeLevel: DegreeLevel = wamConfig.degreeLevel ?? defaultDegreeLevel;

  const entries = useMemo(
    () => buildWamUnits(courses, gradeOverview, assignments, wamConfig.overrides, wamConfig.customUnits),
    [courses, gradeOverview, assignments, wamConfig.overrides, wamConfig.customUnits],
  );

  const result = useMemo(() => calculateMonashWamGpa(entries, degreeLevel), [entries, degreeLevel]);

  const updateOverride = (key: string, patch: { mark?: number | null; creditPoints?: number; included?: boolean }) => {
    const prev = wamConfig.overrides[key] ?? {};
    setWamConfig({
      overrides: {
        ...wamConfig.overrides,
        [key]: { ...prev, ...patch },
      },
    });
  };

  const handleAddUnit = () => {
    const code = newCode.trim().toUpperCase();
    if (!code) return;
    const parsedMark = newMark.trim() === "" ? null : Number(newMark);
    const validMark = parsedMark !== null && Number.isFinite(parsedMark) ? Math.max(0, Math.min(100, parsedMark)) : null;
    const custom: WamUnitEntry = {
      key: `custom:${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      code,
      name: newName.trim() || code,
      level: inferUnitLevel(code),
      creditPoints: newCp,
      mark: validMark,
      included: validMark !== null,
      source: "manual",
      isCustom: true,
    };
    setWamConfig({ customUnits: [...wamConfig.customUnits, custom] });
    setNewCode("");
    setNewName("");
    setNewMark("");
    setNewCp(6);
  };

  const removeCustomUnit = (key: string) => {
    const nextOverrides = { ...wamConfig.overrides };
    delete nextOverrides[key];
    setWamConfig({
      customUnits: wamConfig.customUnits.filter((u) => u.key !== key),
      overrides: nextOverrides,
    });
  };

  return (
    <Dialog open={open} onClose={onClose} className="max-w-3xl">
      <DialogHeader title={p1.wam.title} description={p1.wam.subtitle} onClose={onClose} />

      <DialogContent>
        <div className="space-y-4">
          {/* Summary cards + degree toggle */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl glass-surface p-3.5">
              <p className="text-xs text-muted-foreground">{p1.wam.wamLabel}</p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold tabular-nums">
                  {result.wam != null ? result.wam.toFixed(2) : "--"}
                </span>
                {result.band && (
                  <span className="rounded-md bg-primary/12 px-1.5 py-0.5 text-xs font-semibold text-primary">
                    {result.band}
                  </span>
                )}
              </div>
            </div>
            <div className="rounded-2xl glass-surface p-3.5">
              <p className="text-xs text-muted-foreground">{p1.wam.gpaLabel}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">
                {result.gpa != null ? result.gpa.toFixed(2) : "--"}
              </p>
            </div>
            <div className="rounded-2xl glass-surface p-3.5">
              <p className="text-xs text-muted-foreground">{p1.wam.creditsLabel}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">
                {result.totalCreditPoints}
                <span className="ml-2 text-xs font-normal text-muted-foreground">
                  {p1.wam.unitsCounted(result.countedUnits)}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 flex-wrap">
            <SegmentedControl
              size="md"
              aria-label={p1.wam.title}
              value={degreeLevel}
              onValueChange={(v) => setWamConfig({ degreeLevel: v as DegreeLevel })}
              items={[
                { value: "undergraduate", label: shortLevelLabel(p1.wam.degreeUg) },
                { value: "postgraduate", label: shortLevelLabel(p1.wam.degreePg) },
              ]}
            />
            <p className="text-xs text-muted-foreground">
              {degreeLevel === "undergraduate" ? p1.wam.ugNote : p1.wam.pgNote}
            </p>
          </div>

          {/* Unit list */}
          <div className="max-h-[38vh] overflow-x-auto overflow-y-auto rounded-2xl glass-surface">
            <table className="w-full min-w-[680px] text-xs">
              <thead className="wam-table-head text-muted-foreground sticky top-0 z-10">
                <tr>
                  <th className="py-2 px-2.5 text-center font-medium">{p1.wam.colInclude}</th>
                  <th className="py-2 px-2.5 text-left font-medium">{p1.wam.colCode}</th>
                  <th className="py-2 px-2.5 text-left font-medium">{p1.wam.colName}</th>
                  <th className="py-2 px-2.5 text-right font-medium">{p1.wam.colMark}</th>
                  <th className="py-2 px-2.5 text-center font-medium">{p1.wam.colCp}</th>
                  <th className="py-2 px-2.5 text-right font-medium">{p1.wam.colWeight}</th>
                  <th className="py-2 px-2 text-right font-medium" aria-label="Actions" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {entries.map((unit) => {
                  const wt = wamLevelWeight(unit.level, degreeLevel);
                  const handbook = monashHandbookUnitUrl(unit.code || unit.name);
                  return (
                    <tr key={unit.key} className={unit.included ? "" : "opacity-55"}>
                      <td className="py-2 px-2.5 text-center">
                        <Checkbox
                          checked={unit.included}
                          aria-label={`${p1.wam.colInclude} ${unit.code}`}
                          onCheckedChange={(checked) => updateOverride(unit.key, { included: checked })}
                        />
                      </td>
                      <td className="py-2 px-2.5 font-mono font-semibold whitespace-nowrap">{unit.code}</td>
                      <td className="py-2 px-2.5 max-w-[14rem]">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="truncate" title={unit.name}>{unit.name}</span>
                          {unit.source === "estimated" && (
                            <span className="shrink-0 rounded bg-amber-500/15 px-1 py-0.5 text-[10px] text-amber-700 dark:text-amber-300">
                              {p1.wam.estimatedBadge}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2 px-2.5 text-right">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step={0.5}
                          value={unit.mark ?? ""}
                          placeholder="--"
                          aria-label={`${unit.code} ${p1.wam.colMark}`}
                          onChange={(e) => {
                            const raw = e.target.value.trim();
                            if (!raw) {
                              updateOverride(unit.key, { mark: null, included: false });
                              return;
                            }
                            const val = Number(raw);
                            if (Number.isFinite(val)) {
                              updateOverride(unit.key, {
                                mark: Math.max(0, Math.min(100, val)),
                                included: true,
                              });
                            }
                          }}
                          className="w-16 h-7 rounded-md border border-border bg-background px-1.5 text-right tabular-nums text-foreground"
                        />
                      </td>
                      <td className="py-2 px-2.5 text-center">
                        <select
                          value={unit.creditPoints}
                          aria-label={`${unit.code} ${p1.wam.colCp}`}
                          onChange={(e) => updateOverride(unit.key, { creditPoints: Number(e.target.value) })}
                          className="h-7 rounded-md border border-border bg-background px-1.5 text-xs tabular-nums text-foreground"
                        >
                          {CP_OPTIONS.map((cp) => (
                            <option key={cp} value={cp}>{cp}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 px-2.5 text-right tabular-nums text-muted-foreground whitespace-nowrap">
                        {p1.wam.levelLabel(unit.level, wt)}
                      </td>
                      <td className="py-2 px-2 text-right whitespace-nowrap">
                        {handbook && (
                          <button
                            type="button"
                            onClick={() => void openLink(handbook, `${unit.code} Handbook`)}
                            title={p1.grades.handbook()}
                            className="p-1 text-muted-foreground hover:text-primary"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {unit.isCustom && (
                          <button
                            type="button"
                            onClick={() => removeCustomUnit(unit.key)}
                            aria-label={`Remove ${unit.code}`}
                            className="p-1 text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {result.countedUnits === 0 && (
            <p className="text-xs text-muted-foreground">{p1.wam.noMarksYet}</p>
          )}

          {/* Add manual/historical unit */}
          <div className="grid grid-cols-1 sm:grid-cols-[110px_1fr_84px_86px_auto] gap-2 items-center pt-1">
            <GlisseInput
              size="sm"
              aria-label={p1.wam.addCodePlaceholder}
              value={newCode}
              onValueChange={setNewCode}
              placeholder={p1.wam.addCodePlaceholder}
              className="w-32 font-mono"
            />
            <GlisseInput
              size="sm"
              aria-label={p1.wam.addNamePlaceholder}
              value={newName}
              onValueChange={setNewName}
              placeholder={p1.wam.addNamePlaceholder}
              className="flex-1 min-w-[10rem]"
            />
            <GlisseInput
              size="sm"
              type="number"
              min={0}
              max={100}
              aria-label={p1.wam.colMark}
              value={newMark}
              onValueChange={setNewMark}
              placeholder={p1.wam.colMark}
              className="w-20 tabular-nums"
            />
            <Select
              size="sm"
              aria-label={p1.wam.colCp}
              value={String(newCp)}
              onValueChange={(v) => setNewCp(Number(v))}
              items={CP_OPTIONS.map((cp) => ({ value: String(cp), label: `${cp} CP` }))}
            />
            <Button type="button" size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={handleAddUnit}>
              <Plus className="w-3.5 h-3.5" />
              {p1.wam.addUnit}
            </Button>
          </div>
        </div>
      </DialogContent>

      <DialogFooter>
        <Button type="button" variant="ghost" size="sm" className="gap-1.5 mr-auto" onClick={resetWamConfig}>
          <RotateCcw className="w-3.5 h-3.5" />
          {p1.wam.reset}
        </Button>
        <Button type="button" size="sm" onClick={onClose}>
          {p1.wam.close}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
