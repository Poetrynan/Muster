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

> **For The Better Monash · works with Moodle™** — 내 Moodle 학업을 한곳에 모아주는 데스크톱 앱.

<p align="center">
  <a href="https://poetrynan.github.io/Muster/"><img src="https://img.shields.io/badge/공식%20사이트-poetrynan.github.io%2FMuster-0284c7?style=for-the-badge&logo=googlechrome&logoColor=white" alt="공식 사이트"></a>
  <a href="https://github.com/Poetrynan/Muster/stargazers"><img src="https://img.shields.io/github/stars/Poetrynan/Muster?style=for-the-badge&logo=github&logoColor=white" alt="GitHub Stars"></a>
  <a href="https://github.com/Poetrynan/Muster"><img src="https://img.shields.io/badge/GitHub-Repository-181717?style=for-the-badge&logo=github&logoColor=white" alt="GitHub Repository"></a>
  <a href="https://github.com/Poetrynan/Muster/releases"><img src="https://img.shields.io/badge/version-0.6.0-38bdf8?style=for-the-badge" alt="Version"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-PolyForm%20Noncommercial%201.0.0-38bdf8?style=for-the-badge" alt="License: PolyForm Noncommercial 1.0.0"></a>
</p>

> **For The Better Monash（더 나은 Monash를 위해）** — Muster는 Monash 학생이 만든 독립적이고 무료인 프로젝트로, Moodle을 통한 일상적인 학습을 더 효율적이고 편리하게 만들겠다는 단순한 목표에서 시작되었습니다. 강의, 과제, 마감일, 공지, 자료를 한곳에 모아 — 헤매는 시간을 줄이고, 진짜 배우는 시간을 늘립니다. 학생들이 더 잘 배울수록 Monash도 더 나아진다고 믿습니다.
>
> Muster는 Monash University 또는 Moodle의 공식 제품이 아닙니다. Monash University 및 Moodle Pty Ltd와 제휴 관계가 없습니다. "Monash"와 "Moodle"은 각 권리자의 상표이며, 본 소프트웨어가 연동하는 대상을 설명하기 위해서만 사용됩니다.
>
> Muster는 사용자 기기에서 로컬로 실행되며, Moodle 자격 증명이나 강좌 데이터를 수집하거나 전송하지 않습니다. 인증된 사용자가 이미 접근 권한을 가진 리소스에만 접근합니다.
>
> 소스 코드는 **PolyForm Noncommercial License 1.0.0**에 따라 공개되어 있으며, 개인·비상업적 용도로 완전히 무료입니다.
>
> Muster는 개인·비상업적 학습 용도로만 제공됩니다. 라이선스 또는 이용 약관을 위반한 경우(본 소프트웨어의 유료 판매나 소속 기관 정책 위반 등을 포함하되 이에 국한되지 않음) 발생하는 모든 법적 책임은 사용자 본인이 부담하며, 원저작자는 책임을 지지 않습니다.

Muster는 **Glisse Liquid Glass** 디자인을 적용한 Monash 학생용 네이티브 데스크톱 앱입니다. Moodle과 Monash 학생 포털을 하나로 묶어 Allocate+ 주간 시간표, 과제·마감, 시험 일정, 성적 및 WAM 시뮬레이션, 공지, 로컬 슬라이드 검색, Panopto 5분 강의 요약을 오프라인에서도 쓸 수 있는 하나의 창에 담았습니다.

## ✨ 주요 기능

### 📅 Liquid Glass 대시보드 & 통합 마감 달력
그룹화된 사이드바, 빠른 세션 검증 시작, 실시간 진행률 바가 있는 백그라운드 SSO 로그인을 제공합니다. 모든 과목의 과제·퀴즈·시험 마감을 **오늘 / 앞으로 7일 / 이번 달**로 통합하고, 원클릭으로 Apple·Google 캘린더(`.ics`)로 내보낼 수 있습니다.
> 예: 한눈에 "Quiz 3 마감 2일 전, 다음 수업 25분 후 시작, 시험 10일 전"을 파악할 수 있습니다.

<p align="center"><img src="assets/preview/dashboard.svg" alt="Muster Liquid Glass 대시보드: 통합 마감, 시험 일정, WAM 계산기 및 성적 진행 상황" width="840"></p>

### 🗓️ Allocate+ 주간 시간표
Monash 학생 포털과 자동 동기화되는 전용 **시간표** 뷰(주간 그리드 / 일정 목록 전환 지원). Allocate+ `.ics` 구독 링크와 파일 가져오기도 지원하며, 실시간 다음 수업 카운트다운 카드, 강의실 위치, 시간표 충돌 알림, `.ics` 내보내기를 제공합니다.
> 예: 월~금 색상별 시간표에서 바로 과목 자료로 이동하거나 일주일 일정을 스마트폰 캘린더로 내보낼 수 있습니다.

<p align="center"><img src="assets/preview/timetable.svg" alt="Muster Allocate+ 주간 시간표: 색상별 주간 그리드, 다음 수업 카운트다운, 강의실 및 .ics 동기화" width="840"></p>

### 🎓 시험 일정, 목표 성적, What-If 시뮬레이터 & WAM / GPA 계산기
공식 시험 일정은 Monash 학생 포털에서 자동으로 불러옵니다(날짜·시간·시험장·좌석·카운트다운). 과목별 성적 내역에서 **P (50%) / C (60%) / D (70%) / HD (80%)** 목표를 전환하고, **What-If 슬라이더**로 남은 시험 점수를 시뮬레이션하며, **Monash WAM 및 4.0 GPA 계산기**와 공식 **Monash Handbook** 바로가기를 함께 사용할 수 있습니다.
> 예: 목표를 `D 70`으로 바꾸고 기말고사 슬라이더를 `68%`로 움직이면 `Projected: 72.1% (D)`가 즉시 계산됩니다 — 모든 계산은 로컬에서만 실행됩니다.

<p align="center"><img src="assets/preview/grade-breakdown.svg" alt="Muster 성적 내역: P/C/D/HD 목표 전환, What-If 시뮬레이터, 예상 등급 및 Handbook 바로가기" width="840"></p>

### 🎬 Panopto 5분 강의 요약 & AI 학습 콕핏
2시간짜리 녹화 강의를 다 볼 시간이 없다면, Muster가 백그라운드에서 Panopto 자막을 조용히 가져오고(`.srt` / `.vtt` 수동 업로드 폴백 지원) 해당 주차의 로컬 슬라이드와 결합해 클릭 가능한 **`[MM:SS]` Panopto 타임스탬프 점프 칩**이 달린 **5분 요약**을 스트리밍으로 생성합니다. AI 콕핏에는 **주간 행동 카드**, **루브릭 사전 점검(Rubric Pre-Check)**, **시험 벼락치기(Exam Cram)**, 빠른 질문 패널(주간 계획·공지 요점·과제 분해·채점 피드백 개선), 원클릭 AI 프리셋 + **로컬 Ollama 자동 감지**, 로컬 사용량/비용 추적도 포함됩니다.
> 예: 요약의 `[38:05] Secrets Trap` 칩을 누르면 Panopto의 정확히 38분 05초 지점으로 바로 이동합니다.

<p align="center"><img src="assets/preview/panopto-catchup.svg" alt="Muster Panopto 5분 녹화 요약 다이얼로그: 타임스탬프 점프 및 로컬 슬라이드 연동" width="840"></p>

<p align="center"><img src="assets/preview/ai-summary.svg" alt="Muster AI 어시스턴트: 주간 할 일, 루브릭 자가 점검 및 6가지 빠른 학습 도구" width="840"></p>

### 🔍 Cmd/Ctrl+K 로컬 슬라이드 전문 검색 & 다운로드 매니저
강의 자료(PDF/슬라이드/폴더)를 `<과목코드>/Week N/<파일명>` 구조로 자동 분류해 다운로드합니다(실시간 진행률 링, 속도 표시, 중복 건너뛰기 `skipExisting`, 폴더 바로 열기). 다운로드한 뒤에는 대시보드 상단 툴바에서 **`Cmd/Ctrl+K`**를 눌러 로컬 **PDF·PPTX·DOCX·TXT·Markdown·CSV·IPYNB** 파일 본문을 오프라인에서 즉시 전문 검색할 수 있습니다.
> 예: `Ctrl+K`를 누르고 `IAM role`을 입력하면 와이파이 없이도 해당 내용이 담긴 슬라이드를 바로 찾아냅니다.

<p align="center"><img src="assets/preview/downloads.svg" alt="Muster 다운로드 매니저 및 Ctrl+K 로컬 슬라이드 검색" width="680"></p>

### 📄 과제 추적
마감일 정렬과 Moodle의 **실제 제출 상태**(제출됨 / 채점됨 / 미제출)를 표시하고 `.ics` 마감 내보내기를 지원합니다. 지난 학기 과제는 자동 보관되어 현재 학기를 방해하지 않습니다.
> 예: 진행률 바는 제출 상태를 추적할 수 있는 과제만 세기 때문에 숫자가 정직합니다.

<p align="center"><img src="assets/preview/assignments.svg" alt="Muster 과제 목록: Moodle의 실제 제출 상태 및 .ics 내보내기" width="840"></p>

### 🗂️ 공지 자동 분류 & 🔔 스마트 알림
공지를 자동 판별(과제 / 퀴즈 / 시험 / 자료 / 성적)해 과목별로 묶고 안 읽은 항목을 우선 표시합니다. 마감 전(1 / 3 / 7일 전) 및 새 자료·공지·성적 공개 데스크톱 알림도 원하는 대로 설정할 수 있습니다.
> 예: "시험" 필터만 눌러도 모든 과목의 시험 관련 공지가 한 번에 모입니다.

<p align="center"><img src="assets/preview/announcements.svg" alt="Muster 알림 센터: 공지 자동 분류 및 과목별 그룹핑" width="840"></p>

### 🧭 캠퍼스 링크 디렉터리
학생 포털, WES, Allocate+, Ed, eAssessments, Special Consideration, 말레이시아 캠퍼스 안내, 도서관, 동아리 등 **18개 Monash 핵심 사이트**를 5개 카테고리로 정리했습니다. 4개 언어(한국어·영어·중국어·일본어) 설명과 함께 검색하고 원클릭으로 열 수 있습니다.
> 예: "Special Consideration" 카드의 안내 아이콘에서 과제 연장이나 보강 시험 신청 조건을 바로 확인할 수 있습니다.

### 🔄 인앱 자동 업데이트 & 🔒 프라이버시 우선
앱 시작 시 GitHub Releases 새 버전을 자동 확인해 원클릭으로 업데이트합니다. 모든 데이터는 로컬에만 저장되며, 인증은 Monash Okta SSO를 직접 사용합니다(백그라운드에서 실시간 진행률과 함께 조용히 처리되며 비밀번호나 MFA가 필요할 때만 공식 창이 열림). 평문 비밀번호는 저장하지 않으며 세션 쿠키는 OS 자격 증명 저장소로 보호됩니다.
> 예: 앱을 삭제해도 어떤 서버에도 내 데이터가 남지 않습니다.


## 🚀 시작하기

> **지원 플랫폼**: Muster는 **Windows 10 / 11 (64-bit)**, **macOS 12+ (Apple Silicon & Intel)** 및 **Linux (AppImage, .deb, AUR)** 를 지원합니다.

1. [Releases](https://github.com/Poetrynan/Muster/releases) 페이지 또는 [공식 사이트](https://poetrynan.github.io/Muster/)에서 내 운영체제에 맞는 설치 파일을 다운로드합니다:
   - **Windows**: `Muster_0.6.0_x64-setup.exe` (또는 `.msi`)
   - **macOS (Apple Silicon M1/M2/M3/M4)**: `Muster_0.6.0_aarch64.dmg`
   - **macOS (Intel)**: `Muster_0.6.0_x64.dmg`
   - **Linux (x86_64)**: `Muster_0.6.0_amd64.AppImage` (또는 `Muster_0.6.0_amd64.deb`, Arch 사용자는 AUR의 `muster-bin`)
2. 앱을 실행하고 Monash 계정으로 로그인합니다 (Okta SSO).
3. **Moodle 데이터 동기화** 를 클릭하면 과목, 과제, 자료, 공지사항을 자동으로 불러옵니다.

> 소스에서 빌드하려면: `npm install && npm run build && npx tauri build` 실행 (Rust 툴체인 필요).

## 🔐 데이터 및 프라이버시

- 모든 인증은 Monash Okta SSO를 통해 직접 수행됩니다. 앱은 평문 비밀번호를 저장하지 않습니다.
- 세션 쿠키는 OS 자격 증명 저장소에 보관되며 외부로 전송되지 않습니다.
- 코스 자료의 저작권은 각 권리자에게 있으며, 이 앱은 로컬 열람·정리만 제공합니다.
- 동기화는 의도적으로 낮은 빈도로 실행되며 요청 간격과 동시 실행 수에도 상한을 두었습니다. 따라서 항상 일반적인 사람의 사용 수준에 머무르며, 소속 기관 서버에 부담을 주지 않습니다.

## ⚠️ 면책 조항

Muster는 독립적인 개인 생산성 도구이며 Monash University나 Moodle의 공식 제품이 아닙니다. 양측과 제휴 관계가 없습니다. 본인 계정이 이미 권한을 가진 코스만 접근합니다. 소속 기관의 정보시스템 이용 정책과 자료의 저작권 준수는 사용자 본인의 책임입니다. 자세한 내용은 [TERMS.md](TERMS.md)를 참고하세요.

## 💬 피드백 및 지원

버그를 발견하셨나요? [Issues](https://github.com/Poetrynan/Muster/issues)에서 알려주세요.

## 📄 라이선스

이 프로젝트는 [PolyForm Noncommercial License 1.0.0](LICENSE)에 따라 제공됩니다. 개인 학습을 포함한 비상업적 용도로는 무료로 사용할 수 있으나, 상업적 사용은 허용되지 않습니다.

© 2026 Poetrynan · 상표 안내: [NOTICE](NOTICE) · 최종 사용자 약관: [TERMS.md](TERMS.md) · 제3자 라이선스 표시: [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)
