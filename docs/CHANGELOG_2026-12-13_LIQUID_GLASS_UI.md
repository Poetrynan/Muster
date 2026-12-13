# 2026-12-13 改动事实源：Liquid Glass UI/UX 大修（v0.5.10，未提交）

> 本文件是所有文档 / README 展示图 / landing page 同步的**唯一事实来源**。
> 数据来自 `git log`、工作区 `git diff`、`git status` 未跟踪文件，以及两轮实机截图诊断。
> 代码本身**尚未 commit**（HEAD 仍是 `a74e07c chore(release): bump version to v0.5.10`）。

## 一、版本历史（git log 关键提交）

- `a74e07c` v0.5.10 版本 bump（当前 HEAD）
- `707b03d` fix(calendar): 从 Monash results 日期推断当前学期
- `c104589` feat(guide): AI Assistant 聚焦四个学习动作
- `624f2de` fix(calendar): 用 Monash 学期日期计算教学周
- `8d6bc54` fix(grades): 最终成绩排除 Flatland 预热
- `a5b1be6` feat: 流式后台同步、AI 学习指南、更安全的退出登录
- `f4bebd8` feat: 统一 portal + Moodle SSO，自动考试时间表
- `839bab6` feat: 按考核类别拆分成绩 + 及格线展望
- `1d9784c` / `c967dcd` docs(landing): 浅色 Apple 风格 landing page + 滚动动效

## 二、工作区未提交改动（`git diff`，43 文件 +4101/-2156）

### Phase 1 / Phase 2 功能（新增文件，均未跟踪）
- `src/components/WamCalculatorDialog.tsx` — Monash WAM & GPA 计算器弹窗（7 列表格、手动加课、本科/研究生权重）
- `src/lib/wamCalculator.ts` + `.test.ts` — WAM/GPA 计算逻辑、单位层级权重推断
- `src/lib/phase1Copy.ts` / `phase2Copy.ts` — 新功能多语言文案（4 语言）
- `src/components/LiquidBackdrop.tsx` — 纯 CSS 径向渐变背景（替代原 canvas 画布）
- `src/lib/aiPresets.ts` / `icsExport.ts` / `unitPalette.ts` / `localAiTools.ts` + 各自测试
- 课程卡按确定性梯度上色（`unitPalette`），替代统一扁平天蓝色 banner

### 第一轮：Glisse Liquid Glass 7 项性能 / UI 修复（实机 P0/P1）
1. **卡顿（P0）**：`<html>` + `App.tsx` 双处 `data-glisse-refraction="off"`（关闭 WebView2 下最贵的 SVG 折射）；canvas 背景 → 纯 CSS 渐变；6 个页面主内容区 `ScrollArea` → 原生 `overflow-y-auto`（侧栏保留，因 Glisse 侧栏有结构选择器依赖）；`.glass-surface` 去 `backdrop-filter` 改陶瓷质感；滚动卡片脱离 `<Glass>`。
2. **ResizeObserver 红条（P0）**：全局 error 监听过滤良性 `ResizeObserver loop` 通知。
3. **启动白屏（P0）**：`MIN_SHOW` 2000→350ms + dark boot 背景；`__bootDone()` 延后到 session 检查完成；Rust 移除启动期 10s `fetch_exams` 阻塞（Dashboard 后台接管）；auth 校验 5s→3s + 复用响应 HTML（两次同 URL 请求合并为一次；email 仍走 profile 页，因 `/my/` dashboard 不含 email）。
4. **SSO 窗口延迟（P0）**：sso-login `.visible(false)` → `.visible(true)` + 立即 `set_focus()`。
5. **搜索框绿紫边 + 挤窄（P1）**：屏蔽 `.lg-input` 聚焦外框；`--lg-vibrant-blend: normal`；Toolbar 搜索框固定宽度。
6. **侧栏字号 / 字体（P1）**：字体栈升级（Segoe UI Variable / PingFang / YaHei）；统计数字去 `font-mono`；侧栏行高 30→40px。
7. **WAM 弹窗（P0）**：`ui/dialog.tsx` 把 `max-w-*` 映射到 Glisse 的 `--lg-modal-width`（Glisse 无 @layer 规则压过 Tailwind，只能走 CSS 变量）；分段控件 md + 单行标签；表格 `min-w-[680px]` + 横滚 + 不透明表头；底部表单网格。

### 第二轮：实机截图 9 项 UI 修复
- Portal 报错：诊断确认是 **Google OAuth `securetoken.googleapis.com` 在国内网络不可达**（curl 502），Monash API 本身可达（401）。不是考试过期/服务关闭。按用户定夺不改数据流，只把 4 语言错误文案改成人话 + 注明网络原因。
- 启动 Logo：84→72px、标题 18→22px、间距收紧。
- WAM 表头黑块：`dark:` 跟随 OS 偏好导致浅色 App 出现深块 → 改用 App 自己的 `.dark` class（`.wam-table-head`）。
- 分段控件溢出：Glisse 固定 84px tab 宽 → 覆盖 104px（WAM / Settings）。
- CourseDetail 标题滚动常驻：复用 `scrollState.canUp` 让标题淡出。
- section 标题 sticky+blur 糊成灰块 → 轻量圆角标签 + 圆点。
- AllUnitsPanel announcement 挤压 → flex-wrap。
- 下载弹窗撑乱 Toolbar：320px Glass 面板改 `position: fixed` + `useLayoutEffect` 量按钮 rect 定位。

### 第三轮：TabBar 横向滚动条（用户："进度条都出来了"）
- 根因：Glisse SegmentedControl 每个 tab 固定宽度，7 个长标签溢出 → 容器画横滚条；Glisse **没有 auto-width 模式**（滑块定位依赖 tab 等宽）。
- 根治：`ui/tabs.tsx` 从 Glisse 控件改为自绘 equal-width flex（`flex-1 min-w-0 truncate`），7 tab 平分容器、无滚动条、保留选中 pill；只影响 CourseDetail + AssignmentsPage，不动 StudyGuidePanel 的 6 个 `role="tab"` 测试契约。

## 三、验证记录
- `npx tsc --noEmit` ✅ 0 错误
- `npx vitest run` ✅ 44 files / 285 tests（含 StudyGuidePanel.test.ts、unitPalette.test.ts）
- `npm run build` ✅
- `cargo test` ✅ 125 + 6 tests
- `npm run tauri build` 🟡 exe(23MB) + MSI(9.7MB) + NSIS(7.0MB) 全部生成；签名步 exit 1（无 `TAURI_SIGNING_PRIVATE_KEY`，预期内）
- 既有 warning：`auth.rs:519 app_handle unused`（Phase 1+2 遗留，非本次引入）
- 未 commit / push；未碰 `dist-aur/`、`dist-local/`、`.impeccable/`；备份在 `fix_backup_20261213/`

## 四、UI/UX 视觉变化（供展示图同步）
- **材质分层**：浮动层（Sidebar / Toolbar / Dialog / Menu / Toast / 下载浮层 / Switch / SegmentedControl / SearchField / Select）保留真 `backdrop-filter` 液态玻璃；滚动内容卡片改为高透亮**陶瓷质感**（不透明感更强、无 blur），避免滚动掉帧。
- **背景**：canvas 实时折射 → 固定径向渐变（蓝/紫/绿/橙/粉五套强调色 × 明暗），视觉更柔、零像素回读。
- **侧栏**：导航行高 30→40px、字号 13→14px、圆角更大；字体栈 Windows 友好。
- **统计卡**：大数字去 `font-mono`（Consolas 斜杠零），改 tabular-nums。
- **WAM 弹窗**：宽度从 520px 提升到 860px（`max-w-3xl`），7 列完整显示；表头浅色实底（不再黑块）；分段控件单行。
- **TabBar**：等宽均分、无横向滚动条；选中态白色 pill。
- **Portal 错误卡**：人话文案 + 网络原因说明，不再是开发者术语。
