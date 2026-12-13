export interface Phase1Copy {
  grades: {
    targetLabel: string;
    bandLabel: (band: string, mark: number) => string;
    targetMarkLabel: (mark: number) => string;
    targetReached: (band: string, mark: number, earned: string) => string;
    targetUnreachable: (mark: number, remaining: string) => string;
    legendTarget: (mark: number) => string;
    legendSimulated: string;
    whatIfToggle: string;
    whatIfReset: string;
    whatIfHint: string;
    projectedFinal: (earned: string, band: string) => string;
    handbook: (year?: number | null) => string;
    simulatedValue: (pct: string) => string;
  };
  wam: {
    openButton: string;
    title: string;
    subtitle: string;
    degreeUg: string;
    degreePg: string;
    ugNote: string;
    pgNote: string;
    wamLabel: string;
    gpaLabel: string;
    creditsLabel: string;
    unitsCounted: (n: number) => string;
    colInclude: string;
    colCode: string;
    colName: string;
    colMark: string;
    colCp: string;
    colWeight: string;
    estimatedBadge: string;
    addUnit: string;
    addCodePlaceholder: string;
    addNamePlaceholder: string;
    reset: string;
    close: string;
    noMarksYet: string;
    levelLabel: (level: number | null, weight: number) => string;
  };
  ics: {
    exportCalendar: string;
    exportExams: string;
    exported: (count: number) => string;
    nothingToExport: string;
    examsOnlyNote: string;
  };
}

const en: Phase1Copy = {
  grades: {
    targetLabel: "Target",
    bandLabel: (band, mark) => `${band} ${mark}`,
    targetMarkLabel: (mark) => `Target ${mark}%`,
    targetReached: (band, mark, earned) => `${band} (${mark}%) secured — ${earned}% already earned.`,
    targetUnreachable: (mark, remaining) => `${mark}% can't be reached from the remaining ${remaining}%.`,
    legendTarget: (mark) => `Target ${mark}%`,
    legendSimulated: "Simulated",
    whatIfToggle: "What-If simulator",
    whatIfReset: "Reset",
    whatIfHint: "Drag sliders on ungraded items to project your final grade.",
    projectedFinal: (earned, band) => `Projected final: ${earned}% (${band})`,
    handbook: (year) => (year ? `Handbook ${year}` : "Handbook"),
    simulatedValue: (pct) => `Sim ${pct}%`,
  },
  wam: {
    openButton: "WAM & GPA",
    title: "Monash WAM & GPA Calculator",
    subtitle: "Calculates Weighted Average Mark and 4.0 GPA across your units.",
    degreeUg: "Undergraduate (L1 = 0.5x)",
    degreePg: "Postgraduate (All = 1.0x)",
    ugNote: "Level 1 units (1xxx) carry 0.5x weight in WAM; GPA weights all units by credit points.",
    pgNote: "All units carry 1.0x weight in postgraduate WAM and GPA.",
    wamLabel: "WAM",
    gpaLabel: "GPA (4.0)",
    creditsLabel: "Counted Credits",
    unitsCounted: (n) => `${n} unit${n === 1 ? "" : "s"}`,
    colInclude: "Include",
    colCode: "Code",
    colName: "Unit",
    colMark: "Mark",
    colCp: "CP",
    colWeight: "WAM Wt",
    estimatedBadge: "est.",
    addUnit: "Add unit",
    addCodePlaceholder: "e.g. FIT2004",
    addNamePlaceholder: "Unit name (optional)",
    reset: "Reset overrides",
    close: "Close",
    noMarksYet: "Enter marks or sync graded units to calculate WAM & GPA.",
    levelLabel: (level, weight) => (level != null ? `L${level} (${weight}x)` : `${weight}x`),
  },
  ics: {
    exportCalendar: "Export .ics",
    exportExams: "Export .ics",
    exported: (count) => `Exported ${count} event${count === 1 ? "" : "s"} to .ics`,
    nothingToExport: "No dated events to export.",
    examsOnlyNote: "Includes exams, quizzes and assignments",
  },
};

const zh: Phase1Copy = {
  grades: {
    targetLabel: "目标档位",
    bandLabel: (band, mark) => `${band} ${mark}`,
    targetMarkLabel: (mark) => `目标线 ${mark}%`,
    targetReached: (band, mark, earned) => `已稳过 ${band}（${mark}%），当前已得 ${earned}%。`,
    targetUnreachable: (mark, remaining) => `剩余 ${remaining}% 全拿满也达不到 ${mark}%。`,
    legendTarget: (mark) => `目标线 ${mark}%`,
    legendSimulated: "模拟预估",
    whatIfToggle: "What-If 模拟器",
    whatIfReset: "重置",
    whatIfHint: "拖动未出分项目的滑块，实时预估期末总评与等级。",
    projectedFinal: (earned, band) => `预估总评：${earned}%（${band}）`,
    handbook: (year) => (year ? `Handbook ${year}` : "Handbook"),
    simulatedValue: (pct) => `模拟 ${pct}%`,
  },
  wam: {
    openButton: "WAM / GPA 计算器",
    title: "Monash WAM 与 GPA 计算器",
    subtitle: "基于本地课程与手填预估分计算加权均分（WAM）与 4.0 绩点。",
    degreeUg: "本科（Level 1 计 0.5x）",
    degreePg: "研究生（全部计 1.0x）",
    ugNote: "Monash 本科 WAM 中 1xxx 课程权重减半（0.5x）；GPA 按学分直接加权。",
    pgNote: "研究生阶段所有课程在 WAM 与 GPA 中均为 1.0x 权重。",
    wamLabel: "WAM",
    gpaLabel: "GPA (4.0)",
    creditsLabel: "计入学分",
    unitsCounted: (n) => `${n} 门课程`,
    colInclude: "计入",
    colCode: "代码",
    colName: "课程名称",
    colMark: "分数",
    colCp: "学分",
    colWeight: "WAM 权重",
    estimatedBadge: "预估",
    addUnit: "添加课程",
    addCodePlaceholder: "如 FIT2004",
    addNamePlaceholder: "课程名称（可选）",
    reset: "重置修改",
    close: "关闭",
    noMarksYet: "填入成绩或同步已出分课程后即可计算 WAM 与 GPA。",
    levelLabel: (level, weight) => (level != null ? `L${level} (${weight}x)` : `${weight}x`),
  },
  ics: {
    exportCalendar: "导出 .ics",
    exportExams: "导出 .ics",
    exported: (count) => `已导出 ${count} 条日程到 .ics 文件`,
    nothingToExport: "当前没有可导出的带日期日程。",
    examsOnlyNote: "包含考试、测验与作业 DDL",
  },
};

const ja: Phase1Copy = {
  grades: {
    targetLabel: "目標",
    bandLabel: (band, mark) => `${band} ${mark}`,
    targetMarkLabel: (mark) => `目標ライン ${mark}%`,
    targetReached: (band, mark, earned) => `${band}（${mark}%）達成済み — すでに ${earned}% を獲得しています。`,
    targetUnreachable: (mark, remaining) => `残り ${remaining}% をすべて取っても ${mark}% に届きません。`,
    legendTarget: (mark) => `目標ライン ${mark}%`,
    legendSimulated: "シミュレーション",
    whatIfToggle: "What-If シミュレータ",
    whatIfReset: "リセット",
    whatIfHint: "未採点項目のスライダーを動かして最終成績を予測できます。",
    projectedFinal: (earned, band) => `予測最終成績: ${earned}% (${band})`,
    handbook: (year) => (year ? `Handbook ${year}` : "Handbook"),
    simulatedValue: (pct) => `予測 ${pct}%`,
  },
  wam: {
    openButton: "WAM & GPA",
    title: "Monash WAM・GPA 計算ツール",
    subtitle: "科目の成績から加重平均点（WAM）と 4.0 GPA を試算します。",
    degreeUg: "学部 (L1 = 0.5x)",
    degreePg: "大学院 (すべて 1.0x)",
    ugNote: "学部 WAM では Level 1 (1xxx) 科目の重みが 0.5x になります。GPA は単位数で加重します。",
    pgNote: "大学院ではすべての科目が WAM・GPA ともに 1.0x です。",
    wamLabel: "WAM",
    gpaLabel: "GPA (4.0)",
    creditsLabel: "集計単位",
    unitsCounted: (n) => `${n} 科目`,
    colInclude: "対象",
    colCode: "コード",
    colName: "科目名",
    colMark: "点数",
    colCp: "単位",
    colWeight: "WAM 重み",
    estimatedBadge: "概算",
    addUnit: "科目を追加",
    addCodePlaceholder: "例: FIT2004",
    addNamePlaceholder: "科目名（任意）",
    reset: "リセット",
    close: "閉じる",
    noMarksYet: "点数を入力するか採点済み科目を同期すると計算されます。",
    levelLabel: (level, weight) => (level != null ? `L${level} (${weight}x)` : `${weight}x`),
  },
  ics: {
    exportCalendar: ".ics 出力",
    exportExams: ".ics 出力",
    exported: (count) => `${count} 件の予定を .ics に書き出しました`,
    nothingToExport: "書き出せる日付付きの予定がありません。",
    examsOnlyNote: "試験・小テスト・課題の締切を含みます",
  },
};

const ko: Phase1Copy = {
  grades: {
    targetLabel: "목표",
    bandLabel: (band, mark) => `${band} ${mark}`,
    targetMarkLabel: (mark) => `목표선 ${mark}%`,
    targetReached: (band, mark, earned) => `${band}(${mark}%) 달성 — 이미 ${earned}%를 획득했습니다.`,
    targetUnreachable: (mark, remaining) => `남은 ${remaining}%를 모두 받아도 ${mark}%에 도달할 수 없습니다.`,
    legendTarget: (mark) => `목표선 ${mark}%`,
    legendSimulated: "시뮬레이션",
    whatIfToggle: "What-If 시뮬레이터",
    whatIfReset: "초기화",
    whatIfHint: "미채점 항목의 슬라이더를 조절해 최종 성적을 예측해 보세요.",
    projectedFinal: (earned, band) => `예상 최종 성적: ${earned}% (${band})`,
    handbook: (year) => (year ? `Handbook ${year}` : "Handbook"),
    simulatedValue: (pct) => `예상 ${pct}%`,
  },
  wam: {
    openButton: "WAM & GPA",
    title: "Monash WAM · GPA 계산기",
    subtitle: "과목 성적을 바탕으로 가중 평균 점수(WAM)와 4.0 GPA를 계산합니다.",
    degreeUg: "학부 (L1 = 0.5x)",
    degreePg: "대학원 (전체 = 1.0x)",
    ugNote: "학부 WAM에서는 Level 1(1xxx) 과목 가중치가 0.5x이며, GPA는 학점 기준으로 계산됩니다.",
    pgNote: "대학원 과정은 모든 과목이 WAM과 GPA 모두 1.0x입니다.",
    wamLabel: "WAM",
    gpaLabel: "GPA (4.0)",
    creditsLabel: "반영 학점",
    unitsCounted: (n) => `${n}개 과목`,
    colInclude: "포함",
    colCode: "코드",
    colName: "과목명",
    colMark: "점수",
    colCp: "학점",
    colWeight: "WAM 가중치",
    estimatedBadge: "추정",
    addUnit: "과목 추가",
    addCodePlaceholder: "예: FIT2004",
    addNamePlaceholder: "과목명 (선택)",
    reset: "초기화",
    close: "닫기",
    noMarksYet: "점수를 입력하거나 채점된 과목을 동기화하면 계산됩니다.",
    levelLabel: (level, weight) => (level != null ? `L${level} (${weight}x)` : `${weight}x`),
  },
  ics: {
    exportCalendar: ".ics 내보내기",
    exportExams: ".ics 내보내기",
    exported: (count) => `일정 ${count}건을 .ics 파일로 내보냈습니다`,
    nothingToExport: "내보낼 날짜가 있는 일정이 없습니다.",
    examsOnlyNote: "시험, 퀴즈 및 과제 마감일 포함",
  },
};

export const phase1Copy = (language: string): Phase1Copy => ({ zh, ja, ko, en }[language] ?? en);
