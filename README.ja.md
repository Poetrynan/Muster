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

> **For The Better Monash · works with Moodle™** — 自分の Moodle の学習をひとつにまとめるデスクトップアプリ。

<p align="center">
  <a href="https://poetrynan.github.io/Muster/"><img src="https://img.shields.io/badge/公式サイト-poetrynan.github.io%2FMuster-0284c7?style=for-the-badge&logo=googlechrome&logoColor=white" alt="公式サイト"></a>
  <a href="https://github.com/Poetrynan/Muster/stargazers"><img src="https://img.shields.io/github/stars/Poetrynan/Muster?style=for-the-badge&logo=github&logoColor=white" alt="GitHub Stars"></a>
  <a href="https://github.com/Poetrynan/Muster"><img src="https://img.shields.io/badge/GitHub-Repository-181717?style=for-the-badge&logo=github&logoColor=white" alt="GitHub Repository"></a>
  <a href="https://github.com/Poetrynan/Muster/releases"><img src="https://img.shields.io/badge/version-0.6.0-38bdf8?style=for-the-badge" alt="Version"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-PolyForm%20Noncommercial%201.0.0-38bdf8?style=for-the-badge" alt="License: PolyForm Noncommercial 1.0.0"></a>
</p>

> **For The Better Monash（より良い Monash のために）** — Muster は、Monash の学生が日常の Moodle 学習をより効率的で手軽にするというシンプルな目的で作った、独立した無料プロジェクトです。コース・課題・締切・お知らせ・資料をすべてひとつの場所にまとめ、探す時間を減らし、学ぶ時間を増やす。学生がより良く学べるようになることが、Monash をより良くすることにつながると信じています。
>
> Muster は Monash University や Moodle の公式製品ではありません。Monash University および Moodle Pty Ltd とは提携しておらず、関係はありません。「Monash」「Moodle」は各権利者の商標であり、本ソフトウェアの対応対象を示す目的でのみ使用しています。
>
> Muster はユーザーのデバイス上でローカルに動作し、Moodle の認証情報やコースデータを収集・送信することはありません。認証済みユーザーが既にアクセス権限を持つリソースにのみアクセスします。
>
> ソースコードは **PolyForm Noncommercial License 1.0.0** の下で公開されています。個人・非商用の利用は完全に無料です。
>
> Muster は個人・非商用の学習用途でのみ提供されます。ライセンスまたは利用規約に違反した場合（本ソフトウェアの有償販売や所属機関の方針違反を含みますがこれらに限りません）、生じたいかなる法的責任も利用者自身が負うものとし、原作者は一切の責任を負いません。

Muster は、**Glisse Liquid Glass** デザインを採用した Monash 学生向けネイティブデスクトップアプリです。Moodle と Monash 学生ポータルをひとつに統合し、Allocate+ 週間時間割・締切・試験・成績と WAM・お知らせ・ローカルスライド検索・Panopto 録画 5 分キャッチアップをオフライン対応のウィンドウに集約します。

## ✨ 主な特長

### 📅 Liquid Glass ダッシュボード＆統一締切カレンダー
グループ化されたサイドバーと軽快な起動検証、進捗バー付きバックグラウンド SSO ログインを搭載。全コースの課題・小テスト・試験締切を **今日 / 今後 7 日 / 今月** に統合し、ワンクリックで Apple / Google カレンダー（`.ics`）へ書き出せます。
> 例：一目で「Quiz 3 は 2 日後、次の授業は 25 分後、期末試験は 10 日後」と分かります。

<p align="center"><img src="assets/preview/dashboard.svg" alt="Muster Liquid Glass ダッシュボード：締切・試験日程・WAM 計算・成績の進捗を表示" width="840"></p>

### 🗓️ Allocate+ 週間時間割
Monash 学生ポータルから自動同期する専用の **時間割** ビュー（週間グリッド / アジェンダ切替対応）。Allocate+ の `.ics` 購読リンクやファイル読み込みにも対応し、次の授業カウントダウン・教室表示・重複アラート・`.ics` エクスポートを備えています。
> 例：月〜金の色分け時間割からそのままコース資料へ移動したり、1 週間分をスマホのカレンダーへ書き出せます。

<p align="center"><img src="assets/preview/timetable.svg" alt="Muster Allocate+ 週間時間割：色分けグリッド・次の授業カウントダウン・教室・.ics 同期" width="840"></p>

### 🎓 試験日程・目標成績・What-If シミュレーター・WAM / GPA 計算
試験日程は Monash 学生ポータルから自動取得（日付・時間・会場・座席・カウントダウン）。成績内訳では **P (50%) / C (60%) / D (70%) / HD (80%)** の目標を切り替え、**What-If スライダー**で未採点試験の点数を試算。**Monash WAM・4.0 GPA 計算機**と公式 **Monash Handbook** へのワンクリックリンクも搭載しています。
> 例：目標を `D 70` に切り替え、Final Exam を `68%` に動かすと即座に `Projected: 72.1% (D)` を算出。Moodle には一切書き込まずローカル完結です。

<p align="center"><img src="assets/preview/grade-breakdown.svg" alt="Muster 成績内訳：P/C/D/HD 目標切替・What-If スライダー・Handbook リンク" width="840"></p>

### 🎬 Panopto 5 分録画キャッチアップ＆AI 学習コックピット
2 時間の講義録画をすべて見返す時間がないときも、Muster がバックグラウンドで Panopto 字幕を自動取得（`.srt` / `.vtt` 手動読み込みフォールバック対応）し、該当週のローカルスライドと組み合わせて **`[MM:SS]` クリックジャンプ付き 5 分要約**を生成します。さらに **週間アクションカード**、**ルーブリック事前チェック**、**試験直前まとめ（Exam Cram）**、クイックアクションパネル（週間プラン・お知らせ要点・課題分解・フィードバック振り返り）、主要 AI プリセット＋**ローカル Ollama 自動検出**、ローカル使用量トラッカーを備えています。
> 例：要約内の `[38:05] Secrets Trap` をクリックすると、Panopto の該当箇所から直接再生できます。

<p align="center"><img src="assets/preview/panopto-catchup.svg" alt="Muster Panopto 5 分録画キャッチアップ：タイムスタンプジャンプとローカルスライド連携" width="840"></p>

<p align="center"><img src="assets/preview/ai-summary.svg" alt="Muster AI アシスタント：今週の To-Do・ルーブリック自己チェック・6 つのクイックアクション" width="840"></p>

### 🔍 Cmd/Ctrl+K ローカルスライド全文検索＆ダウンロードマネージャー
講義資料（PDF / スライド / フォルダ）を `<コースコード>/Week N/<ファイル>` へ自動整理してダウンロード（進捗リング・速度表示・重複スキップ `skipExisting` 対応）。保存後はダッシュボードのツールバーで **`Cmd/Ctrl+K`** を押すと、ローカルの **PDF / PPTX / DOCX / TXT / Markdown / CSV / IPYNB** 本文をオフライン高速検索できます。
> 例：`Ctrl+K` で `IAM role` と入力するだけで、Wi-Fi なしでも該当スライドを即座に見つけられます。

<p align="center"><img src="assets/preview/downloads.svg" alt="Muster ダウンロードマネージャー＆Ctrl+K ローカルスライド検索" width="680"></p>

### 📄 課題トラッキング
締切順に並んだ課題リストに Moodle の**実際の提出状況**（提出済み / 採点済み / 未対応）を表示し、`.ics` 書き出しにも対応。過去学期の課題は自動アーカイブされ、邪魔になりません。
> 例：進捗バーは提出状況が追跡できる課題だけを数えるので、正直な数字です。

<p align="center"><img src="assets/preview/assignments.svg" alt="Muster 課題リスト：Moodle の実際の提出状況と .ics 書き出し" width="840"></p>

### 🗂️ お知らせの自動分類＆🔔 スマート通知
お知らせを自動判別（課題 / 小テスト / 試験 / 資料 / 成績）し、コース別・未読優先で整理。締切リマインド（1 / 3 / 7 日前）や新資料・成績公開のデスクトップ通知も自由に設定できます。
> 例：「試験」フィルターだけで全コースの試験関連のお知らせを一覧表示。

<p align="center"><img src="assets/preview/announcements.svg" alt="Muster 通知センター：お知らせを自動分類しコース別に整理" width="840"></p>

### 🧭 キャンパスリンク集
学生ポータル、WES、Allocate+、Ed、eAssessments、Special Consideration、マレーシアキャンパス窓口、図書館、学生団体など **18 の Monash 主要サイト**を 5 カテゴリで整理。日・英・中・韓のわかりやすい解説付きで検索・ワンクリック起動できます。
> 例：「Special Consideration」カードの説明アイコンから、提出延長や追試申請の条件をすぐ確認できます。

### 🔄 アプリ内自動アップデート＆🔒 プライバシー最優先
起動時に GitHub Releases の最新版を自動確認し、ワンクリックで安全に更新。すべてのデータはローカル保存で、認証は Monash Okta SSO を直接使用（バックグラウンドで進捗表示しながら同期し、パスワードや MFA が必要な時のみ公式画面を表示）。平文パスワードは保存せず、セッション Cookie は OS の資格情報ストアで保護されます。
> 例：アプリをアンインストールしても、あなたのデータはサーバーに一切残りません。


## 🚀 はじめ方
 
> **対応プラットフォーム**：Muster は **Windows 10 / 11 (64-bit)**、**macOS 12+ (Apple Silicon & Intel)**、および **Linux (AppImage, .deb, AUR)** に対応しています。

1. [Releases](https://github.com/Poetrynan/Muster/releases) ページまたは[公式サイト](https://poetrynan.github.io/Muster/)から対応するインストーラーをダウンロードします：
   - **Windows**：`Muster_0.6.0_x64-setup.exe`（または `.msi`）
   - **macOS (Apple Silicon M1/M2/M3/M4)**：`Muster_0.6.0_aarch64.dmg`
   - **macOS (Intel)**：`Muster_0.6.0_x64.dmg`
   - **Linux (x86_64)**：`Muster_0.6.0_amd64.AppImage`（または `Muster_0.6.0_amd64.deb`、Arch Linux は AUR の `muster-bin`）
2. アプリを起動し、Monash アカウントでログインします（Okta SSO）。
3. **Moodleと同期** をクリックすると、コース、課題、資料、お知らせが自動で取得されます。

> ソースからビルドする場合: `npm install && npm run build && npx tauri build` を実行（Rust ツールチェーンが必要）。

## 🔐 データとプライバシー

- 認証はすべて Monash Okta SSO 経由。アプリは平文のパスワードを保存しません。
- セッション Cookie は OS の資格情報ストアに保存され、外部へ送信されません。
- 教材の著作権は各権利者に帰属します。本ツールはローカルでの閲覧・整理のみを提供します。
- 同期は意図的に低頻度で、リクエストにも間隔と同時実行数の上限を設けています。そのため常に通常の人間の利用範囲に収まり、所属機関のサーバーに負荷をかけることはありません。

## ⚠️ 免責事項

Muster は独立した個人用ツールであり、Monash University や Moodle の公式製品ではありません。両者とは提携していません。自分のアカウントが既に権限を持つコースのみにアクセスします。所属機関の利用規程および教材の著作権の遵守は利用者ご自身の責任です。詳細は [TERMS.md](TERMS.md) をご覧ください。

## 💬 フィードバック

[Issues](https://github.com/Poetrynan/Muster/issues) でお気軽にご報告ください。

## 📄 ライセンス

本プロジェクトは [PolyForm Noncommercial License 1.0.0](LICENSE) の下で提供されます。個人学習を含む非商用目的であれば無料でご利用いただけますが、商用利用は認められていません。

© 2026 Poetrynan · 商標について: [NOTICE](NOTICE) · エンドユーザー向け条項: [TERMS.md](TERMS.md) · 第三者ライセンス表示: [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)
