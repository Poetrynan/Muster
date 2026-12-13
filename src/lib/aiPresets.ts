export interface AiProviderPreset {
  id: string;
  name: string;
  baseUrl: string;
  format: "openai" | "anthropic";
  defaultModel: string;
  apiKeyPlaceholder: string;
  defaultKey?: string;
  badge?: "free" | "local";
  docsUrl?: string;
}

export const AI_PROVIDER_PRESETS: readonly AiProviderPreset[] = [
  {
    id: "zai",
    name: "Z.ai (GLM-4.7-Flash)",
    baseUrl: "https://api.z.ai/api/paas/v4",
    format: "openai",
    defaultModel: "glm-4.7-flash",
    apiKeyPlaceholder: "z.ai API key",
    badge: "free",
    docsUrl: "https://z.ai/model-api",
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    baseUrl: "https://api.deepseek.com/v1",
    format: "openai",
    defaultModel: "deepseek-chat",
    apiKeyPlaceholder: "sk-...",
    docsUrl: "https://platform.deepseek.com/api_keys",
  },
  {
    id: "openai",
    name: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    format: "openai",
    defaultModel: "gpt-4o-mini",
    apiKeyPlaceholder: "sk-...",
    docsUrl: "https://platform.openai.com/api-keys",
  },
  {
    id: "gemini",
    name: "Google Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    format: "openai",
    defaultModel: "gemini-2.5-flash",
    apiKeyPlaceholder: "AIza...",
    docsUrl: "https://aistudio.google.com/apikey",
  },
  {
    id: "anthropic",
    name: "Anthropic Claude",
    baseUrl: "https://api.anthropic.com/v1",
    format: "anthropic",
    defaultModel: "claude-sonnet-4-20250514",
    apiKeyPlaceholder: "sk-ant-...",
    docsUrl: "https://console.anthropic.com/settings/keys",
  },
  {
    id: "ollama",
    name: "Ollama",
    baseUrl: "http://127.0.0.1:11434/v1",
    format: "openai",
    defaultModel: "qwen2.5:7b",
    apiKeyPlaceholder: "ollama",
    defaultKey: "ollama",
    badge: "local",
    docsUrl: "https://ollama.com/library",
  },
];

export function isLocalAiUrl(url?: string): boolean {
  return /\b(?:127\.0\.0\.1|localhost|0\.0\.0\.0)\b/i.test(url ?? "");
}

export function currentUsageMonth(now: Date = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

/** Rough USD per-1M-token [input, output] pricing for local spend estimation. */
const MODEL_RATES_USD: { pattern: RegExp; input: number; output: number }[] = [
  { pattern: /glm-4\.7-flash|glm-4-flash/i, input: 0, output: 0 },
  { pattern: /deepseek/i, input: 0.27, output: 1.1 },
  { pattern: /gpt-4o-mini/i, input: 0.15, output: 0.6 },
  { pattern: /gpt-4o/i, input: 2.5, output: 10.0 },
  { pattern: /gemini-2\.5-flash|gemini-2\.0-flash/i, input: 0.15, output: 0.6 },
  { pattern: /gemini/i, input: 1.25, output: 5.0 },
  { pattern: /claude/i, input: 3.0, output: 15.0 },
];

export function estimateUsageCostUsd(
  model: string,
  inputTokens: number,
  outputTokens: number,
  baseUrl?: string,
): number {
  if (isLocalAiUrl(baseUrl)) return 0;
  const matched = MODEL_RATES_USD.find((r) => r.pattern.test(model || ""));
  const inRate = matched ? matched.input : 0.5;
  const outRate = matched ? matched.output : 1.5;
  return (Math.max(0, inputTokens) * inRate + Math.max(0, outputTokens) * outRate) / 1_000_000;
}
