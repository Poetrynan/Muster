export interface Phase2Copy {
  search: {
    localDocsTitle: (n: number) => string;
    searchingLocal: string;
    pageBadge: (page: number) => string;
    revealFolder: string;
    shortcutHint: string;
  };
  aiSetup: {
    presetsTitle: string;
    presetsDesc: string;
    ollamaTitle: string;
    ollamaDesc: string;
    detectModels: string;
    detecting: string;
    noOllamaFound: string;
    modelsFound: (n: number) => string;
    ollamaFilled: (model: string) => string;
    usageTitle: string;
    usageDesc: string;
    usageCalls: string;
    usageTokens: string;
    usageCost: string;
    usageFreeLocal: string;
    usageReset: string;
    freeTag: string;
    localTag: string;
  };
}

const en: Phase2Copy = {
  search: {
    localDocsTitle: (n) => `Downloaded Slides & Notes · Page Matches (${n})`,
    searchingLocal: "Searching downloaded PDFs & slides…",
    pageBadge: (page) => `p. ${page}`,
    revealFolder: "Show in folder",
    shortcutHint: "Ctrl K",
  },
  aiSetup: {
    presetsTitle: "Quick provider presets",
    presetsDesc: "Pick a provider or run locally with Ollama — click to fill Base URL & model.",
    ollamaTitle: "Local Ollama (Free & Offline)",
    ollamaDesc: "Run open models on your own device with zero API cost.",
    detectModels: "Detect Local Models",
    detecting: "Checking Ollama…",
    noOllamaFound: "No running Ollama server found at 127.0.0.1:11434.",
    modelsFound: (n) => `Detected ${n} local model${n === 1 ? "" : "s"} — click one to use:`,
    ollamaFilled: (model) => `Selected local Ollama model: ${model}`,
    usageTitle: "This Month's Local AI Usage",
    usageDesc: "Estimated locally on this device from your API requests.",
    usageCalls: "Requests",
    usageTokens: "Est. Tokens",
    usageCost: "Est. Cost",
    usageFreeLocal: "$0.00 (Local / Free)",
    usageReset: "Reset stats",
    freeTag: "Free tier",
    localTag: "Local",
  },
};

const zh: Phase2Copy = {
  search: {
    localDocsTitle: (n) => `本地已下载课件 · 页码精确命中 (${n})`,
    searchingLocal: "正在检索本地 PDF / PPTX / 笔记…",
    pageBadge: (page) => `第 ${page} 页`,
    revealFolder: "在文件夹中显示",
    shortcutHint: "Ctrl K",
  },
  aiSetup: {
    presetsTitle: "主流模型一键预设",
    presetsDesc: "选择常用服务商或本地 Ollama，一键填入地址与默认模型。",
    ollamaTitle: "本地 Ollama（免费离线）",
    ollamaDesc: "在本机运行开源模型，无需联网与 API 费用。",
    detectModels: "检测本地模型",
    detecting: "正在检测 Ollama…",
    noOllamaFound: "未检测到本机 127.0.0.1:11434 上的 Ollama 服务。",
    modelsFound: (n) => `检测到 ${n} 个本地模型，点击即可选用：`,
    ollamaFilled: (model) => `已切换为本地 Ollama 模型：${model}`,
    usageTitle: "本月本地 AI 用量统计",
    usageDesc: "仅在本机根据请求字符估算，帮你掌握 Token 与费用消耗。",
    usageCalls: "调用次数",
    usageTokens: "估算 Token",
    usageCost: "估算费用",
    usageFreeLocal: "$0.00（本地 / 免费）",
    usageReset: "清零统计",
    freeTag: "免费额度",
    localTag: "本机离线",
  },
};

const ja: Phase2Copy = {
  search: {
    localDocsTitle: (n) => `ダウンロード済み資料 · ページ一致 (${n})`,
    searchingLocal: "ダウンロード済みの PDF / スライドを検索中…",
    pageBadge: (page) => `p. ${page}`,
    revealFolder: "フォルダで表示",
    shortcutHint: "Ctrl K",
  },
  aiSetup: {
    presetsTitle: "プロバイダープリセット",
    presetsDesc: "よく使う AI サービスやローカル Ollama をワンクリックで入力できます。",
    ollamaTitle: "ローカル Ollama（無料・オフライン）",
    ollamaDesc: "自分のパソコン上で API 料金なしにモデルを実行します。",
    detectModels: "ローカルモデルを検出",
    detecting: "Ollama を確認中…",
    noOllamaFound: "127.0.0.1:11434 で実行中の Ollama が見つかりません。",
    modelsFound: (n) => `${n} 個のローカルモデルを検出しました（クリックで選択）：`,
    ollamaFilled: (model) => `ローカル Ollama モデルを設定しました: ${model}`,
    usageTitle: "今月のローカル AI 利用量",
    usageDesc: "リクエスト文字数からこの端末上で概算しています。",
    usageCalls: "リクエスト数",
    usageTokens: "概算トークン",
    usageCost: "概算費用",
    usageFreeLocal: "$0.00（ローカル / 無料）",
    usageReset: "統計をリセット",
    freeTag: "無料枠あり",
    localTag: "ローカル",
  },
};

const ko: Phase2Copy = {
  search: {
    localDocsTitle: (n) => `다운로드된 강의 자료 · 페이지 일치 (${n})`,
    searchingLocal: "다운로드된 PDF 및 슬라이드 검색 중…",
    pageBadge: (page) => `${page}쪽`,
    revealFolder: "폴더에서 보기",
    shortcutHint: "Ctrl K",
  },
  aiSetup: {
    presetsTitle: "제공업체 빠른 프리셋",
    presetsDesc: "주요 AI 서비스나 로컬 Ollama를 클릭 한 번으로 설정하세요.",
    ollamaTitle: "로컬 Ollama (무료 · 오프라인)",
    ollamaDesc: "API 비용 없이 내 기기에서 직접 오픈 모델을 실행합니다.",
    detectModels: "로컬 모델 감지",
    detecting: "Ollama 확인 중…",
    noOllamaFound: "127.0.0.1:11434에서 실행 중인 Ollama를 찾지 못했습니다.",
    modelsFound: (n) => `로컬 모델 ${n}개를 찾았습니다 (클릭하여 선택):`,
    ollamaFilled: (model) => `로컬 Ollama 모델 선택됨: ${model}`,
    usageTitle: "이번 달 로컬 AI 사용량",
    usageDesc: "요청 길이를 바탕으로 이 기기에서 자체 추정한 통계입니다.",
    usageCalls: "요청 수",
    usageTokens: "추정 토큰",
    usageCost: "추정 비용",
    usageFreeLocal: "$0.00 (로컬 / 무료)",
    usageReset: "통계 초기화",
    freeTag: "무료 지원",
    localTag: "로컬",
  },
};

export const phase2Copy = (language: string): Phase2Copy => ({ zh, ja, ko, en }[language] ?? en);
