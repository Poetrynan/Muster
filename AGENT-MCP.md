# 把 Muster 接入 AI Agent（MCP）

Muster 内置一个本地 MCP（Model Context Protocol）服务器，**任何支持 MCP 的 AI Agent**——Claude Desktop、Claude Code、OpenAI Codex CLI、Cursor、Gemini CLI、VS Code / GitHub Copilot、Windsurf / Devin Desktop、Cline、Zed、Goose、Continue、OpenCode、Amp、Google Antigravity、Cherry Studio、**Pi Agent**、Qwen Code 等——都能读取 Muster 同步下来的 Moodle 数据，并在你确认后让 Muster 下载课程资料。

> 应用内也有同样的配置生成器：**设置 → AI Agent**，选客户端即可复制对应配置。

## 工作原理

- Muster 每次同步后（以及数据有变化时）会把课程数据写入快照文件：
  - Windows：`%APPDATA%\muster\claude-snapshot.json`
  - macOS：`~/Library/Application Support/muster/claude-snapshot.json`

  这个文件**不包含** API Key、登录 cookie 和任何设置项（只记录下载文件夹的路径）。
- 运行 `Muster --mcp` 不会打开界面，而是作为 MCP 服务器，通过 stdio 读取上面的快照和下载文件夹。
- MCP 调用 `refresh_muster` 时执行 `Muster --sync-now`，让正在运行的 Muster 在后台同步一次（Muster 没运行会先启动）。
- MCP 调用 `download_materials` 并带上 `confirm: true` 时，Muster 会用**正常下载管理器**下载到常规目录（`<课程代码>/Week N/`），已存在的文件自动跳过。
- 所有客户端都只需要**同一个命令**：`Muster --mcp`（Windows 下是 `...\Muster\Muster.exe --mcp`），不需要 npx / uvx 等运行时包装。

## 可用工具

| 工具 | 作用 |
| --- | --- |
| `muster_overview` | 一览：当前单元、近期截止、今明两天的课、考试、最近公告、数据新鲜度 |
| `list_units` | 单元列表 |
| `get_deadlines` | 截止日期（作业 + Moodle 日历） |
| `get_assessments` | 单元全部考核；传 `name` 可拿到完整要求和 rubric |
| `get_announcements` | 公告全文 / 搜索 |
| `get_grades` | 成绩概览、已出分数、WAM 设置 |
| `get_exams` | 考试时间表 |
| `get_timetable` | Allocate+ 课表 |
| `get_unit_info` | Unit guide、每周安排、老师联系方式、学习目标 |
| `list_materials` | 单元资源列表 + 已下载文件 |
| `search_materials` | 已下载课件全文搜索（返回文件/页码/片段） |
| `read_material` | 读取已下载课件（可按页/幻灯片范围） |
| `get_recordings` | Panopto 录播与 Muster 生成的补课摘要 |
| `download_materials` | **受控下载**：默认 dry-run 只列文件；需 `dry_run=false` 且 `confirm=true` 才会真的下载 |
| `get_download_status` | 上一次 MCP 触发的下载任务进度与逐文件结果 |
| `refresh_muster` | 让 Muster 立即同步 |

### download_materials 示例

```
download_materials(unit="FIT1045", week=3)                       # dry-run：列出第 3 周可下载文件
download_materials(unit="FIT1045", week=3, dry_run=false, confirm=true)  # 真正下载
get_download_status()                                             # 查询进度
search_materials(query="IAM role")                                # 下载后检索内容
```

## 各客户端的配置方式

不同客户端读的配置文件、顶层键名和格式都不一样（`mcpServers` / `servers` / `context_servers` / TOML `[mcp_servers.]` / YAML 列表 / 数组 command）。下表是 18 个主流客户端的对照；Windows 下命令用 Muster 可执行文件路径（`%LOCALAPPDATA%\Muster\Muster.exe`，应用内面板会显示本机实际路径）。

| 客户端 | 配置位置 | 顶层键 / 形式 |
| --- | --- | --- |
| Claude Desktop | `%APPDATA%\Claude\claude_desktop_config.json`（macOS：`~/Library/Application Support/Claude/claude_desktop_config.json`） | `mcpServers` JSON |
| Claude Code | 终端执行 `claude mcp add --scope user muster -- <exe> --mcp`（或项目 `.mcp.json`） | CLI / `mcpServers` JSON |
| OpenAI Codex CLI | `~/.codex/config.toml` | TOML `[mcp_servers.muster]` |
| Cursor | `~/.cursor/mcp.json` 或项目 `.cursor/mcp.json` | `mcpServers` JSON |
| Gemini CLI | `~/.gemini/settings.json` | `mcpServers` JSON |
| VS Code / Copilot | 项目 `.vscode/mcp.json`（用户级 `%APPDATA%\Code\User\mcp.json`） | `servers` JSON + `type: stdio` |
| Windsurf / Devin Desktop | `~/.codeium/windsurf/mcp_config.json` | `mcpServers` JSON |
| Cline / Roo Code | VS Code 扩展 globalStorage 下的 `cline_mcp_settings.json` | `mcpServers` JSON |
| Zed | `~/.config/zed/settings.json`（项目 `.zed/settings.json`） | `context_servers`，`command` 是对象 |
| Goose | `~/.config/goose/config.yaml` | YAML `extensions` |
| Continue | `~/.continue/config.yaml`（或 `.continue/mcpServers/*.yaml`） | YAML `mcpServers` 列表 |
| OpenCode | `~/.config/opencode/opencode.json` 或项目 `opencode.json` | `mcp`，`command` 为数组 |
| Amp | `~/.config/amp/settings.json` 或项目 `.amp/settings.json` | `amp.mcpServers` JSON |
| Google Antigravity | `~/.gemini/config/mcp_config.json` 或 `~/.gemini/antigravity/mcp_config.json` | `mcpServers` JSON |
| Cherry Studio | 设置 → MCP 服务器 → 添加 / 导入 JSON | `mcpServers` JSON |
| **Pi Agent** | `~/.pi/agent/mcp.json`（全局）或项目 `.pi/mcp.json` | `mcpServers` JSON |
| Qwen Code | `~/.qwen/settings.json` | `mcpServers` JSON |
| 其他任何 MCP 客户端 | 客户端自己的配置文件 | `mcpServers` JSON |

> 说明：Pi Agent 有两代/两种接法——早期通过 `pi-mcp-adapter` 扩展读取项目 `.mcp.json`，1.0 起原生读取 `~/.pi/agent/mcp.json`（或受信任项目的 `.pi/mcp.json`），两者都是标准 `mcpServers` JSON，**同一份配置可直接复用**。Pi 1.0 默认把 MCP 工具以 `codemode` / `deferred` 方式暴露给模型；如果希望模型直接看到工具，在该 server 条目或 Pi 设置里把暴露方式设为 `direct`。

### 通用 JSON 客户端的配置（Claude Desktop / Cursor / Gemini CLI / Pi Agent / Qwen / Cherry Studio）

```json
{
  "mcpServers": {
    "muster": {
      "command": "C:\\Users\\<你的用户名>\\AppData\\Local\\Muster\\Muster.exe",
      "args": ["--mcp"]
    }
  }
}
```

macOS 把 `command` 换成 `/Applications/Muster.app/Contents/MacOS/Muster`，Linux 换成 Muster 可执行文件路径（如 `/usr/bin/muster`），`args` 不变。

### 需要不同格式的客户端

**OpenAI Codex CLI** — `~/.codex/config.toml`：

```toml
[mcp_servers.muster]
command = "C:\\Users\\<你的用户名>\\AppData\\Local\\Muster\\Muster.exe"
args = ["--mcp"]
```

**Claude Code** — 终端一条命令（写入 `~/.claude.json`）：

```bash
claude mcp add --scope user muster -- "C:\\Users\\<你的用户名>\\AppData\\Local\\Muster\\Muster.exe" --mcp
```

**VS Code / GitHub Copilot** — `.vscode/mcp.json`（注意键是 `servers` 且要写 `type`）：

```json
{
  "servers": {
    "muster": {
      "type": "stdio",
      "command": "C:\\Users\\<你的用户名>\\AppData\\Local\\Muster\\Muster.exe",
      "args": ["--mcp"]
    }
  }
}
```

**Zed** — `settings.json`（`command` 是对象，带 `source: "custom"`）：

```json
{
  "context_servers": {
    "muster": {
      "source": "custom",
      "command": {
        "path": "C:\\Users\\<你的用户名>\\AppData\\Local\\Muster\\Muster.exe",
        "args": ["--mcp"]
      }
    }
  }
}
```

**OpenCode** — `opencode.json`（`command` 是数组）：

```json
{
  "mcp": {
    "muster": {
      "type": "local",
      "command": ["C:\\Users\\<你的用户名>\\AppData\\Local\\Muster\\Muster.exe", "--mcp"],
      "enabled": true
    }
  }
}
```

**Amp** — `~/.config/amp/settings.json`（顶层键是带点的 `amp.mcpServers`）：

```json
{
  "amp.mcpServers": {
    "muster": {
      "command": "C:\\Users\\<你的用户名>\\AppData\\Local\\Muster\\Muster.exe",
      "args": ["--mcp"]
    }
  }
}
```

**Goose** — `~/.config/goose/config.yaml`：

```yaml
extensions:
  muster:
    type: stdio
    name: muster
    enabled: true
    cmd: "C:\\Users\\<你的用户名>\\AppData\\Local\\Muster\\Muster.exe"
    args:
      - "--mcp"
```

**Continue** — `~/.continue/config.yaml`（列表不是映射）：

```yaml
mcpServers:
  - name: muster
    type: stdio
    command: "C:\\Users\\<你的用户名>\\AppData\\Local\\Muster\\Muster.exe"
    args:
      - "--mcp"
```

**Cline / Roo Code** — MCP Servers 面板 → Configure MCP Servers，写入 `cline_mcp_settings.json`：

```json
{
  "mcpServers": {
    "muster": {
      "command": "C:\\Users\\<你的用户名>\\AppData\\Local\\Muster\\Muster.exe",
      "args": ["--mcp"],
      "disabled": false,
      "autoApprove": []
    }
  }
}
```

**Windsurf / Devin Desktop** — `~/.codeium/windsurf/mcp_config.json`，格式同通用 JSON（`mcpServers`）。

**Google Antigravity** — `~/.gemini/config/mcp_config.json`，格式同通用 JSON；或 CLI 内用 `/mcp` 管理。

## 安全边界

- 所有读取工具只读；`read_material` 只允许打开 Muster 下载目录内的文件。
- `download_materials` 默认 dry-run，必须显式 `confirm=true`；下载走与界面"下载全部"相同的限速与去重逻辑。
- `refresh_muster` 只触发正常同步，不会写入或修改 Moodle。
- 不提供任何上传、发帖、提交作业、自动签到类能力。

## 设置步骤（通用）

1. 先打开 Muster 登录并完整同步一次（让快照文件生成）。
2. 按上表选择客户端的配置位置，粘贴对应格式的配置。
3. **完全退出**客户端（包括托盘图标）再重新打开——只关窗口通常不会重载 MCP 配置。
4. 在客户端里确认 `muster` 服务器的工具已列出（Claude Code 用 `/mcp`，Pi Agent 用 `/mcp` 或 `pi mcp list`）。
5. 想让 Agent 读课件内容，可在各单元点「下载全部」，或让 Agent 调 `download_materials`。

## 常见问题

| 现象 | 原因 / 处理 |
| --- | --- |
| 客户端没识别到服务器 | 90% 是配置文件格式问题：根键写错（`mcpServers` vs `servers` vs `context_servers`）、JSON 多了逗号/注释、或 TOML/YAML 写成了 JSON。对照上表检查 |
| `command not found` / 启动失败 | Windows 的 `%LOCALAPPDATA%` 多数客户端不会展开，直接写完整路径；路径有空格时确保被引号包住 |
| 改了配置不生效 | 客户端只在启动时读配置，需完全退出重开 |
| 工具返回 "No Muster data yet" | 先打开 Muster 登录并同步一次 |
| 提示没有下载文件 | 在单元里点「下载全部」，或让 Agent 调 `download_materials(unit=..., dry_run=false, confirm=true)` |

> 各客户端配置位置可能随版本调整；如未生效，以该客户端当前的 MCP 文档为准。应用内 **设置 → AI Agent** 面板会为每个客户端生成对应格式并显示当前平台路径。

## 品牌图标

应用内 **设置 → AI Agent** 面板为每个客户端显示其官方 logo（Claude / Claude Code、OpenAI、Cursor、Gemini、VS Code、Windsurf、Cline、Zed、Goose、Continue、OpenCode、Amp、Antigravity、Cherry Studio、Pi Agent、Qwen、通用 MCP）。图标内置于应用包内（`src/assets/agent-icons/`，经 Vite 打包），不依赖任何在线图标 CDN，离线可用；暗色主题下对单色黑色图标自动反色。若图片加载失败则回退为客户端名称首字母。

## 品牌图标

应用内 **设置 → AI Agent** 面板为每个客户端显示其官方 logo（Claude / Claude Code、OpenAI、Cursor、Gemini、VS Code、Windsurf、Cline、Zed、Goose、Continue、OpenCode、Amp、Antigravity、Cherry Studio、Pi Agent、Qwen、通用 MCP）。图标内置于应用包内（`src/assets/agent-icons/`，经 Vite 打包），不依赖任何在线图标 CDN，离线可用；暗色主题下对单色黑色图标自动反色。若图片加载失败则回退为客户端名称首字母。
