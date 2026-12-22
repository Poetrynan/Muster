import { describe, expect, it } from "vitest";
import {
  AGENT_CLIENTS,
  agentClientLogoUrl,
  agentClientMonogram,
  buildClientSnippet,
  findAgentClient,
  musterExecutablePath,
} from "./agentClients";

const WIN_EXE = "C:\\Users\\me\\AppData\\Local\\Muster\\Muster.exe";

function snippetFor(id: string, platform: "windows" | "macos" | "linux" = "windows", exe?: string) {
  const client = findAgentClient(id);
  if (!client) throw new Error(`missing client: ${id}`);
  return buildClientSnippet(client, exe ?? WIN_EXE, platform);
}

describe("agent client configs", () => {
  it("covers the mainstream agents including Pi Agent", () => {
    const ids = AGENT_CLIENTS.map((c) => c.id);
    for (const required of [
      "claude-desktop",
      "claude-code",
      "codex",
      "cursor",
      "gemini-cli",
      "vscode",
      "windsurf",
      "cline",
      "zed",
      "goose",
      "continue",
      "opencode",
      "amp",
      "pi",
    ]) {
      expect(ids).toContain(required);
    }
    expect(AGENT_CLIENTS.length).toBeGreaterThanOrEqual(15);
  });

  it("ships a bundled logo for every client (distinct marks for distinct brands)", () => {
    for (const c of AGENT_CLIENTS) {
      // Vite's `?url` imports resolve to either a hashed asset path (build) or an inline
      // data: URI (vitest); both are non-empty bundled marks.
      expect(c.logo, c.id).toBeTruthy();
      expect(c.logo.length, c.id).toBeGreaterThan(20);
      expect(agentClientLogoUrl(c)).toBe(c.logo);
    }
    // Distinct brands keep distinct marks; only the generic "any MCP client" entry shares.
    const seen = new Map<string, string>();
    for (const c of AGENT_CLIENTS) {
      const prior = seen.get(c.logo);
      if (prior) expect([prior, c.id].includes("generic")).toBe(true);
      seen.set(c.logo, c.id);
    }
    expect(new Set(AGENT_CLIENTS.map((c) => c.logo)).size).toBeGreaterThanOrEqual(AGENT_CLIENTS.length - 1);
  });

  it("keeps each client's own top-level key and shape", () => {
    // Claude Desktop / Cursor / Gemini / Pi: mcpServers { command, args }
    const cd = JSON.parse(snippetFor("claude-desktop"));
    expect(cd.mcpServers.muster.command).toBe(WIN_EXE);
    expect(cd.mcpServers.muster.args).toEqual(["--mcp"]);

    // VS Code: `servers` + type
    const vscode = JSON.parse(snippetFor("vscode"));
    expect(vscode.servers.muster.type).toBe("stdio");
    expect(vscode.servers.muster.command).toBe(WIN_EXE);

    // Zed: `context_servers` with command object + source custom
    const zed = JSON.parse(snippetFor("zed"));
    expect(zed.context_servers.muster.source).toBe("custom");
    expect(zed.context_servers.muster.command).toEqual({ path: WIN_EXE, args: ["--mcp"] });

    // OpenCode: `mcp` + array command
    const oc = JSON.parse(snippetFor("opencode"));
    expect(oc.mcp.muster.type).toBe("local");
    expect(oc.mcp.muster.command).toEqual([WIN_EXE, "--mcp"]);

    // Amp: `amp.mcpServers`
    const amp = JSON.parse(snippetFor("amp"));
    expect(amp["amp.mcpServers"].muster.args).toEqual(["--mcp"]);

    // Codex: TOML table
    const codex = snippetFor("codex");
    expect(codex).toContain("[mcp_servers.muster]");
    expect(codex).toContain('args = ["--mcp"]');

    // Goose: YAML extensions
    const goose = snippetFor("goose");
    expect(goose).toContain("extensions:");
    expect(goose).toContain("cmd:");

    // Continue: YAML list
    const cont = snippetFor("continue");
    expect(cont).toContain("mcpServers:");
    expect(cont).toContain("name: muster");

    // Claude Code: CLI registration
    const cc = snippetFor("claude-code");
    expect(cc).toContain("claude mcp add --scope user muster --");
    expect(cc).toContain("--mcp");
  });

  it("uses platform-specific default paths and never adds a runtime wrapper", () => {
    const win = buildClientSnippet(findAgentClient("claude-desktop")!, undefined, "windows");
    expect(win).toContain("Muster.exe");
    expect(win).not.toContain("npx");
    const mac = buildClientSnippet(findAgentClient("claude-desktop")!, undefined, "macos");
    expect(mac).toContain("/Applications/Muster.app/Contents/MacOS/Muster");
    expect(musterExecutablePath("linux")).toBe("/usr/bin/muster");
  });

  it("Pi Agent uses the standard mcpServers file (~/.pi/agent/mcp.json or .pi/mcp.json)", () => {
    const pi = findAgentClient("pi")!;
    expect(pi.configFile).toContain(".pi/agent/mcp.json");
    const parsed = JSON.parse(buildClientSnippet(pi, WIN_EXE, "windows"));
    expect(parsed.mcpServers.muster).toEqual({ command: WIN_EXE, args: ["--mcp"] });
  });

  it("has a monogram fallback for badges", () => {
    expect(agentClientMonogram("Claude Desktop")).toBe("CD");
    expect(agentClientMonogram("Muster")).toBe("M");
  });
});
