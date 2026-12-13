import { describe, expect, it } from "vitest";
import { AI_PROVIDER_PRESETS, currentUsageMonth, estimateUsageCostUsd, isLocalAiUrl } from "./aiPresets";

describe("aiPresets & cost estimation", () => {
  it("contains Z.ai, DeepSeek, OpenAI, Gemini, Claude, and local Ollama presets", () => {
    const ids = AI_PROVIDER_PRESETS.map((p) => p.id);
    expect(ids).toEqual(["zai", "deepseek", "openai", "gemini", "anthropic", "ollama"]);
    expect(isLocalAiUrl("http://127.0.0.1:11434/v1")).toBe(true);
    expect(isLocalAiUrl("https://api.deepseek.com/v1")).toBe(false);
  });

  it("formats YYYY-MM usage month in local time", () => {
    expect(currentUsageMonth(new Date(2026, 11, 13))).toBe("2026-12");
    expect(currentUsageMonth(new Date(2027, 0, 5))).toBe("2027-01");
  });

  it("estimates zero cost for local Ollama / free models and positive cost for paid APIs", () => {
    expect(estimateUsageCostUsd("qwen2.5:7b", 10_000, 2_000, "http://127.0.0.1:11434/v1")).toBe(0);
    expect(estimateUsageCostUsd("glm-4.7-flash", 10_000, 2_000, "https://api.z.ai/api/paas/v4")).toBe(0);
    expect(estimateUsageCostUsd("deepseek-chat", 100_000, 10_000, "https://api.deepseek.com/v1")).toBeCloseTo(0.038, 4);
    expect(estimateUsageCostUsd("claude-sonnet-4-20250514", 100_000, 10_000)).toBeCloseTo(0.45, 4);
  });
});
