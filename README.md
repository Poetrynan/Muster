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

> **For The Better Monash · works with Moodle™** — an all-in-one desktop companion for your own Moodle coursework.

<p align="center">
  <a href="https://poetrynan.github.io/Muster/"><img src="https://img.shields.io/badge/Website-poetrynan.github.io%2FMuster-0284c7?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Official Website"></a>
  <a href="https://github.com/Poetrynan/Muster/stargazers"><img src="https://img.shields.io/github/stars/Poetrynan/Muster?style=for-the-badge&logo=github&logoColor=white" alt="GitHub Stars"></a>
  <a href="https://github.com/Poetrynan/Muster"><img src="https://img.shields.io/badge/GitHub-Repository-181717?style=for-the-badge&logo=github&logoColor=white" alt="GitHub Repository"></a>
  <a href="https://github.com/Poetrynan/Muster/releases"><img src="https://img.shields.io/badge/version-0.6.0-38bdf8?style=for-the-badge" alt="Version"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-PolyForm%20Noncommercial%201.0.0-38bdf8?style=for-the-badge" alt="License: PolyForm Noncommercial 1.0.0"></a>
</p>

> **For The Better Monash** — Muster is an independent, free project created by a Monash student with a simple goal: to make everyday learning through Moodle more efficient and accessible. Courses, deadlines, announcements and resources all in one place — less time digging through Moodle, more time actually learning. When students study better, Monash gets better, one small step at a time.
>
> Muster is **not** a Monash University or Moodle product. It is not affiliated with Monash University or Moodle Pty Ltd. "Monash" and "Moodle" are trademarks of their respective owners, used here only to describe what this software works with.
>
> Muster runs locally on the user's device and does not collect or transmit Moodle credentials or course data. It only accesses resources that the authenticated user is already authorised to access.
>
> Source code is publicly available under the **PolyForm Noncommercial License 1.0.0** — free of charge for personal, non-commercial use.
>
> Muster is provided for personal, non-commercial study use only. If you breach the license or the terms of use (including but not limited to selling this software for profit or violating your institution's policies), you bear all resulting legal liability yourself; the original author bears none.

Muster is a native **Liquid Glass** desktop companion for Monash students. It brings Moodle and the Monash Student Portal together — weekly Allocate+ classes, assignments, deadlines, exams, grades & WAM, announcements, local slides and Panopto lecture catch-ups — into one calm, offline-first window.

## ✨ Highlights

### 📅 Liquid Glass Dashboard & Unified Deadline Calendar
A tactile Glisse Liquid Glass interface with a grouped sidebar, instant verified startup, and silent background SSO login with a live progress bar. Every assignment, quiz and exam deadline across all your courses is merged into one timeline (**today / next 7 days / this month**) and can be exported to Apple or Google Calendar in one click (`.ics`).
> For example: one glance tells you — Quiz 3 is due in 2 days, your next class starts in 25 min, and your exam is in 10 days.

<p align="center"><img src="assets/preview/dashboard.svg" alt="Muster Liquid Glass dashboard with merged deadlines, exam timetable, WAM calculator and grade progress" width="840"></p>

### 🗓️ Allocate+ Weekly Timetable
A dedicated **Timetable** workspace (`Week view` & `Agenda`) auto-synced from the Monash Student Portal — with full support for Allocate+ `.ics` subscription links and file imports. Includes a live current/next-class countdown card, room locations, clash alerts, and one-click `.ics` export.
> For example: open Timetable to see your colour-coded Mon–Fri schedule, jump straight into the unit's materials, or export the whole week to your phone calendar.

<p align="center"><img src="assets/preview/timetable.svg" alt="Muster Allocate+ weekly timetable with colour-coded blocks, live next-class countdown, rooms and .ics sync" width="840"></p>

### 🎓 Exam Timetable, Grade Targets, What-If & WAM / GPA Calculator
Your official exam schedule comes straight from the Monash Student Portal — date, time, room and seat, with a countdown — and checks for updates automatically. Inside every unit, switch target bands between **P (50%) / C (60%) / D (70%) / HD (80%)**, drag interactive **What-If** sliders on upcoming assessments, calculate your **Monash WAM & 4.0 GPA**, and jump straight to the official **Monash Handbook** unit page.
> For example: switch target to `D 70`, drag Final Exam to `68%`, and immediately see `Projected: 72.1% (D)` — all calculated locally without touching Moodle.

<p align="center"><img src="assets/preview/grade-breakdown.svg" alt="Muster grade breakdown with P/C/D/HD target switcher, interactive What-If slider, projected band and Handbook link" width="840"></p>

### 🎬 Panopto 5-Minute Lecture Catch-Up & AI Study Cockpit
Missed a 2-hour lecture? Muster fetches Panopto captions silently in the background (with manual `.srt` / `.vtt` upload fallback), automatically pairs them with your downloaded slides for that week, and streams a structured **5-minute catch-up brief** complete with clickable **`[MM:SS]` Panopto timestamp jump chips**. The AI Study Cockpit also includes **Weekly Action Cards**, **Rubric Pre-Check**, **Exam Cram** cheat-sheets, a quick-action panel (weekly plan, notice digest, assessment breakdown, marker-feedback follow-up), one-click provider presets + **local Ollama** auto-detection, and local token/cost tracking.
> For example: click `[38:05] Secrets Trap` in the catch-up summary to jump straight to that exact moment in Panopto.

<p align="center"><img src="assets/preview/panopto-catchup.svg" alt="Muster Panopto 5-Minute Lecture Catch-Up dialog with clickable timestamp jumps and linked local slides" width="840"></p>

<p align="center"><img src="assets/preview/ai-summary.svg" alt="Muster AI Assistant with weekly to-dos, rubric self-check and 6 quick study actions" width="840"></p>

### 🔍 Cmd/Ctrl+K Local Slide Search & Download Manager
Batch-download or single-download course materials (PDFs, slides, folders) neatly sorted into `<CourseCode>/Week N/<file>` subfolders with live progress rings, speed indicators, deduplicated fast skips (`skipExisting`), and one-click folder reveal. Once saved, press **`Cmd/Ctrl+K`** in the dashboard toolbar to run instant, offline **full-text search across downloaded PDF, PPTX, DOCX, TXT, Markdown, CSV and IPYNB files**.
> For example: hit `Ctrl+K`, type `IAM role`, and jump straight to the exact local lecture slide matching that term — even without Wi-Fi.

<p align="center"><img src="assets/preview/downloads.svg" alt="Muster download manager and Ctrl+K local slide search with Week N folders and live progress" width="680"></p>

### 📄 Assignment Tracking
Assignments are sorted by due date with the **real submission status** from Moodle (submitted / graded / pending), plus one-click `.ics` deadline export. Past-semester items are automatically archived into a quiet "past courses" section — they never nag you again.
> For example: the progress bar only counts assignments that actually have a submission status, so the numbers are honest.

<p align="center"><img src="assets/preview/assignments.svg" alt="Muster assignment list with real Moodle submission status and .ics export" width="840"></p>

### 🗂️ Announcement Intelligence & 🔔 Smart Reminders
Announcements are auto-classified (assignment / quiz / exam / material / grade), grouped by course, sorted unread-first, with a one-tap type filter. Customizable desktop notifications remind you before deadlines (1 / 3 / 7 days) and alert you when new materials, announcements or grades arrive.
> For example: filter to "Exams" to see every exam-related notice across all units in one tap.

<p align="center"><img src="assets/preview/announcements.svg" alt="Muster notification centre with auto-classified announcements" width="840"></p>

### 🧭 Campus Links Directory
A curated directory of **18 essential Monash websites** — the Student Portal, WES, Allocate+, Ed, eAssessments, Special Consideration, fees and payment pages, Malaysia campus helpdesks, libraries and student societies — grouped into five categories with real site icons. Search across all of them, read a plain-language explainer for each site, and open any of them with one click. Fully localised in English, 简体中文, 日本語 and 한국어.
> For example: the info icon on the "Special Consideration" card explains exactly when and how to apply for an extension or a deferred exam — in your language.

### 🤖 Local MCP Bridge for AI Agents
Muster ships a built-in **MCP (Model Context Protocol)** server (`Muster --mcp`) so AI agents such as Claude Desktop, Claude Code, Codex CLI, Cursor, Gemini CLI, VS Code/Copilot, Windsurf, Cline, Zed, Goose, Continue, OpenCode, Amp, Antigravity, Cherry Studio, **Pi Agent** and Qwen Code can read your synced Moodle data and download course materials on your behalf. Settings → **AI Agents** generates the right config for each client. Tools cover overview, deadlines, assessments with rubrics, announcements, grades, exams, timetable, unit info, downloaded-material search/read, plus **controlled downloads**: `download_materials` dry-runs by default and only fetches files after an explicit `confirm=true`; files land in the normal `<CourseCode>/Week N/` folders with existing files skipped.
> For example: "Download every PDF for FIT1045 week 3, then find which slide mentions IAM roles" — the agent lists the matches, you confirm, Muster downloads them, and the agent reads the page that answers the question.

See [AGENT-MCP.md](AGENT-MCP.md) for setup.

### 🔄 In-App Auto Updater & 🔒 Privacy-First
Muster automatically checks for new GitHub Releases on startup and installs updates seamlessly in one click. All data stays strictly on your machine: authentication goes directly through Monash Okta SSO (silently in the background with a real-time progress bar, prompting only when Monash asks for your password or MFA) — no plain-text password is ever stored, and session cookies live in your OS credential store.
> For example: uninstall the app and nothing of yours is left on any server.


## 🚀 Getting Started

> **Platforms**: Muster supports **Windows 10 / 11 (64-bit)**, **macOS 12+ (Apple Silicon & Intel)**, and **Linux (AppImage, .deb, AUR)**.

1. Download the latest installer from the [Releases](https://github.com/Poetrynan/Muster/releases) page or [Official Site](https://poetrynan.github.io/Muster/):
   - **Windows**: `Muster_0.6.0_x64-setup.exe` (or `.msi`)
   - **macOS (Apple Silicon M1/M2/M3/M4)**: `Muster_0.6.0_aarch64.dmg`
   - **macOS (Intel)**: `Muster_0.6.0_x64.dmg`
   - **Linux (x86_64)**: `Muster_0.6.0_amd64.AppImage` (or `Muster_0.6.0_amd64.deb`, `muster-bin` on AUR)
2. Launch the app and sign in with your Monash account (Okta SSO).
3. Click **Sync with Moodle** — courses, assignments, resources and announcements will be fetched automatically.

> For developers who want to build from source: see the project structure and run `npm install && npm run build && npx tauri build` (a Rust toolchain is required).

## 🔐 Data & Privacy

- All authentication goes directly through Monash Okta SSO — the app never stores your plain-text Moodle password.
- Session cookies are kept in your OS credential store and never leave your machine.
- Course materials remain the property of their respective owners; this tool only helps you browse and organize them locally.
- Synchronisation is deliberately low-frequency and gently rate-limited (requests are spaced and capped), so Muster always stays well within normal, human-scale usage levels.

## ⚠️ Disclaimer

Muster is an independent personal productivity tool. It is not a Monash University or Moodle product and is not affiliated with Monash University or Moodle Pty Ltd. It only accesses the courses your own account is already entitled to; you remain responsible for complying with your institution's acceptable-use policy and with the copyright in any material you download. See [TERMS.md](TERMS.md) for the full end-user terms.

## 💬 Feedback & Support

Found a bug? Have an idea? Open an [Issue](https://github.com/Poetrynan/Muster/issues) — every piece of feedback shapes the next version.

## 📄 License

Licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE) — free for any noncommercial use, including personal study. Commercial use is not permitted.

© 2026 Poetrynan · Trademark information: [NOTICE](NOTICE) · End-user terms: [TERMS.md](TERMS.md) · Third-party attributions: [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)
