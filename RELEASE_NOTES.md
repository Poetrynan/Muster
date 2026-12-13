# Muster v0.6.0

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.6.0_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.6.0/Muster_0.6.0_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.6.0_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.6.0/Muster_0.6.0_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.6.0_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.6.0/Muster_0.6.0_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.6.0_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.6.0/Muster_0.6.0_x64.dmg) |
| 🐧 Linux (AppImage) | [Muster_0.6.0_amd64.AppImage](https://github.com/Poetrynan/Muster/releases/download/v0.6.0/Muster_0.6.0_amd64.AppImage) |
| 🐧 Linux (Debian/Ubuntu) | [Muster_0.6.0_amd64.deb](https://github.com/Poetrynan/Muster/releases/download/v0.6.0/Muster_0.6.0_amd64.deb) |
| 🏹 Arch Linux (AUR) | `muster-bin` |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised). On Linux, download the `.AppImage` (make executable and run) or install the `.deb` package.

## Highlights

- **Allocate+ Weekly Timetable (`Timetable`)**: Dedicated Week Grid & Agenda workspace auto-synced from the Monash Student Portal, with full Allocate+ `.ics` subscription/file import, live current/next-class countdown card, room locations, clash alerts, and one-click `.ics` export to Apple or Google Calendar.
- **Panopto 5-Minute Lecture Catch-Up**: Fetch Panopto captions silently in the background (with `.srt` / `.vtt` fallback), automatically link downloaded slides for that week, and stream a structured 5-minute brief with clickable `[MM:SS]` jump links straight back to Panopto.
- **Grade Targets, What-If Simulator, WAM & 4.0 GPA Calculator & Handbook Links**: Switch target bands across **P (50%) / C (60%) / D (70%) / HD (80%)**, drag interactive What-If sliders on upcoming assessments, estimate Monash WAM & 4.0 GPA, and open the matching year's Monash Handbook unit page in one click.
- **Cmd/Ctrl+K Offline Local Slide Search & AI Study Cockpit**: Full-text search downloaded PDF, PPTX, DOCX and TXT slides offline from the toolbar; plus Rubric Pre-Check, Exam Cram, one-click AI provider presets with local Ollama auto-detection, and local token/cost tracking.
- **Redesigned UI, Instant Single-RTT Startup & Background SSO Progress**: Glisse UI overhaul with smooth scrolling, cached profile + single-RTT startup session probe (zero flash into Dashboard when signed out), and silent background SSO login with a 6-stage real-time progress bar.
- **Reliability & CI Fixes**: Fixed truncated course names overwriting semester-tagged titles during incremental sync, fixed cross-semester thesis units prematurely hiding current-term courses during semester breaks, added dismissible error banners and timetable sync toasts, and upgraded GitHub CI workflows to `@v7` with automated test gates.

---

# Muster v0.5.10

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.5.10_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.5.10/Muster_0.5.10_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.5.10_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.5.10/Muster_0.5.10_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.5.10_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.5.10/Muster_0.5.10_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.5.10_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.5.10/Muster_0.5.10_x64.dmg) |
| 🐧 Linux (AppImage) | [Muster_0.5.10_amd64.AppImage](https://github.com/Poetrynan/Muster/releases/download/v0.5.10/Muster_0.5.10_amd64.AppImage) |
| 🐧 Linux (Debian/Ubuntu) | [Muster_0.5.10_amd64.deb](https://github.com/Poetrynan/Muster/releases/download/v0.5.10/Muster_0.5.10_amd64.deb) |
| 🏹 Arch Linux (AUR) | [dist-aur/PKGBUILD](https://github.com/Poetrynan/Muster/tree/v0.5.10/dist-aur) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised). On Linux, download the `.AppImage` (make executable and run) or install the `.deb` package.

## Changes

- **Active semester inference now follows Monash's official academic calendar.** A semester stays active through its official results release date (`resultsPublished`), instead of switching by hardcoded month boundaries.
- **No regression to earlier semesters in December.** When the next semester's units have not opened yet after results release, Muster keeps showing the current/latest enrolled semester instead of falling back to an earlier semester from the same year.
- Updated `isTermEnded` and unit/home/assignment/AI views to use the shared Monash academic calendar dates.

---

# Muster v0.5.9

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.5.9_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.5.9/Muster_0.5.9_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.5.9_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.5.9/Muster_0.5.9_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.5.9_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.5.9/Muster_0.5.9_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.5.9_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.5.9/Muster_0.5.9_x64.dmg) |
| 🐧 Linux (AppImage) | [Muster_0.5.9_amd64.AppImage](https://github.com/Poetrynan/Muster/releases/download/v0.5.9/Muster_0.5.9_amd64.AppImage) |
| 🐧 Linux (Debian/Ubuntu) | [Muster_0.5.9_amd64.deb](https://github.com/Poetrynan/Muster/releases/download/v0.5.9/Muster_0.5.9_amd64.deb) |
| 🏹 Arch Linux (AUR) | [dist-aur/PKGBUILD](https://github.com/Poetrynan/Muster/tree/v0.5.9/dist-aur) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised). On Linux, download the `.AppImage` (make executable and run) or install the `.deb` package.

## Changes

- **Four focused shortcuts in the AI Assistant.** Prioritise this week's work, find actions in recent announcements, turn an assessment brief into a submission checklist, or turn marker feedback into changes for your next submission.
- **Self-check alongside the task.** Open the marking criteria from a to-do item when its rubric is available.
- **See deadlines across units.** The All units view gathers upcoming coursework, exams, and new announcement counts.
- Fixed garbled characters when streamed answers split a multi-byte character across chunks.

---

# Muster v0.5.8

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.5.8_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.5.8/Muster_0.5.8_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.5.8_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.5.8/Muster_0.5.8_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.5.8_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.5.8/Muster_0.5.8_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.5.8_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.5.8/Muster_0.5.8_x64.dmg) |
| 🐧 Linux (AppImage) | [Muster_0.5.8_amd64.AppImage](https://github.com/Poetrynan/Muster/releases/download/v0.5.8/Muster_0.5.8_amd64.AppImage) |
| 🐧 Linux (Debian/Ubuntu) | [Muster_0.5.8_amd64.deb](https://github.com/Poetrynan/Muster/releases/download/v0.5.8/Muster_0.5.8_amd64.deb) |
| 🏹 Arch Linux (AUR) | [dist-aur/PKGBUILD](https://github.com/Poetrynan/Muster/tree/v0.5.8/dist-aur) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised). On Linux, download the `.AppImage` (make executable and run) or install the `.deb` package.

## Changes

- **Teaching weeks now follow Monash's academic calendar.** The course overview and study guide count standard semester teaching weeks, skip the mid-semester break, and stop showing a current week when teaching ends.
- Muster caches the calendar for offline use. Courses outside standard semesters can still use dated Moodle module information.

---

# Muster v0.5.7

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.5.7_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.5.7/Muster_0.5.7_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.5.7_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.5.7/Muster_0.5.7_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.5.7_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.5.7/Muster_0.5.7_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.5.7_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.5.7/Muster_0.5.7_x64.dmg) |
| 🐧 Linux (AppImage) | [Muster_0.5.7_amd64.AppImage](https://github.com/Poetrynan/Muster/releases/download/v0.5.7/Muster_0.5.7_amd64.AppImage) |
| 🐧 Linux (Debian/Ubuntu) | [Muster_0.5.7_amd64.deb](https://github.com/Poetrynan/Muster/releases/download/v0.5.7/Muster_0.5.7_amd64.deb) |
| 🏹 Arch Linux (AUR) | [dist-aur/PKGBUILD](https://github.com/Poetrynan/Muster/tree/v0.5.7/dist-aur) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised). On Linux, download the `.AppImage` (make executable and run) or install the `.deb` package.

## Changes

- **Corrected the FIT5222 Project grade breakdown.** Flatland Challenge WARMUP stays in your assignments as a practice activity and no longer uses any of the Project's 32% weight.
- Grade breakdowns now show weighted points separately from each assessment's score percentage.

---

# Muster v0.5.6

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.5.6_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.5.6/Muster_0.5.6_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.5.6_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.5.6/Muster_0.5.6_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.5.6_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.5.6/Muster_0.5.6_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.5.6_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.5.6/Muster_0.5.6_x64.dmg) |
| 🐧 Linux (AppImage) | [Muster_0.5.6_amd64.AppImage](https://github.com/Poetrynan/Muster/releases/download/v0.5.6/Muster_0.5.6_amd64.AppImage) |
| 🐧 Linux (Debian/Ubuntu) | [muster_0.5.6_amd64.deb](https://github.com/Poetrynan/Muster/releases/download/v0.5.6/muster_0.5.6_amd64.deb) |
| 🏹 Arch Linux (AUR) | [dist-aur/PKGBUILD](https://github.com/Poetrynan/Muster/tree/v0.5.6/dist-aur) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised). On Linux, download the `.AppImage` (make executable and run) or install the `.deb` package.

## Changes

- **Monash sites stay signed in.** Muster now ticks Okta's "Keep me signed in" on Monash sign-in pages, so your Monash sign-in survives restarts and Campus Links such as the student portal, WES and the Malaysia helpdesk open without asking again. You can untick it on the sign-in page. The first time you open one of these sites after updating, you may need to sign in once more.
- **The Malaysia helpdesk goes straight to Monash sign-in** instead of stopping at its own sign-in choice page.

---

# Muster v0.5.5

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.5.5_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.5.5/Muster_0.5.5_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.5.5_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.5.5/Muster_0.5.5_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.5.5_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.5.5/Muster_0.5.5_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.5.5_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.5.5/Muster_0.5.5_x64.dmg) |
| 🐧 Linux (AppImage) | [Muster_0.5.5_amd64.AppImage](https://github.com/Poetrynan/Muster/releases/download/v0.5.5/Muster_0.5.5_amd64.AppImage) |
| 🐧 Linux (Debian/Ubuntu) | [muster_0.5.5_amd64.deb](https://github.com/Poetrynan/Muster/releases/download/v0.5.5/muster_0.5.5_amd64.deb) |
| 🏹 Arch Linux (AUR) | [dist-aur/PKGBUILD](https://github.com/Poetrynan/Muster/tree/v0.5.5/dist-aur) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised). On Linux, download the `.AppImage` (make executable and run) or install the `.deb` package.

## Changes

- **Allocate+ and WES open without an extra click.** Allocate+ now goes straight to the student timetable system for the current year, and WES skips its "Current students" page. Both continue to Monash sign-in, which Muster's window has already completed.
- **The new icon shows up after updating.** The installer now asks Windows to refresh its icon cache, so the taskbar and Start menu stop showing the old logo.

---

# Muster v0.5.4

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.5.4_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.5.4/Muster_0.5.4_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.5.4_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.5.4/Muster_0.5.4_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.5.4_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.5.4/Muster_0.5.4_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.5.4_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.5.4/Muster_0.5.4_x64.dmg) |
| 🐧 Linux (AppImage) | [Muster_0.5.4_amd64.AppImage](https://github.com/Poetrynan/Muster/releases/download/v0.5.4/Muster_0.5.4_amd64.AppImage) |
| 🐧 Linux (Debian/Ubuntu) | [muster_0.5.4_amd64.deb](https://github.com/Poetrynan/Muster/releases/download/v0.5.4/muster_0.5.4_amd64.deb) |
| 🏹 Arch Linux (AUR) | [dist-aur/PKGBUILD](https://github.com/Poetrynan/Muster/tree/v0.5.4/dist-aur) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised). On Linux, download the `.AppImage` (make executable and run) or install the `.deb` package.

## Changes

- **No second sign-in from Campus Links.** Monash sites (student portal, WES, Allocate+, eAssessment and others) now open in Muster's own window, which is already signed in. Non-Monash sites still open in your browser. Study-guide source links work the same way.
- **A new, lighter logo.** An open book whose outline forms an M, drawn in thin lines on Monash blue. It replaces the app, taskbar, menu-bar and website icons.
- **ISP Helpdesk merged into the Malaysia helpdesk**, which now also handles Student Pass enquiries.

---

# Muster v0.5.3

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.5.3_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.5.3/Muster_0.5.3_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.5.3_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.5.3/Muster_0.5.3_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.5.3_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.5.3/Muster_0.5.3_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.5.3_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.5.3/Muster_0.5.3_x64.dmg) |
| 🐧 Linux (AppImage) | [Muster_0.5.3_amd64.AppImage](https://github.com/Poetrynan/Muster/releases/download/v0.5.3/Muster_0.5.3_amd64.AppImage) |
| 🐧 Linux (Debian/Ubuntu) | [muster_0.5.3_amd64.deb](https://github.com/Poetrynan/Muster/releases/download/v0.5.3/muster_0.5.3_amd64.deb) |
| 🏹 Arch Linux (AUR) | [dist-aur/PKGBUILD](https://github.com/Poetrynan/Muster/tree/v0.5.3/dist-aur) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised). On Linux, download the `.AppImage` (make executable and run) or install the `.deb` package.

## Changes

- **A quieter sign-in page.** The login screen keeps its two-panel layout but drops the decorative gradients and feature cards. It now shows a small sample of the home screen and a single sign-in button, with plain wording in all four languages.
- **More reliable releases.** Each version now has one release and one update manifest, so in-app updates keep working when a build is retried.

---

# Muster v0.5.2

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.5.2_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.5.2/Muster_0.5.2_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.5.2_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.5.2/Muster_0.5.2_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.5.2_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.5.2/Muster_0.5.2_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.5.2_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.5.2/Muster_0.5.2_x64.dmg) |
| 🐧 Linux (AppImage) | [Muster_0.5.2_amd64.AppImage](https://github.com/Poetrynan/Muster/releases/download/v0.5.2/Muster_0.5.2_amd64.AppImage) |
| 🐧 Linux (Debian/Ubuntu) | [muster_0.5.2_amd64.deb](https://github.com/Poetrynan/Muster/releases/download/v0.5.2/muster_0.5.2_amd64.deb) |
| 🏹 Arch Linux (AUR) | [dist-aur/PKGBUILD](https://github.com/Poetrynan/Muster/tree/v0.5.2/dist-aur) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised). On Linux, download the `.AppImage` (make executable and run) or install the `.deb` package.

## Changes

- **"What's next" on the home page only shows work still ahead.** An item drops off once its deadline passes, once it is submitted or graded on Moodle, or once you tick it done in the study guide. The study guide itself still lists recently overdue work so you can hand it in late.

---

# Muster v0.5.1

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.5.1_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.5.1/Muster_0.5.1_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.5.1_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.5.1/Muster_0.5.1_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.5.1_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.5.1/Muster_0.5.1_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.5.1_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.5.1/Muster_0.5.1_x64.dmg) |
| 🐧 Linux (AppImage) | [Muster_0.5.1_amd64.AppImage](https://github.com/Poetrynan/Muster/releases/download/v0.5.1/Muster_0.5.1_amd64.AppImage) |
| 🐧 Linux (Debian/Ubuntu) | [muster_0.5.1_amd64.deb](https://github.com/Poetrynan/Muster/releases/download/v0.5.1/muster_0.5.1_amd64.deb) |
| 🏹 Arch Linux (AUR) | [dist-aur/PKGBUILD](https://github.com/Poetrynan/Muster/tree/v0.5.1/dist-aur) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised). On Linux, download the `.AppImage` (make executable and run) or install the `.deb` package.

## Changes

- **Unsubmitted assignments no longer show as submitted.** A group assignment for a student not yet in a group says "Nothing has been submitted for this assignment", and Muster read that as submitted. Assignments that were wrongly marked are corrected on the next sync.
- **"Not graded" is no longer read as graded** in the assignment list.
- **Feedback no longer takes screenshots for now.** They reached the developer as unreadable text. Please describe the problem in words; the optional diagnostic report is still attached.

---

# Muster v0.5.0

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.5.0_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.5.0/Muster_0.5.0_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.5.0_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.5.0/Muster_0.5.0_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.5.0_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.5.0/Muster_0.5.0_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.5.0_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.5.0/Muster_0.5.0_x64.dmg) |
| 🐧 Linux (AppImage) | [Muster_0.5.0_amd64.AppImage](https://github.com/Poetrynan/Muster/releases/download/v0.5.0/Muster_0.5.0_amd64.AppImage) |
| 🐧 Linux (Debian/Ubuntu) | [muster_0.5.0_amd64.deb](https://github.com/Poetrynan/Muster/releases/download/v0.5.0/muster_0.5.0_amd64.deb) |
| 🏹 Arch Linux (AUR) | [dist-aur/PKGBUILD](https://github.com/Poetrynan/Muster/tree/v0.5.0/dist-aur) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised). On Linux, download the `.AppImage` (make executable and run) or install the `.deb` package.

## Changes

- **Faster sign-in sync.** Your unit list appears first, and each unit fills in as soon as it finishes. You no longer wait for the slowest one. Dashboard, Unit Info, schedule, recordings and contacts are all filled in the background, so opening a tab no longer starts its own download.
- **Only what changed is downloaded.** Units that have not changed since the last sync are checked with a single request and served from your local copy. Only announcements, recordings and ungraded submission states are refreshed live. Pages shared between sections are downloaded once per sync.
- **More parallel, still polite.** More units and pages load at the same time, with a fixed pace towards Monash servers. If the server is busy, Muster backs off and waits. Opening units and downloading files no longer waits for a running sync.
- **AI study guide.** The AI section is now a course and week guide built from your synced deadlines, statuses and materials, with sources you can open. Facts and urgency work without an API key. A failed generation keeps your last complete guide.
- **Sign out asks first** and keeps this computer's data by default. Signing out also stops a sync that is still running.
- **Loading states instead of empty states.** While data is still syncing, the home page shows placeholders instead of "no deadlines".
- **Report a problem in one click.** The feedback form can attach a diagnostic report that contains no personal data.
- The submission dialog now scrolls properly in small windows.

---

# Muster v0.4.1

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.4.1_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.4.1/Muster_0.4.1_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.4.1_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.4.1/Muster_0.4.1_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.4.1_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.4.1/Muster_0.4.1_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.4.1_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.4.1/Muster_0.4.1_x64.dmg) |
| 🐧 Linux (AppImage) | [Muster_0.4.1_amd64.AppImage](https://github.com/Poetrynan/Muster/releases/download/v0.4.1/Muster_0.4.1_amd64.AppImage) |
| 🐧 Linux (Debian/Ubuntu) | [muster_0.4.1_amd64.deb](https://github.com/Poetrynan/Muster/releases/download/v0.4.1/muster_0.4.1_amd64.deb) |
| 🏹 Arch Linux (AUR) | [dist-aur/PKGBUILD](https://github.com/Poetrynan/Muster/tree/v0.4.1/dist-aur) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised). On Linux, download the `.AppImage` (make executable and run) or install the `.deb` package.

## Changes

- **Accurate grade breakdown.** The first sync after updating now re-reads every unit, so grade progress uses the new assessment data. Categories with the same name (e.g. two "Artefact" rows) stay separate, unused duplicate structures no longer inflate the total, and a weight written in an item's name (e.g. "(15%)") is used.
- **Grades released in the gradebook are picked up** on the next sync, along with the maximum mark needed to turn a raw score into a percentage.
- **Colour legend** for the grade bars, and units with the same name show their term.

---

# Muster v0.4.0

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.4.0_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.4.0/Muster_0.4.0_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.4.0_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.4.0/Muster_0.4.0_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.4.0_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.4.0/Muster_0.4.0_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.4.0_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.4.0/Muster_0.4.0_x64.dmg) |
| 🐧 Linux (AppImage) | [Muster_0.4.0_amd64.AppImage](https://github.com/Poetrynan/Muster/releases/download/v0.4.0/Muster_0.4.0_amd64.AppImage) |
| 🐧 Linux (Debian/Ubuntu) | [muster_0.4.0_amd64.deb](https://github.com/Poetrynan/Muster/releases/download/v0.4.0/muster_0.4.0_amd64.deb) |
| 🏹 Arch Linux (AUR) | [dist-aur/PKGBUILD](https://github.com/Poetrynan/Muster/tree/v0.4.0/dist-aur) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised). On Linux, download the `.AppImage` (make executable and run) or install the `.deb` package.

## Changes

- **One Monash sign-in.** The student portal and Moodle now share a single SSO window, which stays hidden unless Monash asks for your password or MFA.
- **Exams from the student portal.** The exam timetable now comes from home.student.monash and is checked automatically. A portal data problem shows in the exam section instead of blocking sign-in.
- **Grade breakdown.** Each unit's marks are grouped by assessment category, with the mark earned so far and what you still need to reach 50%. Home shows one row per unit; open it for the full breakdown.
- **Fixes.** Grade progress counts only your current units, and exam times display correctly.

---

# Muster v0.3.2

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.3.2_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.3.2/Muster_0.3.2_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.3.2_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.3.2/Muster_0.3.2_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.3.2_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.3.2/Muster_0.3.2_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.3.2_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.3.2/Muster_0.3.2_x64.dmg) |
| 🐧 Linux (AppImage) | [Muster_0.3.2_amd64.AppImage](https://github.com/Poetrynan/Muster/releases/download/v0.3.2/Muster_0.3.2_amd64.AppImage) |
| 🐧 Linux (Debian/Ubuntu) | [muster_0.3.2_amd64.deb](https://github.com/Poetrynan/Muster/releases/download/v0.3.2/muster_0.3.2_amd64.deb) |
| 🏹 Arch Linux (AUR) | [dist-aur/PKGBUILD](https://github.com/Poetrynan/Muster/tree/v0.3.2/dist-aur) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised). On Linux, download the `.AppImage` (make executable and run) or install the `.deb` package.

## Changes

- **Exam timetable on the Dashboard.** Muster now shows your official exam schedule as a dedicated card: date, start time, seat number, room and duration for every exam, with a Today / Tomorrow / "in N days" badge that flips to "Passed" once an exam is over. The timetable is fetched from the Monash exam timetable service using your existing Monash session (a short in-app sign-in verifies it once), cached locally, and localised in all four UI languages.
- **Submitted work no longer stays "pending".** The v0.3.0 fingerprint sync skipped a course entirely whenever its main page was unchanged — but a submission or grade release never changes the main page, so freshly submitted assignments and quizzes could keep showing "Pending" no matter how often you synced, and one flaky-VPN sync (dropped detail-page requests) could freeze a wrong status indefinitely. Sync now re-verifies the detail pages of every not-yet-graded assessment even when the course itself is fingerprint-skipped, so submissions and released grades appear on the next refresh. Failed re-checks no longer stick either: they are logged and retried on the next sync instead of being frozen.
- **Assignments now show for every course, not just one.** The assessment list was hard-coded to the MST template's section number (`section=56`). Courses built on a different template quietly parsed to zero items, so only MST-layout courses showed assignments at all. The Assessments section is now discovered from each course's own navigation (falling back to the course main page and to section 56), zero-item courses are reported in the log, and a cross-course id collision in the assignment merge (assessment-widget category rows share the same section ids across courses) can no longer overwrite other courses' entries.

---

# Muster v0.3.1

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.3.1_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.3.1/Muster_0.3.1_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.3.1_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.3.1/Muster_0.3.1_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.3.1_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.3.1/Muster_0.3.1_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.3.1_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.3.1/Muster_0.3.1_x64.dmg) |
| 🐧 Linux (AppImage) | [Muster_0.3.1_amd64.AppImage](https://github.com/Poetrynan/Muster/releases/download/v0.3.1/Muster_0.3.1_amd64.AppImage) |
| 🐧 Linux (Debian/Ubuntu) | [muster_0.3.1_amd64.deb](https://github.com/Poetrynan/Muster/releases/download/v0.3.1/muster_0.3.1_amd64.deb) |
| 🏹 Arch Linux (AUR) | [dist-aur/PKGBUILD](https://github.com/Poetrynan/Muster/tree/v0.3.1/dist-aur) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised). On Linux, download the `.AppImage` (make executable and run) or install the `.deb` package.

## Changes

- **Fixed automatic updates on macOS.** The release pipeline built the macOS bundles with `--bundles dmg`, which produces a DMG but not the `.app.tar.gz` archive the updater actually installs. Because the release manifest is assembled from the artifacts that exist, `latest.json` shipped without any `darwin-*` entry, and every Mac failed to update with `None of the fallback platforms '["darwin-aarch64-app", "darwin-aarch64"]' were found in the response 'platforms' object`. The macOS bundles now include the `app` target, so the updater archive is built and published.
- **The release pipeline now verifies the manifest.** Before a release is considered good, the workflow asserts that `latest.json` contains an entry for every supported platform. A missing platform previously failed silently — each platform build succeeds on its own, so nothing noticed — and left those users with no way to update.

There are no application changes in this release: v0.3.1 behaves exactly like v0.3.0. It exists to repair the macOS update channel so Apple Silicon and Intel users receive future versions automatically again. If you are on macOS, please install this version manually once — after that, updates will work as normal.

---

# Muster v0.3.0

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.3.0_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.3.0/Muster_0.3.0_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.3.0_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.3.0/Muster_0.3.0_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.3.0_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.3.0/Muster_0.3.0_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.3.0_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.3.0/Muster_0.3.0_x64.dmg) |
| 🐧 Linux (AppImage) | [Muster_0.3.0_amd64.AppImage](https://github.com/Poetrynan/Muster/releases/download/v0.3.0/Muster_0.3.0_amd64.AppImage) |
| 🐧 Linux (Debian/Ubuntu) | [muster_0.3.0_amd64.deb](https://github.com/Poetrynan/Muster/releases/download/v0.3.0/muster_0.3.0_amd64.deb) |
| 🏹 Arch Linux (AUR) | [dist-aur/PKGBUILD](https://github.com/Poetrynan/Muster/tree/v0.3.0/dist-aur) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised). On Linux, download the `.AppImage` (make executable and run) or install the `.deb` package.

## Changes

- **New sync engine — ChangeSignature:** each course is now probed with a single lightweight request. If nothing changed since the last sync, the course is skipped entirely; only genuinely updated parts are re-fetched. This cuts Moodle requests per sync by well over half while keeping deadlines and announcements equally fresh.

---

# Muster v0.2.10

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.2.10_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.2.10/Muster_0.2.10_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.2.10_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.2.10/Muster_0.2.10_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.2.10_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.2.10/Muster_0.2.10_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.2.10_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.2.10/Muster_0.2.10_x64.dmg) |
| 🐧 Linux (AppImage) | [Muster_0.2.10_amd64.AppImage](https://github.com/Poetrynan/Muster/releases/download/v0.2.10/Muster_0.2.10_amd64.AppImage) |
| 🐧 Linux (Debian/Ubuntu) | [muster_0.2.10_amd64.deb](https://github.com/Poetrynan/Muster/releases/download/v0.2.10/muster_0.2.10_amd64.deb) |
| 🏹 Arch Linux (AUR) | [dist-aur/PKGBUILD](https://github.com/Poetrynan/Muster/tree/v0.2.10/dist-aur) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised). On Linux, download the `.AppImage` (make executable and run) or install the `.deb` package.

## Fixes

- **Campus Links — Student Portal URL corrected:** the portal card now opens `home.student.monash`, the actual student portal address.

---

# Muster v0.2.9

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.2.9_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.2.9/Muster_0.2.9_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.2.9_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.2.9/Muster_0.2.9_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.2.9_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.2.9/Muster_0.2.9_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.2.9_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.2.9/Muster_0.2.9_x64.dmg) |
| 🐧 Linux (AppImage) | [Muster_0.2.9_amd64.AppImage](https://github.com/Poetrynan/Muster/releases/download/v0.2.9/Muster_0.2.9_amd64.AppImage) |
| 🐧 Linux (Debian/Ubuntu) | [muster_0.2.9_amd64.deb](https://github.com/Poetrynan/Muster/releases/download/v0.2.9/muster_0.2.9_amd64.deb) |
| 🏹 Arch Linux (AUR) | [dist-aur/PKGBUILD](https://github.com/Poetrynan/Muster/tree/v0.2.9/dist-aur) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised). On Linux, download the `.AppImage` (make executable and run) or install the `.deb` package.

## Fixes

- **Critical stability fix:** Launching the app multiple times (or during an update install) could spawn parallel instances; combined with the previous launch-time auto-update this cascaded into dozens of windows and could freeze the machine. Fixed on both fronts:
  - **Single-instance lock:** launching Muster again now simply brings the existing window to the front.
  - **Updates are now opt-in:** the app no longer installs updates silently in the background — when a new version is found you'll see a banner and install with one explicit click.

---

# Muster v0.2.8

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.2.8_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.2.8/Muster_0.2.8_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.2.8_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.2.8/Muster_0.2.8_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.2.8_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.2.8/Muster_0.2.8_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.2.8_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.2.8/Muster_0.2.8_x64.dmg) |
| 🐧 Linux (AppImage) | [Muster_0.2.8_amd64.AppImage](https://github.com/Poetrynan/Muster/releases/download/v0.2.8/Muster_0.2.8_amd64.AppImage) |
| 🐧 Linux (Debian/Ubuntu) | [muster_0.2.8_amd64.deb](https://github.com/Poetrynan/Muster/releases/download/v0.2.8/muster_0.2.8_amd64.deb) |
| 🏹 Arch Linux (AUR) | [dist-aur/PKGBUILD](https://github.com/Poetrynan/Muster/tree/v0.2.8/dist-aur) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised). On Linux, download the `.AppImage` (make executable and run) or install the `.deb` package.

## Fixes

- **Campus Links — Corrected URLs:** Fixed WES (now `my.monash.edu.au/wes`), Allocate+ and Special Consideration to point to their official Monash pages. The careers card now opens the student Careers & Employability portal with updated guidance on internships, workshops and job opportunities.

---

# Muster v0.2.7

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.2.7_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.2.7/Muster_0.2.7_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.2.7_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.2.7/Muster_0.2.7_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.2.7_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.2.7/Muster_0.2.7_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.2.7_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.2.7/Muster_0.2.7_x64.dmg) |
| 🐧 Linux (AppImage) | [Muster_0.2.7_amd64.AppImage](https://github.com/Poetrynan/Muster/releases/download/v0.2.7/Muster_0.2.7_amd64.AppImage) |
| 🐧 Linux (Debian/Ubuntu) | [muster_0.2.7_amd64.deb](https://github.com/Poetrynan/Muster/releases/download/v0.2.7/muster_0.2.7_amd64.deb) |
| 🏹 Arch Linux (AUR) | [dist-aur/PKGBUILD](https://github.com/Poetrynan/Muster/tree/v0.2.7/dist-aur) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised). On Linux, download the `.AppImage` (make executable and run) or install the `.deb` package.

## Features & Improvements

- **Campus Links — Full Localisation:** The Campus Links directory is now fully localised in English, 简体中文, 日本語 and 한국어 — every site name, description and explainer is translated in all four languages.
- **Four New Sites:** Added the Malaysia campus ISP Helpdesk (student pass/visa tickets), MUM Helpdesk (one-stop desk with a rich knowledge base), the Fees & Payments hub and the Malaysia fee payment methods guide — 19 sites in total.
- **Clearer Naming:** The sidebar entry is now "Campus Links" (校园导航) to better reflect what it is.

---

# Muster v0.2.6

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.2.6_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.2.6/Muster_0.2.6_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.2.6_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.2.6/Muster_0.2.6_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.2.6_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.2.6/Muster_0.2.6_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.2.6_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.2.6/Muster_0.2.6_x64.dmg) |
| 🐧 Linux (AppImage) | [Muster_0.2.6_amd64.AppImage](https://github.com/Poetrynan/Muster/releases/download/v0.2.6/Muster_0.2.6_amd64.AppImage) |
| 🐧 Linux (Debian/Ubuntu) | [muster_0.2.6_amd64.deb](https://github.com/Poetrynan/Muster/releases/download/v0.2.6/muster_0.2.6_amd64.deb) |
| 🏹 Arch Linux (AUR) | [dist-aur/PKGBUILD](https://github.com/Poetrynan/Muster/tree/v0.2.6/dist-aur) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised). On Linux, download the `.AppImage` (make executable and run) or install the `.deb` package.

## Features & Improvements

- **Quick Links Hub:** New sidebar tab collecting 15 essential Monash student websites — Student Portal, WES, Allocate+, Ed, eAssessment, Special Consideration, Ask.monash, Library, M-Pass, CareerConnect, StudentVIP and campus societies — each with its real site icon (Monash crest fallback), grouped into 5 categories.
- **Category Filter & Search:** Filter sites by category and search by name, description or domain.
- **Site Info Dialog:** The info icon on each card opens a centered dialog explaining what the site is for, with a direct "Open website" action.

---

# Muster v0.2.5

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.2.5_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.2.5/Muster_0.2.5_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.2.5_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.2.5/Muster_0.2.5_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.2.5_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.2.5/Muster_0.2.5_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.2.5_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.2.5/Muster_0.2.5_x64.dmg) |
| 🐧 Linux (AppImage) | [Muster_0.2.5_amd64.AppImage](https://github.com/Poetrynan/Muster/releases/download/v0.2.5/Muster_0.2.5_amd64.AppImage) |
| 🐧 Linux (Debian/Ubuntu) | [muster_0.2.5_amd64.deb](https://github.com/Poetrynan/Muster/releases/download/v0.2.5/muster_0.2.5_amd64.deb) |
| 🏹 Arch Linux (AUR) | [dist-aur/PKGBUILD](https://github.com/Poetrynan/Muster/tree/v0.2.5/dist-aur) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised). On Linux, download the `.AppImage` (make executable and run) or install the `.deb` package.

## Features & Improvements

- **Official Linux Support:**
  - **WebKitGTK SSO Integration:** Enabled cross-platform SSO cookie extraction and session injection for Linux WebKitGTK (`libwebkit2gtk-4.1`), providing the same one-click Monash Moodle authentication and in-app browsing experience as Windows and macOS.
  - **Prebuilt Linux Packages:** Release pipeline now automatically builds `.AppImage` and `.deb` (Debian/Ubuntu) binaries on Ubuntu 22.04 LTS.
  - **Arch Linux AUR Recipe:** Added official `PKGBUILD` and documentation under `dist-aur/` for Arch Linux users to install `muster-bin` via `makepkg -si`.
  - **Distro Detection & Diagnostic Telemetry:** Linux diagnostics now detect distribution names directly from `/etc/os-release` (e.g. Ubuntu, Fedora, Arch Linux).
  - **In-App Updater for Linux:** Added Linux desktop platform detection and asset selection prioritizing `.AppImage` and `.deb`.

---

# Muster v0.2.4

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.2.4_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.2.4/Muster_0.2.4_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.2.4_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.2.4/Muster_0.2.4_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.2.4_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.2.4/Muster_0.2.4_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.2.4_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.2.4/Muster_0.2.4_x64.dmg) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised).

## Fixes & Improvements

- **Active-Language Date & Time Formatting:**
  - **Fixed OS-Locale Fallback in UI Cards:** Resolved an issue where deadline timeline cards (e.g. "Due in the next 7 days") and badges rendered month/day dates using the host operating system's locale (e.g. displaying `9月18日` on English UI when running on Chinese Windows) due to passing `undefined` to `toLocaleDateString`.
  - **Strict Multi-Language Locale Alignment:** Dates and timestamps now strictly follow the active application language: displaying `Sep 18` in English, `9月18日` in Chinese and Japanese, and `9월 18일` in Korean.
  - **System Reminders & Notifications:** Synchronized due date notification banners and AI priorities generation timestamps to format using the user's active language choice.
- **Landing Page & Web Presence Polish:**
  - **Script Resilience & Syntax Correction:** Fixed unescaped quotation marks in localized footer strings that blocked JavaScript initialization on the landing page.
  - **Progressive Reveal Enhancement:** Ensured all landing page sections and cards remain immediately legible and accessible across browsers and network environments.
  - **Showcase SVGs & Authentic Copy:** Updated UI preview mockups and multi-language copywriting across Chinese, Japanese, and Korean landing page variants to accurately reflect the v0.2.3+ standalone AI cockpit navigation.

---

# Muster v0.2.3

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.2.3_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.2.3/Muster_0.2.3_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.2.3_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.2.3/Muster_0.2.3_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.2.3_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.2.3/Muster_0.2.3_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.2.3_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.2.3/Muster_0.2.3_x64.dmg) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised).

## AI Assistant — a real cockpit, not a chat box

- **Unified AI Hub:** All AI features moved into a first-class sidebar entry. Four capabilities on one screen: cross-course priorities, per-course summaries, in-course Q&A, and study plans — with a course-scope switcher (current semester only). The old in-course AI tab and dashboard card are gone.
- **Structured output:** Summaries now render as actionable cards — checkable to-do list, priority badges, weekly focus — instead of a wall of text. A hidden JSON appendix drives the cards; parsing failures degrade gracefully to plain Markdown.
- **Cited Q&A:** Ask about announcements, unit guides, and assignment specs. Answers carry numbered source citations with a confidence badge. Week queries work across languages ("第六周" matches "Week 6"). Current teaching week is injected from the course dashboard, so the AI stops recommending Week 2 in Week 8.
- **Freshness engine:** Every summary/plan is stamped with a data hash. When course content changes, the card flips to a "stale" banner and regenerates automatically (or on demand) — no more acting on last week's summary.
- **Study plans persist:** Day-by-day plan checklists survive restarts.
- **Humanized errors:** API failures are translated into plain-language, actionable messages (bad key, wrong base URL, rate limit, provider dropped mid-answer) with raw details tucked into a collapsible "Technical details" section.

## Fixes

- **Stream reliability:** Root-caused "error decoding response body" — the AI client's 60s whole-request timeout killed reasoning models mid-thought. Replaced with connect (15s) + idle-read (120s) timeouts; no total cap on generation.
- **Semester accuracy:** Assignments from past semesters no longer show as "Overdue". Term-end detection now uses the Monash academic calendar, plus a staleness fallback for truncated Moodle course names.
- **Term-aware scope:** AI Hub and Q&A only serve current-semester courses; portal pages are excluded.
- **Markdown tables:** AI-generated GFM tables now render as real tables (headers, zebra rows, alignment, inline formatting).
- **Sidebar dot:** The AI entry dot now only signals stale generated content — it never nags about features you haven't used yet.

---

# Muster v0.2.2

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.2.2_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.2.2/Muster_0.2.2_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.2.2_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.2.2/Muster_0.2.2_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.2.2_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.2.2/Muster_0.2.2_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.2.2_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.2.2/Muster_0.2.2_x64.dmg) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised).

## Fixes & Improvements

- **Accurate Calendar-Day Due Date Calculations (`getCalendarDayDiff`):**
  - **Fixed False "Due Tomorrow" Badges:** Resolved a critical date calculation bug where assignments due later today were erroneously labeled as "Tomorrow" (or "1 day left"). The root cause—performing floating-point division on millisecond timestamps combined with `Math.ceil`—caused any active deadline with less than 24 hours remaining to round up to `1`.
  - **Local Midnight Calendar Day Comparison:** Introduced a standardized `getCalendarDayDiff` helper in `src/lib/utils.ts` that aligns both the target deadline and base reference time to local midnight (`00:00:00.000`), accurately categorizing deadlines into `0` (Due Today), `1` (Tomorrow), `2..7` (Due in N days), and `< 0` (Overdue).
  - **Assignments Page Due Date Buckets:** Fixed assignment category grouping in `AssignmentsPage.tsx` (`bucketOf`), ensuring assignments due today correctly land in the "Due Today" bucket instead of falling through to "Due This Week".
  - **Consistent Badges & Sidebar Countdown:** Synchronized assignment card badges and the upcoming deadline countdown in the sidebar to display "Due Today" when an item is due today, and "Tomorrow" when due the next calendar day.
  - **Dashboard Calendar Timeline Alignment:** Aligned the timeline grouping under the Calendar tab to respect calendar day boundaries rather than rolling 24-hour windows.

---

# Muster v0.2.1

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.2.1_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.2.1/Muster_0.2.1_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.2.1_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.2.1/Muster_0.2.1_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.2.1_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.2.1/Muster_0.2.1_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.2.1_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.2.1/Muster_0.2.1_x64.dmg) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised).

## Hotfix

- **Active Semester Course Scoping (Blazing Fast Sync):**
  - **Bypassed Historical Past-Semester Courses:** In incremental sync mode, Muster now automatically scopes deep network requests to the student's current active semester units (and any uncached/pinned units). Completed courses from past years/semesters already stored in IndexedDB are completely bypassed, eliminating over 160 redundant HTTP requests per sync.
  - **Live Progress Counter:** The progress indicator now displays the true active course queue (e.g., `1/4` instead of `1/12`), completing synchronization in 3–5 seconds.
- **Fixed MST Focus Week Selector:**
  - Robustly detects the active teaching week on Monash MST templates by inspecting `.mst-current-focus-nav-item-current` and its child `<h5>Week X</h5>` tags. This activates the `Week N-1` rolling window buffer so historical weeks within active courses are accurately skipped.

---

# Muster v0.2.0

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.2.0_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.2.0/Muster_0.2.0_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.2.0_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.2.0/Muster_0.2.0_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.2.0_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.2.0/Muster_0.2.0_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.2.0_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.2.0/Muster_0.2.0_x64.dmg) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised).

## What's new

- **Smart Incremental Sync & Permanent Cache Architecture (Major Architecture Evolution):**
  - **Dynamic Rolling Window Syncing:** Rather than exhaustively re-scraping all 12+ weeks of semester course materials on every sync, Muster now calculates the current academic focus week (e.g. Week 6) and applies a rolling inspection buffer (`Week N-1` and onwards). Past fixed weeks (e.g. Weeks 1–5) are permanently cached in local IndexedDB storage, eliminating redundant network overhead.
  - **Zero-Loss Map-Based Upsert:** Transitioned frontend state management from destructive "whole-array replacement" to a lossless, ID-keyed Map merge (`upsertCoursesWithPermanentCache`). Even during partial or scoped synchronization, past course resources, grades, and submissions are preserved indefinitely without flickering or dropping.
  - **Selective Deep Assessment Enrichment:** Assignments and quizzes belonging to past, immutable weeks bypass detailed submission-status and feedback roundtrips, reducing Moodle HTTP requests by over 65% and vastly improving sync speed.
  - **Full Manual Override:** Added a "Force Full Sync" option under Settings alongside the lightning-fast default incremental sync, giving users complete autonomy whenever they need a clean-slate rebuild.

## Fixes

- **Fixed Course "Open in browser" Link:** Resolved an issue where course card action menus routed to `lms.monash.edu` (which redirected to South Africa enrolment portals or triggered auth loops). Fixed to target official `learning.monash.edu` directly preserving SSO credentials.
- **Enforced Read-Only Contact Email in Feedback:** Contact email is now strictly prefilled from the authenticated student profile and read-only, preventing incomplete or untraceable bug reports.
- **Diagnostic Snapshot in Bug Reports:** Diagnostic course metadata (code, term, total resources, assignments count) is bundled with feedback submissions so that user issues like missing sections can be diagnosed instantly.

---

# Muster v0.1.20

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.1.20_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.1.20/Muster_0.1.20_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.1.20_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.1.20/Muster_0.1.20_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.1.20_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.20/Muster_0.1.20_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.1.20_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.20/Muster_0.1.20_x64.dmg) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised).

## Fixes

- **Fixed course "Open in browser" link target.** Course card action menus previously targeted the legacy `lms.monash.edu` domain (which routed to unrelated South Africa enrolment pages or prompted for re-login). Corrected to the official `learning.monash.edu` domain, seamlessly preserving your active SSO session and navigating directly to your enrolled course page.
- **Feedback email field is now read-only.** The contact email is prefilled from your logged-in account and displayed as a grayed-out field — no longer editable.

---

# Muster v0.1.19

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.1.19_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.1.19/Muster_0.1.19_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.1.19_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.1.19/Muster_0.1.19_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.1.19_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.19/Muster_0.1.19_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.1.19_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.19/Muster_0.1.19_x64.dmg) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised).

## What's new

- **Notification center course filter chips.** Quickly filter announcements by specific course with pill-style chips showing per-course counts. Only appears when notifications span multiple courses.
- **Feedback panel image attachments.** Paste screenshots via Ctrl+V, drag-and-drop, or click-to-attach (up to 5 images). Images are automatically compressed to stay within submission limits. Click thumbnails for full-size preview with prev/next navigation.

## Fixes

- **Settings page no longer scrolls the sidebar.** Fixed a layout bug where the settings sidebar (with tab highlights) moved when scrolling content. The page now uses a fixed-height layout with only the content area scrolling.
- **Auto-sync no longer loops infinitely.** Fixed a React effect dependency cycle that caused continuous background syncing when "Sync on launch" was enabled.
- **New users sync correctly on first login.** Fixed a race condition where the initial sync could be skipped or have its progress banner prematurely cleared.
- **Notification settings now work correctly.** Due-date reminders, new announcement alerts, and new resource alerts now trigger properly after sync completes instead of running against an empty store on mount.
- **No more repeat notifications on login.** First sync after login establishes a baseline; only genuinely new content triggers alerts on subsequent syncs.
- **Event listener leak fixed.** Resolved a race condition in dev mode (React StrictMode) where progress event listeners could duplicate.
- **Settings page cleanup.** Removed "Group downloads by course" and "Open folder after download" toggles. The sensible behavior (organize downloads into per-course/week subfolders, reveal in file manager after download) is now hardcoded.

---

# Muster v0.1.18

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.1.18_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.1.18/Muster_0.1.18_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.1.18_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.1.18/Muster_0.1.18_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.1.18_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.18/Muster_0.1.18_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.1.18_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.18/Muster_0.1.18_x64.dmg) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised).

## What's new

- **Full Mid-Year & Cross-Year Thesis Support.** Supports all Monash cross-term patterns including mid-year intake theses spanning cross-year (`S2 YYYY - S1 (YYYY+1)`). Current active semester intelligently includes all regular semester courses and in-progress thesis units.
- **Fixed Download Settings Layout.** Resolved broken flex row layout where "Organize downloads by course" and "Group downloads by week" were jammed into the same horizontal space. Options now render on distinct, cleanly aligned full-width rows.
- **Mandatory Feedback Email & Course Diagnostic Snapshot.** Feedback submissions now strictly require a valid contact email (pre-filled with the student's logged-in email). Submissions also securely attach synced course summary metadata to allow immediate debugging of missed courses without guessing.

---

# Muster v0.1.17

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.1.17_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.1.17/Muster_0.1.17_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.1.17_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.1.17/Muster_0.1.17_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.1.17_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.17/Muster_0.1.17_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.1.17_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.17/Muster_0.1.17_x64.dmg) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised).

## What's new

- **Course Management & Semester Classification (Issue #10).** Intelligent parsing for all Monash term patterns (`S1 YYYY`, `S2 YYYY`, cross-term `S1 YYYY - S2 YYYY`, and Summer/Winter). The Courses view now features a smart segmented pill filter (`⭐ Current Term`, historical semesters, `All`, and `Ignored`).
- **Course Pinning & Ignoring.** Added a quick action menu (`···`) on course cards to pin priority units to the top of the grid or hide completed/withdrawn courses.
- **Dedicated Ignored Courses Management.** Restorable at any time from the Courses tab `[ 🚫 Ignored (N) ]` or under Settings $\rightarrow$ Appearance with one-click full restore.
- **Full-link Dashboard & Deadline Isolation.** Hidden courses are automatically excluded from the "Next 7 Days" timeline, pending assignment counters, and total course metrics to eliminate academic noise.
- **Translucent Luminous Due Soon Card.** Fixed dark-mode muddy brown color mixing on the Assignments page sidebar, upgrading to a crisp modern luminous amber warning card.
- **Fixed Persistent 100% Auto-Sync Banner.** Resolved state race where the sync progress banner remained visible after sync finished while background auxiliary endpoints were awaiting.

---

# Muster v0.1.16

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.1.16_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.1.16/Muster_0.1.16_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.1.16_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.1.16/Muster_0.1.16_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.1.16_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.16/Muster_0.1.16_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.1.16_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.16/Muster_0.1.16_x64.dmg) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised).

## What's new

- **Precise "Week N" subfolder organization.** Course materials downloaded via single download, course batch download, or dashboard cards are now neatly structured into clean `<downloadPath>/<CourseCode>/Week N/<File>` folders instead of full raw section labels.
- **Robust week number extraction.** Recognizes `Week N`, `Wk N`, and `第N周` patterns, with graceful fallback to sanitized section folders for special topics (e.g. Orientation, Setup) and course root for uncategorized files.
- **Fixed deadline shadowing in "Next 7 Days" timeline.** Real assignments with exact due dates and submission statuses now take precedence over calendar events, preventing zero-timestamp calendar entries from shadowing upcoming deadlines.
- **Moodle calendar parser resilience.** Scraper now extracts `data-month` and `data-year` independently regardless of HTML attribute ordering in Moodle month views.

---

# Muster v0.1.15

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.1.15_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.1.15/Muster_0.1.15_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.1.15_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.1.15/Muster_0.1.15_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.1.15_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.15/Muster_0.1.15_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.1.15_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.15/Muster_0.1.15_x64.dmg) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised).

## What's new

- **A failed sync can no longer wipe your cached data.** When a sync dies halfway (session expiry, network drop), the empty result was overwriting good cached assignments/resources. The cache is now kept and only replaced by a real result.
- **Diagnostic line on the empty "Next 7 days" card** (assignments count / parsed-date counts / calendar timestamps) to make any remaining grouping issue instantly traceable.

---

# Muster v0.1.14

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.1.14_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.1.14/Muster_0.1.14_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.1.14_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.1.14/Muster_0.1.14_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.1.14_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.14/Muster_0.1.14_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.1.14_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.14/Muster_0.1.14_x64.dmg) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised).

## What's new

- **The "Next 7 days" card works on cached data.** Deadlines cached before v0.1.11 carried no parsed date, so the card showed "no upcoming deadlines" until the next sync. Card, buckets and countdown chips now share one lenient date parser — cached data is grouped correctly without waiting for a sync.

---

# Muster v0.1.13

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.1.13_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.1.13/Muster_0.1.13_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.1.13_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.1.13/Muster_0.1.13_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.1.13_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.13/Muster_0.1.13_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.1.13_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.13/Muster_0.1.13_x64.dmg) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised).

## What's new

- **Week folders apply to single downloads too.** The per-week subfolder feature missed the single-file download button on the course materials page — only batch downloads were grouped, so files landed flat in the course folder. Every download path is grouped now.

---

# Muster v0.1.12

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.1.12_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.1.12/Muster_0.1.12_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.1.12_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.1.12/Muster_0.1.12_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.1.12_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.12/Muster_0.1.12_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.1.12_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.12/Muster_0.1.12_x64.dmg) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised).

## What's new

- **Grades display correctly again.** Quiz detail pages carry lines like "Available 30/08/26" that were being read as a "30 / 08" grade and even flipped the status to "Graded". Date-shaped look-alikes are now skipped, so real grades show and an ungraded quiz stays honestly "Submitted".

---

# Muster v0.1.11

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.1.11_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.1.11/Muster_0.1.11_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.1.11_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.1.11/Muster_0.1.11_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.1.11_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.11/Muster_0.1.11_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.1.11_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.11/Muster_0.1.11_x64.dmg) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised).

## What's new

- **Assignments land in the right bucket.** Moodle appends labels like "Due tomorrow" to deadlines that are close, which broke the due-date parser — assignments due tomorrow (or already past) piled up under "Later". The buckets (Overdue / This week / Later …) are correct now, and a due date that still can't be parsed never falls into the wrong group.
- **Updates download themselves.** A new release is fetched in the background as soon as it is detected — the banner turns into a progress bar, then a Restart button. Transient network failures are retried, and if something still fails the actual reason is shown instead of silently dumping you on the release page.
- **Faster syncs.** The global request pacing and course-level concurrency were retuned, cutting a full sync roughly in half.

---

# Muster v0.1.10

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.1.10_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.1.10/Muster_0.1.10_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.1.10_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.1.10/Muster_0.1.10_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.1.10_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.10/Muster_0.1.10_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.1.10_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.10/Muster_0.1.10_x64.dmg) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised).

## What's new

- **Downloads open properly now.** Two fixes: files are no longer saved as the web page instead of the real document (Moodle `view.php` links now redirect to the actual file), and file names with non-ASCII characters are parsed correctly — previously they could end up with a broken name on macOS and refuse to open.
- **Downloads grouped by week.** Each week's files now land in their own subfolder (e.g. `Week 1`) inside the course folder — toggle it off in Settings → Downloads if you prefer a flat layout.

---

# Muster v0.1.9

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.1.9_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.1.9/Muster_0.1.9_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.1.9_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.1.9/Muster_0.1.9_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.1.9_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.9/Muster_0.1.9_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.1.9_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.9/Muster_0.1.9_x64.dmg) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised).

## What's new

- **Search the whole app from the top bar.** Type to search across courses, assignments, resources and announcements — results are grouped, and one click takes you straight there.
- **Batch download now shows its work.** Live progress (`3/12`) on the button, a clear done/skipped/failed summary when it finishes, and correct accessibility labels on every checkbox.
- **The cache quota crash is gone.** Course data is now cached in IndexedDB instead of localStorage, so large caches no longer hit the WebView storage limit — this fixes the `quota has been exceeded` error that appeared after a successful sync.

---

# Muster v0.1.8

## Download

| Platform | File |
|---|---|
| 🪟 Windows (recommended) | [Muster_0.1.8_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.1.8/Muster_0.1.8_x64-setup.exe) |
| 🪟 Windows (MSI) | [Muster_0.1.8_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.1.8/Muster_0.1.8_x64_en-US.msi) |
| 🍏 macOS Apple Silicon | [Muster_0.1.8_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.8/Muster_0.1.8_aarch64.dmg) |
| 🍏 macOS Intel | [Muster_0.1.8_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.8/Muster_0.1.8_x64.dmg) |

On Windows prefer the `-setup.exe`. On macOS you will need to allow the app on first launch (it is not notarised).

## What's new

- **Updates install themselves now.** Click **Update Now** in the app, watch the progress bar, click **Restart Now**. No browser, no hunting for an installer. This is the last version you have to install by hand.
- **Grades finally show up.** Marked assignments were stuck on "submitted" because Monash displays grades as `76.00 (D)` and the parser only understood `8 / 10`. All Moodle grade formats now work, including assignments marked with the score hidden.
- **Last semester's work gets out of the way.** Finished units now collapse into a "Past courses" group instead of sitting in your active list.
- **Batch download.** Select multiple resources — or a whole unit — and download them in one go, skipping files you already have.
- **Auto-sync on launch actually runs.** A failed sync used to silently block the next hour of syncing, and on some machines the startup sync never fired at all. New users saw an empty Dashboard.

## Worth knowing

- **Auto update starts from here.** v0.1.8 is the first build that contains the updater, so this one is a manual install. From v0.1.8 onward it is automatic.
- **Known issue:** if your Moodle session expires, the app keeps showing the last synced data without telling you. If things look stale, sign out and back in. A "session expired" banner is planned.

<details>
<summary><b>Full changelog</b> — 16 bug fixes, 5 new features, test results, technical detail</summary>

## Bug Fixes
- Settings → Sync button now gives feedback (it used to be a fire-and-forget no-op): it awaits the full sync, writes data back into the store, and shows a success/failure toast
- Sync button state now survives navigation — switching to another page mid-sync no longer resets the button to its idle look; the spinner/"Syncing…" state is driven by the global store and persists across tabs (was lost on component unmount)
- Settings → AI provider cards: the "Get API key / Auto-fill" buttons are now bottom-aligned across both cards regardless of description length
- Confirm dialogs no longer swallow clicks during their exit animation — after closing a dialog (e.g. "Clear all local data") the backdrop kept intercepting clicks for 200ms while fading out, so clicking a sidebar tab right after could land on the neighbor tab instead; the overlay now releases pointer events as soon as it starts closing
- **Launch auto-sync is reliable again** — root cause was two compounding defects:
  1. The cooldown timestamp (`lastAutoSyncAt`) was written *before* the sync started, so a failed sync still stamped it and suppressed every subsequent launch auto-sync for the next hour (fresh users saw a blank Dashboard until they hit manual sync);
  2. The startup sync was deferred via `requestIdleCallback`, which can stay pending indefinitely under Tauri's WebView2 (no idle period detected / background throttling), so `load()` never ran for users without cached data.
  Fix: the timestamp is now stamped only after a successful sync (all three sync entry points), and the startup sync uses a guaranteed `setTimeout(0)` instead of idle callbacks. "Render cached data first" is preserved.
- More robust submission/grade detection via table-based parsing — rubric pages that say "No submission" in the table heading but actually have "Submitted for grading" in the status cell now parse correctly
- Narrowed grade/submission regex to English-only patterns — tighter, more precise matching on Monash (English) Moodle
- Fixed graded assignments showing as "submitted" — root cause was keyword-match priority in `determine_assignment_status` (submitted was checked before graded, and Moodle often renders both keywords in one row); now graded takes precedence. Also preserves the parsed grade through the detail-page and gradebook enrichment pass so the list card shows the full "X / Y" score.
- Submitted/Graded assignments now have their own independent buckets and tabs instead of being mixed into the urgency-time buckets (overdue / thisWeek / nextWeek…) — fixes the logical contradiction of a "submitted" assignment still showing a due-date countdown
- Dashboard pending count and the Assignments sidebar pending count are now aligned — both use the same four rules (exclude submitted/graded, exclude non-submittable items, exclude ended terms, include overdue)
- Fixed TS2367 compile error caused by TypeScript type narrowing — `overdue` is a frontend-derived state (not a backend enum value) and must be compared after calling `getEffectiveAssignmentStatus()`, not against the raw `a.status` enum directly
- **Graded assignments still showed as "submitted" — the real fix.** The earlier fix in this release corrected keyword priority in `determine_assignment_status`, but that function belongs to the legacy `mod/assign/index.php` path; the live sync actually runs `fetch_course_assessments` → `enrich_assessment_statuses`. There, "graded" was decided solely by whether a grade string could be extracted, and the extraction regex required a literal `<number> / <number>`. Monash's default grade display is a **letter grade with no denominator** (e.g. `76.00 (D)`), so nothing matched and the status stayed "submitted" even with marks and feedback released. Grade extraction now reads the Feedback table cell directly instead of pattern-matching text, so **every Moodle grade display format works**: `0.50 / 1.00` (point/real), `76.00 (D)` (point/letter — the Monash default), `76.00` (no denominator), and `HD` / `Pass` (scale or letter-only)
- Assignments whose marks were released with the **score hidden** now read as graded. Moodle's own `Grading status` row (and the `submissiongraded` cell class) is now parsed as an independent, authoritative signal — previously it was never read anywhere in the app, and "graded" was inferred indirectly from the presence of a grade string. Grade text is now purely for display; it no longer decides state
- `Not graded` is no longer mistaken for graded. The whole-page text fallback is now only used for input that carries no Moodle table markup at all; on a real page the table cell is authoritative, so a substring of "Not graded" can never be read as a score
- **Past-semester assignments no longer sit in the active list.** `bucketOf` checked "term ended" *after* the submitted/graded checks and returned early, so the documented "past-semester items are automatically archived" behaviour only ever applied to *unsubmitted* old work. Last semester's submitted/graded assignments now move into the "Past courses (term ended)" group at the bottom of the list, where they stay reachable without cluttering current work
- Term-end detection now recognises the separators Monash actually uses. The pattern only accepted en/em dashes, so `S1-2026` (plain ASCII hyphen), `2026S1` (reversed) and `2026_S1` were all treated as "not a semester" and never archived. Verified against real course names: `- S1 2026`, `- S1-2026`, `2026S1`, `2026_S1`, `MUM S2 2025` all archive correctly, while the current `S2 2026` correctly does not

## Tests
- 3 new regression tests around grade parsing: all four Moodle grade display formats in one loop; "graded with the score hidden"; and a negative test asserting `Not graded` stays ungraded. Suite is at **58 passing, 0 failing** with no regressions in the existing 55


## New
- Batch download on the Dashboard Resources tab — multi-select checkbox + action bar, Promise-pool concurrency, `skipExisting` dedup
- Structured download result (`{ path, skipped }`) from Rust — the batch summary toast now reports precise downloaded / skipped / failed counts
- "Download all in course" button on the CourseDetail materials tab — reuses the same batch runner; files land in the same per-course folder as the Dashboard
- Free-API recommendation card now points to **Z.ai** (Zhipu's international platform, English UI) — GLM-4.7-Flash is permanently free ($0 in / $0 out, no credit card, no China phone number required), replacing the China-only Volcengine/Zhipu cards that overseas users couldn't sign up for. One-click auto-fill configures `https://api.z.ai/api/paas/v4` + `glm-4.7-flash`
- **In-app auto update.** "Update Now" in the Dashboard banner and on Settings → About now downloads, signature-verifies and installs the new version in place, then offers a one-click restart — no browser, no manual installer run. Powered by `tauri-plugin-updater` with minisign-signed artifacts and a `latest.json` manifest published alongside each GitHub release. The manual "Download Installer" button is still there as a fallback.

## Notes
- Submission/grade parsing is now English-only — non-English (e.g., Chinese/Japanese) Moodle instances will no longer detect submission status correctly. Monash Moodle is English, so this is a no-op for the target audience. Flagged for transparency since it's a deliberate scope cut.
- Users on older builds with a stale `lastAutoSyncAt` (stamped by a previously failed sync) don't need to clear anything: the next successful sync — manual or automatic — overwrites it and cooldown behavior normalizes.
- The English-only scope cut above is now largely moot for grades: grade and grading status are read from the Feedback table's cells rather than matched as text, so they are format- and wording-independent. Submission status still uses some text matching.
- Past-semester assignments are grouped, not hidden. Submitted/graded work from an ended term moves to the "Past courses (term ended)" group at the bottom of the list so last semester's marks stay reachable. Whether the Submitted/Graded tabs should filter ended terms out entirely is still an open product decision.
- **Known issue (not fixed in this release):** if the Moodle session expires, the app can keep showing the last successfully synced data while the sidebar still displays your account — there is no "session expired" indicator. Expiry detection exists in the auth layer but is not wired into every fetch path, so a fetch that returns the Okta sign-in page is logged as a parse failure instead of triggering re-login. If your data looks stale, sign out and sign back in. A persistent "session expired" banner is planned.
- **Auto update starts here.** v0.1.8 is the first build that contains the updater, so this one still has to be installed by hand (v0.1.7 has no updater code to run). From v0.1.8 onward, updates install themselves inside the app.
- **Windows: install with the NSIS `-setup.exe`, not the `.msi`, if you want auto updates to stay clean.** The update manifest points at the NSIS package. An app originally installed from the MSI will still update, but mixing the two installer types on one machine can leave two entries in "Apps & features".
- **macOS is still ad-hoc signed** (`signingIdentity: "-"`). Gatekeeper will ask you to allow the app on first launch, and the same applies after an auto update.

## How Updating Works From Now On

Install v0.1.8 by hand this once. After that:

1. Muster checks for a new release quietly when you open it. If there is one, a banner appears at the top of the Dashboard (and Settings → About shows a card with the release notes).
2. Click **Update Now**. The download happens inside the app with a live percentage — no browser, no file to find in your Downloads folder.
3. When it finishes the button turns into **Restart Now**. Click it and you are on the new version. Your login session and settings are untouched.

Nothing is downloaded until you click, and no update is ever installed silently in the background.

**Why this is safe to automate.** Every update package is signed with a private key that only the release pipeline holds, and Muster has the matching public key compiled in. The signature is checked *before* the archive is opened — if it does not match, the file is discarded and the update stops. A tampered or substituted download cannot be installed, even in a hostile network.

**If Update Now does not work** (corporate network blocking GitHub, no disk space, antivirus intercepting the installer), the **Download Installer** button next to it still does the old thing: opens the release page in your browser so you can install manually. It is deliberately kept as an escape hatch.

</details>

---

# Muster v0.1.7

## Bug Fixes
- Fixed macOS Intel builds stuck in queue since v0.1.2 — restored the `macos-15-intel` runner label — thanks @AndyXu02
- Added a manual platform selector in the release workflow to backfill missing Intel DMGs
- Fixed `workflow_dispatch` releases not honoring the requested tag
- Fixed "Monash SSO & Credential Security" showing Windows-specific details (Credential Manager / DPAPI) on macOS — now detects the platform and shows macOS Keychain instead — thanks @Mashirl
- Download links in release notes now point directly to the assets (no more scrolling to the bottom)

## Downloads

| Platform | Type | File |
|---|---|---|
| 🪟 Windows | NSIS Setup (Recommended) | [Muster_0.1.7_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.1.7/Muster_0.1.7_x64-setup.exe) |
| 🪟 Windows | MSI | [Muster_0.1.7_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.1.7/Muster_0.1.7_x64_en-US.msi) |
| 🍏 macOS | Apple Silicon | [Muster_0.1.7_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.7/Muster_0.1.7_aarch64.dmg) |
| 🍏 macOS | Intel | [Muster_0.1.7_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.7/Muster_0.1.7_x64.dmg) |

---

# Muster v0.1.6

## Bug Fixes
- Quiz submission dialog on the Assignments page no longer shows "Not submitted" for finished quizzes (the v0.1.5 fix only covered the course-detail dialog)

## Tests
- Added 3 regression tests using a real FIT4005-FIT5125 (MST template) course page: section-link extraction, resource parsing, and scoped section parsing

## Downloads

| Platform | Type | File |
|---|---|---|
| 🪟 Windows | NSIS Setup (Recommended) | [Muster_0.1.6_x64-setup.exe](https://github.com/Poetrynan/Muster/releases/download/v0.1.6/Muster_0.1.6_x64-setup.exe) |
| 🪟 Windows | MSI | [Muster_0.1.6_x64_en-US.msi](https://github.com/Poetrynan/Muster/releases/download/v0.1.6/Muster_0.1.6_x64_en-US.msi) |
| 🍏 macOS | Apple Silicon | [Muster_0.1.6_aarch64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.6/Muster_0.1.6_aarch64.dmg) |
| 🍏 macOS | Intel | [Muster_0.1.6_x64.dmg](https://github.com/Poetrynan/Muster/releases/download/v0.1.6/Muster_0.1.6_x64.dmg) |

---

# Muster v0.1.5

## Bug Fixes
- Quiz submission dialog no longer shows "Not submitted" for finished quizzes (wrong Moodle route used)
- Grades now include the max score: "13" → "13 / 13"
- Feedback no longer leaks raw HTML markup from Moodle
- Grades panel no longer stuck at "0/0 · no data" after re-login (launch sync now fetches grades + calendar)
- Empty-state illustration restored in the grades panel

## New
- Downloads organized into per-course folders (e.g. `Downloads/Muster/FIT5215/…`), toggle in Settings → Downloads

## Downloads

| Platform | Type | File |
|---|---|---|
| 🪟 Windows | NSIS Setup (Recommended) | `Muster_0.1.5_x64-setup.exe` |
| 🪟 Windows | MSI | `Muster_0.1.5_x64_en-US.msi` |
| 🍏 macOS | Apple Silicon | `Muster_0.1.5_aarch64.dmg` |
| 🍏 macOS | Intel | `Muster_0.1.5_x64.dmg` |

---

# ✨ Muster v0.1.4 — Update Banner & Dynamic Versions

> v0.1.4 adds a **silent update check on launch** with an in-app banner when a
> newer release exists, makes the app version fully **runtime-driven** (no more
> hardcoded version strings anywhere), and attaches **structured system info**
> (reported from Rust, not a user-agent string) to feedback submissions.

---

## ✨ What's New

### 1. Update banner — know when a new version ships
On launch, Muster silently checks GitHub for a newer release. When one exists,
a banner appears **inside the app** (after login, on the dashboard): "New
version v0.1.5 available — tap to view". Tapping opens the release page; the
X dismisses it for the session. No update → no banner, zero noise.

### 2. Version numbers are no longer hardcoded
Previously the version shown in About, the login footer, the update check and
feedback had to be bumped by hand on every release — v0.1.3 shipped with a
stale v0.1.1 baseline. Now every version string comes from the runtime
(tauri.conf.json via `getVersion`): the About page, login footer (4
languages), update-check baseline and feedback attachments can never drift
again. The version is maintained in exactly one place.

### 3. Feedback carries real structured system info
Feedback submissions now attach a structured system report obtained from Rust
(`get_system_info`) instead of a raw browser user-agent string:

```json
{
  "os": "windows",
  "arch": "x86_64",
  "osVersion": "10.0.26200",
  "isAppleSilicon": false,
  "appVersion": "0.1.4"
}
```

On macOS it reports e.g. `"os": "macos"`, `"arch": "aarch64"`,
`"osVersion": "15.5"`, `"isAppleSilicon": true`. No UA parsing, no fake data —
exact OS family, kernel/product version, architecture and app version.

---

## 🐛 Bug Fixes

### 1. About page / login footer showed a stale version ❌→✅
The About page and the login footer (all four languages) could display an old
version when a release forgot to bump the hardcoded constant. Root-caused and
eliminated: version display is now fully runtime-driven (see What's New #2).

### 2. Update check could report the wrong baseline ❌→✅
The update-check baseline was a hardcoded constant that drifted (v0.1.2
shipped with a v0.1.1 baseline, which would have prompted a false "update
available"). The baseline is now the actual runtime version.

### 3. Feedback attached a confusing browser user-agent ❌→✅
Feedback used to send a WebView user-agent string (`Mozilla/5.0 … Edg/…`)
that looked fake and didn't identify the app. It now sends precise structured
system info from Rust (see What's New #3).

---

## 🪟🍏 Downloads

| Platform | Type | File |
|---|---|---|
| 🪟 **Windows** | 64-bit NSIS Setup (Recommended) | `Muster_0.1.4_x64-setup.exe` |
| 🪟 **Windows** | 64-bit MSI Installer | `Muster_0.1.4_x64_en-US.msi` |
| 🍏 **macOS** | Apple Silicon (M1 / M2 / M3 / M4) | `Muster_0.1.4_aarch64.dmg` |
| 🍏 **macOS** | Intel x86_64 | `Muster_0.1.4_x64.dmg` |

> **macOS first launch:** right-click the app → **Open** (or run `xattr -dr com.apple.quarantine /Applications/Muster.app`) to bypass Gatekeeper for unsigned development builds.

---

# 🐛 Muster v0.1.3 — Version Display Hotfix

> v0.1.3 fixes version-number inconsistencies left over from the v0.1.2 release:
> the About page and the login footer still showed v0.1.1, and the update-check
> baseline was stale, which would have prompted v0.1.2 users with a false
> "new version available" notice.

---

## 🐛 Fixed in v0.1.3

### 1. About page showed the wrong version ❌→✅
The Settings → About page (and the login-page footer, in all four languages)
still displayed v0.1.1. The version baseline is now **v0.1.3** everywhere:
About page, login footer (zh/en/ja/ko), update-check baseline.

### 2. Stale update-check baseline ❌→✅
`APP_CURRENT_VERSION` had not been bumped for the multi-platform release, so
installed v0.1.2 users would always see a false "update available" prompt.
The baseline is now v0.1.3 and matches the installer versions.

### 3. README installer names synchronized ❌→✅
The English/中文/日本語/한국어 READMEs now reference the current installer
names (`Muster_0.1.3_*`) for Windows and both macOS variants.

---

## 🪟🍏 Downloads

| Platform | Type | File |
|---|---|---|
| 🪟 **Windows** | 64-bit NSIS Setup (Recommended) | `Muster_0.1.3_x64-setup.exe` |
| 🪟 **Windows** | 64-bit MSI Installer | `Muster_0.1.3_x64_en-US.msi` |
| 🍏 **macOS** | Apple Silicon (M1 / M2 / M3 / M4) | `Muster_0.1.3_aarch64.dmg` |
| 🍏 **macOS** | Intel x86_64 | `Muster_0.1.3_x64.dmg` |

> **macOS first launch:** right-click the app → **Open** (or run `xattr -dr com.apple.quarantine /Applications/Muster.app`) to bypass Gatekeeper for unsigned development builds.

---

# 🎉 Muster v0.1.2 — Multi-Platform Release (Windows & macOS)

> **Muster** is a modern, high-performance desktop companion for Monash Moodle. It aggregates your deadlines, course resources, grades, and announcements into a clean, lightning-fast native interface.
>
> **v0.1.2** is our first **multi-platform release**, adding official macOS application support (Apple Silicon & Intel DMG installers) alongside extensive reliability fixes, instant course loading, and accurate assignment tracking.

---

## 🌟 What's New in v0.1.2

### 1. 🍏 Official macOS Support (Apple Silicon & Intel)
- **Native DMG Installers**: Separate optimized builds for Apple Silicon (M1/M2/M3/M4) and Intel-based Macs.
- **WKWebView Cookie Sync**: Direct HttpOnly session extraction from macOS WebKit data store for seamless Okta SSO authentication.
- **macOS Menu Bar Tray**: Integrated status bar tray menu with a custom macOS monochrome template icon.
- **Apple Keychain Integration**: Session cookies and credentials are secure in Apple's native Keychain.

> [!TIP]
> **macOS First-Launch Note (Gatekeeper)**:
> As an open-source student project, Muster binaries are self-signed. On first launch, macOS Gatekeeper may display a security prompt. Simply navigate to **System Settings → Privacy & Security** and click **"Open Anyway"** (or run `xattr -cr /Applications/Muster.app` in Terminal).

---

### 2. 🪟 Submission Tracking & Course Sync Fixes
- **Real Submission State**: Assignments now reflect live Moodle submission state (**Submitted**, **Graded**, or **To be submitted**) instead of defaulting to pending.
- **Quiz Integration**: Quizzes and weightings are merged into unified deadline tables across all units.
- **No Login Flash**: Returning users go straight to the dashboard with zero white flash.
- **Instant Tab Switching**: All course tabs (Overview, Handbook, Schedule, Recordings, Contacts) are cached upon login for instant rendering.
- **Download Manager**: Course resources download with live progress bars, transfer speeds, and direct "Show in folder" actions.

---

## 🖼️ Feature Walkthrough

### 📊 Consolidated Dashboard
<p align="center">
  <img src="https://raw.githubusercontent.com/Poetrynan/Muster/main/assets/preview/dashboard.svg" alt="Muster Dashboard" width="800" />
</p>

### 📝 Assignment Tracker & Real Submission Status
<p align="center">
  <img src="https://raw.githubusercontent.com/Poetrynan/Muster/main/assets/preview/assignments.svg" alt="Muster Assignments" width="800" />
</p>

### 📢 Smart Announcement Centre
<p align="center">
  <img src="https://raw.githubusercontent.com/Poetrynan/Muster/main/assets/preview/announcements.svg" alt="Muster Announcements" width="800" />
</p>

### 📥 High-Speed Download Manager
<p align="center">
  <img src="https://raw.githubusercontent.com/Poetrynan/Muster/main/assets/preview/downloads.svg" alt="Muster Download Manager" width="600" />
</p>

### 🤖 AI-Powered Course Summaries
<p align="center">
  <img src="https://raw.githubusercontent.com/Poetrynan/Muster/main/assets/preview/ai-summary.svg" alt="Muster AI Summary" width="700" />
</p>

---

## 📦 Downloads & Installation

| Platform | Architecture / Type | File Name | Status |
| :--- | :--- | :--- | :--- |
| 🪟 **Windows** | 64-bit NSIS Setup (Recommended) | `Muster_0.1.2_x64-setup.exe` | ✅ Stable |
| 🪟 **Windows** | 64-bit MSI Installer | `Muster_0.1.2_x64_en-US.msi` | ✅ Stable |
| 🍏 **macOS** | Apple Silicon (M1 / M2 / M3 / M4) | `Muster_0.1.2_aarch64.dmg` | 🧪 New |
| 🍏 **macOS** | Intel x86_64 | `Muster_0.1.2_x64.dmg` | 🧪 New |

---

*Made with ❤️ for students by Poetrynan. Released under the PolyForm Noncommercial License 1.0.0.*
