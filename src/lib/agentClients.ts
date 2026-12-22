/**
 * MCP client configuration snippets for every mainstream AI agent / MCP host.
 *
 * Client logos live in `src/assets/agent-icons/` and are imported through Vite's `?url`
 * pipeline, so each mark is content-hashed and bundled into the app — no runtime CDN
 * request and no dependence on the web server serving an unhashed `public/` path.
 *
 * Each client reads MCP servers from its own file, under its own top-level key, in its
 * own shape (see docs/agents: JSON mcpServers, VS Code `servers`, Zed `context_servers`,
 * Codex TOML `[mcp_servers.]`, OpenCode `mcp` with an array command, Continue YAML list,
 * Goose `extensions`). This module is the single source of truth for the in-app
 * "Connect an AI agent" settings panel, the docs and the tests.
 *
 * The command is always Muster's own executable with `--mcp`; no runtime (npx/uvx) is
 * needed, and the same binary serves every client.
 */
import { getDesktopPlatform, type DesktopPlatform } from "../lib/utils";
import ICON_AMP from "../assets/agent-icons/amp.svg";
import ICON_ANTIGRAVITY from "../assets/agent-icons/antigravity.png";
import ICON_CHERRYSTUDIO from "../assets/agent-icons/cherry-studio.png";
import ICON_CLAUDECODE from "../assets/agent-icons/claude-code.svg";
import ICON_CLAUDE from "../assets/agent-icons/claude.svg";
import ICON_CLINE from "../assets/agent-icons/cline.svg";
import ICON_CONTINUE from "../assets/agent-icons/continue.png";
import ICON_CURSOR from "../assets/agent-icons/cursor.svg";
import ICON_GEMINICLI from "../assets/agent-icons/gemini-cli.svg";
import ICON_GOOSE from "../assets/agent-icons/goose.png";
import ICON_MCP from "../assets/agent-icons/mcp.svg";
import ICON_OPENAI from "../assets/agent-icons/openai.png";
import ICON_OPENCODE from "../assets/agent-icons/opencode.svg";
import ICON_PIAGENT from "../assets/agent-icons/pi-agent.svg";
import ICON_QWENCODE from "../assets/agent-icons/qwen-code.svg";
import ICON_VSCODE from "../assets/agent-icons/vscode.png";
import ICON_WINDSURF from "../assets/agent-icons/windsurf.svg";
import ICON_ZED from "../assets/agent-icons/zed.svg";

export interface AgentClient {
  id: string;
  name: string;
  /** One-line description shown under the client name. */
  note: string;
  /**
   * Imported URL of the client's bundled brand mark (content-hashed by Vite, emitted into
   * the app bundle). Every client ships its own mark locally so the panel works offline
   * with no third-party icon CDN dependency; a monogram tile is shown only if the image
   * fails to load.
   */
  logo: string;
  /**
   * Optional CSS class applied to the logo image when the mark is dark artwork that would
   * disappear on Muster's dark theme (e.g. black simple-icons). Defined in `index.css` as
   * `.dark .agent-logo-invert { filter: invert(1); }` — keyed off Muster's own `.dark`
   * class, not the OS `prefers-color-scheme`, so a light theme never inverts a logo.
   */
  logoClass?: string;
  /** Title of the config destination, e.g. "claude_desktop_config.json". */
  configFile: string;
  /** Where the file lives per platform. */
  locations: { windows: string; macOS: string; linux: string };
  /** Language tag for the config block. */
  language: "json" | "toml" | "yaml" | "shell";
  /** Build the snippet to paste (or the command to run for CLI-registered clients). */
  build: (command: string, args: string[]) => string;
}

const q = (s: string) => JSON.stringify(s);

function winPath(exe: string) {
  return exe.replace(/\//g, "\\");
}

/** The exact path to the Muster executable for the current platform. */
export function musterExecutablePath(platform: DesktopPlatform = getDesktopPlatform()): string {
  if (platform === "windows") {
    return "%LOCALAPPDATA%\\Muster\\Muster.exe";
  }
  if (platform === "macos") return "/Applications/Muster.app/Contents/MacOS/Muster";
  return "/usr/bin/muster";
}

const mcpServersBlock = (command: string, args: string[]) =>
  JSON.stringify(
    {
      mcpServers: {
        muster: { command, args },
      },
    },
    null,
    2,
  );

export const AGENT_CLIENTS: AgentClient[] = [
  {
    id: "claude-desktop",
    logo: ICON_CLAUDE,
    name: "Claude Desktop",
    note: "Anthropic desktop app",
    configFile: "claude_desktop_config.json",
    locations: {
      windows: "%APPDATA%\\Claude\\claude_desktop_config.json",
      macOS: "~/Library/Application Support/Claude/claude_desktop_config.json",
      linux: "~/.config/Claude/claude_desktop_config.json",
    },
    language: "json",
    build: mcpServersBlock,
  },
  {
    id: "claude-code",
    logo: ICON_CLAUDECODE,
    name: "Claude Code",
    note: "Anthropic CLI / IDE",
    configFile: "claude mcp add (or .mcp.json)",
    locations: {
      windows: "CLI 写入 %USERPROFILE%\\.claude.json；项目级 .mcp.json",
      macOS: "CLI 写入 ~/.claude.json；项目级 .mcp.json",
      linux: "CLI 写入 ~/.claude.json；项目级 .mcp.json",
    },
    language: "shell",
    build: (command, args) =>
      `claude mcp add --scope user muster -- ${q(command)} ${args.map(q).join(" ")}`,
  },
  {
    id: "codex",
    logo: ICON_OPENAI,
    name: "OpenAI Codex CLI",
    note: "OpenAI terminal agent (TOML config)",
    configFile: "~/.codex/config.toml",
    locations: {
      windows: "%USERPROFILE%\\.codex\\config.toml",
      macOS: "~/.codex/config.toml",
      linux: "~/.codex/config.toml",
    },
    language: "toml",
    build: (command, args) =>
      `[mcp_servers.muster]\ncommand = ${q(command)}\nargs = [${args.map(q).join(", ")}]`,
  },
  {
    id: "cursor",
    logo: ICON_CURSOR,
    logoClass: "agent-logo-invert",
    name: "Cursor",
    note: "Cursor IDE / CLI agent",
    configFile: "~/.cursor/mcp.json (or .cursor/mcp.json)",
    locations: {
      windows: "%USERPROFILE%\\.cursor\\mcp.json",
      macOS: "~/.cursor/mcp.json",
      linux: "~/.cursor/mcp.json",
    },
    language: "json",
    build: mcpServersBlock,
  },
  {
    id: "gemini-cli",
    logo: ICON_GEMINICLI,
    name: "Gemini CLI",
    note: "Google terminal agent",
    configFile: "~/.gemini/settings.json",
    locations: {
      windows: "%USERPROFILE%\\.gemini\\settings.json",
      macOS: "~/.gemini/settings.json",
      linux: "~/.gemini/settings.json",
    },
    language: "json",
    build: mcpServersBlock,
  },
  {
    id: "vscode",
    logo: ICON_VSCODE,
    name: "VS Code / GitHub Copilot",
    note: "Copilot agent mode (top-level key is `servers`)",
    configFile: ".vscode/mcp.json",
    locations: {
      windows: "%APPDATA%\\Code\\User\\mcp.json（用户级）或 <项目>\\.vscode\\mcp.json",
      macOS: "~/Library/Application Support/Code/User/mcp.json（用户级）或 <项目>/.vscode/mcp.json",
      linux: "~/.config/Code/User/mcp.json（用户级）或 <项目>/.vscode/mcp.json",
    },
    language: "json",
    build: (command, args) =>
      JSON.stringify(
        {
          servers: {
            muster: { type: "stdio", command, args },
          },
        },
        null,
        2,
      ),
  },
  {
    id: "windsurf",
    logo: ICON_WINDSURF,
    logoClass: "agent-logo-invert",
    name: "Windsurf / Devin Desktop",
    note: "Cognition IDE",
    configFile: "~/.codeium/windsurf/mcp_config.json",
    locations: {
      windows: "%USERPROFILE%\\.codeium\\windsurf\\mcp_config.json",
      macOS: "~/.codeium/windsurf/mcp_config.json",
      linux: "~/.codeium/windsurf/mcp_config.json",
    },
    language: "json",
    build: mcpServersBlock,
  },
  {
    id: "cline",
    logo: ICON_CLINE,
    logoClass: "agent-logo-invert",
    name: "Cline (VS Code)",
    note: "Cline / Roo Code extension",
    configFile: "cline_mcp_settings.json",
    locations: {
      windows: "%APPDATA%\\Code\\User\\globalStorage\\saoudrizwan.claude-dev\\settings\\cline_mcp_settings.json",
      macOS: "~/Library/Application Support/Code/User/globalStorage/saoudrizwan.claude-dev/settings/cline_mcp_settings.json",
      linux: "~/.config/Code/User/globalStorage/saoudrizwan.claude-dev/settings/cline_mcp_settings.json",
    },
    language: "json",
    build: (command, args) =>
      JSON.stringify(
        {
          mcpServers: {
            muster: { command, args, disabled: false, autoApprove: [] },
          },
        },
        null,
        2,
      ),
  },
  {
    id: "zed",
    logo: ICON_ZED,
    name: "Zed",
    note: "Zed editor (top-level key is `context_servers`)",
    configFile: "settings.json",
    locations: {
      windows: "%APPDATA%\\Zed\\settings.json",
      macOS: "~/.config/zed/settings.json",
      linux: "~/.config/zed/settings.json",
    },
    language: "json",
    build: (command, args) =>
      JSON.stringify(
        {
          context_servers: {
            muster: { source: "custom", command: { path: command, args } },
          },
        },
        null,
        2,
      ),
  },
  {
    id: "goose",
    logo: ICON_GOOSE,
    name: "Goose",
    note: "Block Goose (YAML `extensions`)",
    configFile: "~/.config/goose/config.yaml",
    locations: {
      windows: "%APPDATA%\\Block\\goose\\config\\config.yaml",
      macOS: "~/.config/goose/config.yaml",
      linux: "~/.config/goose/config.yaml",
    },
    language: "yaml",
    build: (command, args) =>
      `extensions:\n  muster:\n    type: stdio\n    name: muster\n    enabled: true\n    cmd: ${q(command)}\n    args:\n${args.map((a) => `      - ${q(a)}`).join("\n")}`,
  },
  {
    id: "continue",
    logo: ICON_CONTINUE,
    logoClass: "agent-logo-invert",
    name: "Continue",
    note: "Continue.dev (YAML `mcpServers` list)",
    configFile: "~/.continue/config.yaml",
    locations: {
      windows: "%USERPROFILE%\\.continue\\config.yaml",
      macOS: "~/.continue/config.yaml",
      linux: "~/.continue/config.yaml",
    },
    language: "yaml",
    build: (command, args) =>
      `mcpServers:\n  - name: muster\n    type: stdio\n    command: ${q(command)}\n    args:\n${args.map((a) => `      - ${q(a)}`).join("\n")}`,
  },
  {
    id: "opencode",
    logo: ICON_OPENCODE,
    logoClass: "agent-logo-invert",
    name: "OpenCode",
    note: "OpenCode agent (command is an array)",
    configFile: "opencode.json",
    locations: {
      windows: "%USERPROFILE%\\.config\\opencode\\opencode.json",
      macOS: "~/.config/opencode/opencode.json",
      linux: "~/.config/opencode/opencode.json",
    },
    language: "json",
    build: (command, args) =>
      JSON.stringify(
        {
          mcp: {
            muster: { type: "local", command: [command, ...args], enabled: true },
          },
        },
        null,
        2,
      ),
  },
  {
    id: "amp",
    logo: ICON_AMP,
    name: "Amp",
    note: "Sourcegraph Amp (top-level key is `amp.mcpServers`)",
    configFile: "~/.config/amp/settings.json (or .amp/settings.json)",
    locations: {
      windows: "%USERPROFILE%\\.config\\amp\\settings.json",
      macOS: "~/.config/amp/settings.json",
      linux: "~/.config/amp/settings.json",
    },
    language: "json",
    build: (command, args) =>
      JSON.stringify(
        {
          "amp.mcpServers": {
            muster: { command, args },
          },
        },
        null,
        2,
      ),
  },
  {
    id: "antigravity",
    logo: ICON_ANTIGRAVITY,
    name: "Google Antigravity",
    note: "Antigravity App / IDE / CLI",
    configFile: "~/.gemini/config/mcp_config.json",
    locations: {
      windows: "%USERPROFILE%\\.gemini\\config\\mcp_config.json",
      macOS: "~/.gemini/config/mcp_config.json",
      linux: "~/.gemini/config/mcp_config.json",
    },
    language: "json",
    build: mcpServersBlock,
  },
  {
    id: "cherry-studio",
    logo: ICON_CHERRYSTUDIO,
    name: "Cherry Studio",
    note: "Cherry Studio desktop",
    configFile: "MCP 管理面板 / 导入 JSON",
    locations: {
      windows: "设置 → MCP 服务器 → 添加服务器（或导入 JSON）",
      macOS: "设置 → MCP 服务器 → 添加服务器（或导入 JSON）",
      linux: "设置 → MCP 服务器 → 添加服务器（或导入 JSON）",
    },
    language: "json",
    build: mcpServersBlock,
  },
  {
    id: "pi",
    logo: ICON_PIAGENT,
    logoClass: "agent-logo-invert",
    name: "Pi Agent",
    note: "Pi coding agent — adds an MCP adapter (stdio, .mcp.json or ~/.pi/agent/mcp.json)",
    configFile: "~/.pi/agent/mcp.json (or project .pi/mcp.json)",
    locations: {
      windows: "%USERPROFILE%\\.pi\\agent\\mcp.json",
      macOS: "~/.pi/agent/mcp.json",
      linux: "~/.pi/agent/mcp.json",
    },
    language: "json",
    build: mcpServersBlock,
  },
  {
    id: "qwen-code",
    logo: ICON_QWENCODE,
    name: "Qwen Code",
    note: "Qwen terminal agent (same schema as Gemini CLI)",
    configFile: "~/.qwen/settings.json",
    locations: {
      windows: "%USERPROFILE%\\.qwen\\settings.json",
      macOS: "~/.qwen/settings.json",
      linux: "~/.qwen/settings.json",
    },
    language: "json",
    build: mcpServersBlock,
  },
  {
    id: "generic",
    logo: ICON_MCP,
    logoClass: "agent-logo-invert",
    name: "Any MCP client",
    note: "Standard stdio mcpServers JSON — works with any MCP-capable client",
    configFile: "mcpServers JSON",
    locations: {
      windows: "客户端配置文件",
      macOS: "客户端配置文件",
      linux: "客户端配置文件",
    },
    language: "json",
    build: mcpServersBlock,
  },
];

/**
 * The command to register: on Windows `%LOCALAPPDATA%\Muster\Muster.exe` is not expanded
 * by most clients, so the concrete path is preferred when it is known.
 */
export function buildClientSnippet(client: AgentClient, executable?: string, platform?: DesktopPlatform): string {
  const resolved = platform ?? getDesktopPlatform();
  const exe = executable?.trim() || musterExecutablePath(resolved);
  const command = resolved === "windows" ? winPath(exe) : exe;
  return client.build(command, ["--mcp"]);
}

/** URL of the bundled brand mark for a client (hashed asset bundled by Vite). */
export function agentClientLogoUrl(client: Pick<AgentClient, "logo">): string {
  return client.logo;
}

/** Initials used only when a bundled logo fails to load (never the normal path). */
export function agentClientMonogram(name: string): string {
  return name
    .replace(/[()/]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

export function findAgentClient(id: string): AgentClient | undefined {
  return AGENT_CLIENTS.find((c) => c.id === id);
}
