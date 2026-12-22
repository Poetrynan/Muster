# Muster

<p align="center">
  <a href="README.md"><img src="https://img.shields.io/badge/EN-English-blue?style=flat-square" alt="English"></a>
  <a href="README.zh-CN.md"><img src="https://img.shields.io/badge/中文-简体中文-red?style=flat-square" alt="简体中文"></a>
  <a href="README.ja.md"><img src="https://img.shields.io/badge/日本語-日本語-9cf?style=flat-square" alt="日本語"></a>
  <a href="README.ko.md"><img src="https://img.shields.io/badge/한국어-한국어-ff69b4?style=flat-square" alt="한국어"></a>
</p>

<p align="center">
  <img src="assets/banner.svg" alt="For The Better Monash · works with Moodle" width="480">
</p>

> **For The Better Monash · works with Moodle™** — 帮你把自己的 Moodle 课业整理到一处的桌面助手。

<p align="center">
  <a href="https://poetrynan.github.io/Muster/"><img src="https://img.shields.io/badge/官网直达-poetrynan.github.io%2FMuster-0284c7?style=for-the-badge&logo=googlechrome&logoColor=white" alt="官方网站"></a>
  <a href="https://github.com/Poetrynan/Muster/stargazers"><img src="https://img.shields.io/github/stars/Poetrynan/Muster?style=for-the-badge&logo=github&logoColor=white" alt="GitHub Stars"></a>
  <a href="https://github.com/Poetrynan/Muster"><img src="https://img.shields.io/badge/GitHub-Repository-181717?style=for-the-badge&logo=github&logoColor=white" alt="GitHub Repository"></a>
  <a href="https://github.com/Poetrynan/Muster/releases"><img src="https://img.shields.io/badge/version-0.6.0-38bdf8?style=for-the-badge" alt="Version"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-PolyForm%20Noncommercial%201.0.0-38bdf8?style=for-the-badge" alt="License: PolyForm Noncommercial 1.0.0"></a>
</p>

> **为了更好的 Monash** — Muster 由一名 Monash 学生独立开发、完全免费，初衷很简单：让同学们通过 Moodle 的日常学习更高效、更轻松。课程、作业、截止日期、通知和资料全部集中在一个面板——少花时间翻找，多花时间真正学习。每位学生学得更高效，Monash 就会变得更好，这是我们一点一滴的坚持。
>
> Muster **并非** Monash University 或 Moodle 的官方产品，与两者无任何隶属关系。"Monash" 与 "Moodle" 商标归各自所有者所有，此处仅用于描述本软件的兼容对象。
>
> Muster 完全在本地运行，不收集、不上传任何 Moodle 登录凭据或课程数据，仅访问已登录用户本人有权访问的资源。
>
> 源代码依据 **PolyForm Noncommercial License 1.0.0** 公开——个人非商业用途完全免费。
>
> Muster 仅供个人非商业学习使用。若违反许可协议与使用条款（包括但不限于私自售卖本软件、违反所在院校政策），由此产生的一切法律责任由使用者自行承担，与原作者无关。

Muster 是一款采用 **Glisse 液态玻璃（Liquid Glass）** 设计的 Monash 学生桌面助手，将 Moodle 与 Monash 学生门户聚合到一处——每周 Allocate+ 课表、作业与截止日期、考试安排、成绩与 WAM 试算、公告、本地课件检索与 Panopto 5 分钟补课摘要全部一窗掌控，离线同样可用。

## ✨ 核心亮点

### 📅 液态玻璃仪表盘与统一截止日历
全新 Glisse 液态玻璃视觉与分组侧边栏，支持快速验证启动与后台静默 SSO 登录进度条。所有课程的作业、测验、考试截止时间汇总到一条时间线（**今天 / 未来 7 天 / 本月**），并支持一键导出 `.ics` 到 Apple / Google 日历。
> 举个例子：扫一眼首页就知道——Quiz 3 还有 2 天截止、下节课 25 分钟后开始、期末考还有 10 天。

<p align="center"><img src="assets/preview/dashboard.svg" alt="Muster 液态玻璃仪表盘：截止时间汇总、考试时间表、WAM 计算器与成绩进度" width="840"></p>

### 🗓️ Allocate+ 专属每周课程表
内置独立的 **课程表** 视图（支持 **周视图** 与 **日程列表** 切换），自动从 Monash 学生门户同步排课，并支持导入/订阅 Allocate+ `.ics` 链接与文件。配备正在上课 / 下节课实时倒计时卡片、教室位置、撞课提示与一键导出 `.ics`。
> 举个例子：打开课表即可按颜色查看周一至周五全周排课，点一下直达对应课程资料，或一键导出到手机日历。

<p align="center"><img src="assets/preview/timetable.svg" alt="Muster Allocate+ 每周课程表：彩色周视图网格、下一节课倒计时、教室位置与 .ics 同步" width="840"></p>

### 🎓 考试时间表、目标成绩、What-If 模拟与 WAM / GPA 计算器
考试安排直接来自 Monash 学生门户（日期、时间、考场、座位号与倒计时）并自动检查更新。成绩拆分面板支持自由切换 **P (50%) / C (60%) / D (70%) / HD (80%)** 目标档位、用交互式 **What-If** 滑块试算未出分考核、内置 **Monash WAM 与 4.0 GPA 计算器**，并可一键跳转对应年份的 **Monash Handbook** 官方页面。
> 举个例子：把目标切到 `D 70`，把期末考滑块拖到 `68%`，即可实时看到 `预计 72.1% (D)`——所有试算都在本地完成，绝不改动 Moodle。

<p align="center"><img src="assets/preview/grade-breakdown.svg" alt="Muster 成绩拆分：P/C/D/HD 目标切换、What-If 交互模拟、预计等级与 Handbook 直达" width="840"></p>

### 🎬 Panopto 5 分钟录播补课与 AI 学习驾驶舱
没时间看 2 小时录播？Muster 可在后台静默拉取 Panopto 字幕（同时支持手动上传/粘贴 `.srt` / `.vtt` 兜底），自动关联同周已下载的本地课件，流式生成结构化 **5 分钟补课摘要**，并提供可点击直跳 Panopto 对应时间点的 **`[MM:SS]` 跳转标签**。AI 学习驾驶舱还内置 **本周待办行动卡片**、**Rubric 作业预审**、**考前速成（Exam Cram）**、快捷提问面板（本周计划、公告要点、作业拆解、批改反馈改进）、主流 AI 服务商一键预设 + **本地 Ollama 自动检测**，以及本地 Token/费用统计。
> 举个例子：点击摘要中的 `[38:05] Secrets Trap` 标签，浏览器直接跳转到 Panopto 录播第 38 分 05 秒开始播放。

<p align="center"><img src="assets/preview/panopto-catchup.svg" alt="Muster Panopto 5 分钟录播补课弹窗：自动字幕、本地课件关联与可点击时间戳跳转" width="840"></p>

<p align="center"><img src="assets/preview/ai-summary.svg" alt="Muster AI 助手：本周待办、Rubric 自查与 6 项快捷学习工具" width="840"></p>

### 🔍 Cmd/Ctrl+K 本地课件全文检索与下载管理器
课件（PDF / PPTX / 文件夹）单文件或批量下载均自动按 `<课程代码>/Week N/<文件>` 精确分目录存放，具备实时进度圆环、速度显示、增量去重跳过（`skipExisting`）与一键打开文件夹。下载完成后，在仪表盘顶部工具栏按下 **`Cmd/Ctrl+K`** 即可离线对本地 **PDF、PPTX、DOCX、TXT、Markdown、CSV、IPYNB** 文件正文进行毫秒级全文搜索。
> 举个例子：按 `Ctrl+K` 输入 `IAM role`，断网状态也能瞬间定位到对应课件和所在周次。

<p align="center"><img src="assets/preview/downloads.svg" alt="Muster 下载管理器与 Ctrl+K 本地课件检索：按周分目录与实时进度" width="680"></p>

### 📄 作业追踪
作业按截止日期排序，显示 Moodle 的**真实提交状态**（已提交 / 已评分 / 待处理），并支持一键导出 `.ics` 截止日程。上学期的遗留自动归档到「历史课程」，不再打扰当前学期。
> 举个例子：进度条只统计真实可追踪的作业，数字是诚实的。

<p align="center"><img src="assets/preview/assignments.svg" alt="Muster 作业列表：来自 Moodle 的真实提交状态与 .ics 导出" width="840"></p>

### 🗂️ 公告智能分类与 🔔 智能提醒
公告自动识别类型（作业 / 测验 / 考试 / 资料 / 成绩），按课程分组、未读优先，一键类型筛选。支持自定义提前 1 / 3 / 7 天桌面通知提醒，新资料、新公告、新成绩发布第一时间知晓。
> 举个例子：点一下「考试」，所有课程的通知里和考试相关的全出来了。

<p align="center"><img src="assets/preview/announcements.svg" alt="Muster 通知中心：公告自动分类并按课程分组" width="840"></p>

### 🧭 校园导航目录
精选 **18 个 Monash 高频校园网站**——学生门户、WES、Allocate+、Ed、eAssessments、Special Consideration（特批延期）、缴费页面、马来西亚校区服务台、图书馆与社团等，分五大类展示并附带中文/四语简明说明，搜索即达、一键打开。
> 举个例子：点击「Special Consideration」卡片右上角说明图标，立即看懂病假延期与期末缓考的申请条件和流程。

### 🤖 本地 MCP 桥接：让 AI Agent 直接操纵 Muster
内置本地 **MCP（Model Context Protocol）** 服务器（`Muster --mcp`），Claude Desktop、Claude Code、Codex CLI、Cursor、Gemini CLI、VS Code/Copilot、Windsurf、Cline、Zed、Goose、Continue、OpenCode、Amp、Antigravity、Cherry Studio、**Pi Agent**、Qwen Code 等 AI Agent 均可读取你已同步的 Moodle 数据，并在你确认后让 Muster 下载课程资料；**设置 → AI Agent** 可为每个客户端生成对应配置。工具覆盖总览、截止日期、考核与 rubric、公告、成绩、考试、课表、单元信息、已下载课件检索/读取，以及**受控下载**：`download_materials` 默认只做 dry-run 列出文件，必须显式 `confirm=true` 才会下载；文件进入常规 `<课程代码>/Week N/` 目录，已存在的自动跳过。
> 举个例子：「把 FIT1045 第 3 周所有 PDF 下载下来，再找出哪一页讲了 IAM roles」——Agent 先列清单，你确认后 Muster 下载，Agent 再读取命中页回答。

配置见 [AGENT-MCP.md](AGENT-MCP.md)。

### 🔄 应用内静默更新与 🔒 隐私优先
启动时自动检查 GitHub Releases 新版本，后台安全下载并一键无缝更新。所有数据仅保存在本机：登录认证直连 Monash Okta SSO（默认后台静默执行并展示实时进度，仅在需要输入密码或 MFA 时弹出官方页面），绝不保存明文密码，会话凭据由操作系统凭据库加密保护。
> 举个例子：卸载应用后，没有任何你的数据残留在任何服务器上。


## 🚀 快速上手
 
> **支持平台**：Muster 支持 **Windows 10 / 11 (64位)**、**macOS 12+ (Apple Silicon 与 Intel 芯片)** 以及 **Linux (AppImage, .deb, AUR)**。

1. 在 [Releases](https://github.com/Poetrynan/Muster/releases) 页面或[官方网站](https://poetrynan.github.io/Muster/)下载适合你系统的安装包：
   - **Windows**：`Muster_0.6.0_x64-setup.exe`（或 `.msi`）
   - **macOS (Apple Silicon M1/M2/M3/M4)**：`Muster_0.6.0_aarch64.dmg`
   - **macOS (Intel)**：`Muster_0.6.0_x64.dmg`
   - **Linux (x86_64)**：`Muster_0.6.0_amd64.AppImage`（或 `Muster_0.6.0_amd64.deb`，Arch 用户可通过 AUR 安装 `muster-bin`）
2. 打开客户端，点击登录并使用你的 Monash 学生账号完成认证（Okta SSO）。
3. 点击 **同步 Moodle 数据** —— 所有课程、作业、课件和通知将自动拉取到本地。

> 想从源码构建的开发者：查看项目结构后运行 `npm install && npm run build && npx tauri build`（需要 Rust 工具链）。

## 🔐 数据与隐私

- 所有认证直接走 Monash Okta SSO —— 应用从不存储你的明文 Moodle 密码。
- 会话 Cookie 保存在操作系统凭据库，绝不离开你的电脑。
- 课程资料版权归各权利人所有；本工具仅帮助你在本地浏览与整理。
- 同步刻意保持低频并做了请求限速（请求间隔与并发数受控），始终处于正常人工使用水平，不会对院校服务器造成压力。

## ⚠️ 免责声明

Muster 是独立开发的个人生产力工具，并非 Monash University 或 Moodle 官方出品，与两者无任何隶属关系。它只访问你本人账号已获授权的课程；你需自行遵守所在院校的信息系统使用规范，以及所下载材料的版权规定。完整终端用户条款见 [TERMS.md](TERMS.md)。

## 💬 反馈与支持

发现 Bug？有想法？欢迎在 [Issues](https://github.com/Poetrynan/Muster/issues) 提出 —— 每一条反馈都会影响下一个版本。

## 📄 许可证

本项目采用 [PolyForm Noncommercial License 1.0.0](LICENSE) —— 任何非商业用途（含个人学习）均免费，不允许商业使用。

© 2026 Poetrynan · 商标声明见 [NOTICE](NOTICE) · 终端用户条款见 [TERMS.md](TERMS.md) · 第三方依赖声明见 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)
