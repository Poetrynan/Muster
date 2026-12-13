import { useEffect, useState } from "react";
import { Button as GlisseButton, Glass } from "glisse";
import { motion } from "framer-motion";
import { AlertCircle } from "lucide-react";
import { useAppStore } from "../stores/useAppStore";
import { useTranslation } from "../i18n/useTranslation";
import { LanguageSelect } from "../components/LanguageSelect";
import { startSSOLoginWebView, onAuthProgress, type AuthProgress, type AuthProgressStage } from "../services/api";
import appIcon from "../assets/app-icon.png";

/**
 * Official Monash brand colours —— monash.edu/brandbook/brand-elements/colours
 *  Primary (the only one): Monash Blue #006DAE / PMS 2945C
 *  Tertiary: Blueberry #121256 (the left panel's solid background)
 */
const MONASH = {
  blue: "#006DAE",
  blueberry: "#121256",
} as const;

/**
 * The login page is forced to light mode: regardless of the global darkMode setting, fixed light tokens are used here.
 * The CSS variables are overridden locally on this page's root node —— a closer scope than `.dark`
 * on documentElement, so bg-background / text-foreground etc. on every child resolve to light values.
 */
const LIGHT_TOKENS = {
  "--color-background": "#FFFFFF",
  "--color-foreground": "#000000",
  "--color-card": "#FFFFFF",
  "--color-muted": "#F5F5F5",
  "--color-muted-foreground": "#666666",
  "--color-border": "#E0E0E0",
  "--color-ring": MONASH.blue,
} as React.CSSProperties;

export function LoginPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [appVersion, setAppVersion] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [authProgress, setAuthProgress] = useState<AuthProgress | null>(null);
  const { completeLogin, reauthReason } = useAppStore();
  const { t, lang } = useTranslation();

  // Footer version comes from the runtime (tauri.conf.json) — never hardcoded,
  // so a release can never ship with a stale version string.
  useEffect(() => {
    let cancelled = false;
    import("../services/updater")
      .then((m) => m.getCurrentAppVersion())
      .then((v) => {
        if (!cancelled) setAppVersion(v);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Real backend stage progress during silent background SSO sign-in.
  useEffect(() => {
    let active = true;
    let unlisten: (() => void) | undefined;
    onAuthProgress((p) => {
      if (active) setAuthProgress(p);
    })
      .then((fn) => {
        if (active) unlisten = fn;
        else fn();
      })
      .catch(() => {});
    return () => {
      active = false;
      unlisten?.();
    };
  }, []);

  const handleLoginResponse = (response: {
    success: boolean;
    message: string;
    user?: any;
  }) => {
    if (response.success) {
      completeLogin(
        response.user || {
          id: 1,
          username: "student",
          fullName: "Monash Student",
          email: "student@monash.edu",
          profileImage: "",
        }
      );
    } else {
      setError(response.message || t("login.errorConnection"));
    }
  };

  const handleSSOLogin = async () => {
    setIsLoading(true);
    setError(null);
    setAuthProgress({ stage: "opening", done: 1, total: 6, percent: 12, interactive: false });
    try {
      const response = await startSSOLoginWebView();
      handleLoginResponse(response);
    } catch (err) {
      console.error("SSO login error:", err);
      const errorMessage = err instanceof Error ? err.message : String(err);
      const isCancelled =
        errorMessage.includes("窗口已关闭") ||
        errorMessage.includes("取消") ||
        errorMessage.includes("Login cancelled") ||
        errorMessage.includes("PORTAL_CANCELLED");
      if (!isCancelled) {
        // Keep the friendly text, but expose the code so a failure can be diagnosed.
        const code = errorMessage.match(/PORTAL_[A-Z_]+/)?.[0];
        setError(code ? `${t("login.unifiedIncomplete")} (${code})` : errorMessage || t("login.errorConnection"));
      }
    } finally {
      setIsLoading(false);
      setAuthProgress(null);
    }
  };

  // Landing copy is fully localized (zh / en / ja / ko). Plain statements of what the
  // app does — no adjectives, no claims the app does not back up.
  const COPY = {
    zh: {
      tagline: "Monash 学生的课程助手",
      heroTitle: "所有课程，一个地方看完",
      heroBody: "登录后，Muster 会把各门课的截止日期、资料和公告整理到一处，之后在后台保持更新。",
      previewTitle: "未来 7 天截止",
      previewItems: [
        { title: "Assignment 2", unit: "FIT1045", due: "2 天后" },
        { title: "Weekly quiz 5", unit: "MAT1830", due: "4 天后" },
        { title: "Lab report", unit: "PHS1011", due: "6 天后" },
      ],
      previewNote: "示例数据",
      footerLocal: "数据只保存在这台电脑上",
      welcome: "登录",
      welcomeBody: "使用 Monash 学生账号，通过学校官方页面登录。",
      signIn: "使用 Monash 账号登录",
      securityNote: "Muster 不会看到你的密码，登录凭证保存在系统钥匙串中。",
      footNote: "非 Monash 官方出品，与 Monash University 无关联",
      errorTitle: "登录错误",
      signingIn: "正在后台登录…",
      authStages: {
        opening: "正在启动后台登录会话…",
        portal: "正在后台连接 Monash 学生门户…",
        waitingForUser: "请在弹出的 Monash 窗口中完成登录",
        moodle: "门户已就绪，正在后台登录 Moodle…",
        cookies: "登录成功，正在读取会话凭证…",
        verifying: "正在验证账号并保存登录状态…",
        done: "登录完成，正在进入主页…",
      } as Record<AuthProgressStage, string>,
      authSilentHint: "登录窗口默认在后台静默加载，如需输入密码或验证会自动弹出。",
      authInteractiveHint: "检测到需要身份验证，请在弹出的 Monash 窗口中完成操作。",
    },
    en: {
      tagline: "A course companion for Monash students",
      heroTitle: "All your units, in one place",
      heroBody: "Once you sign in, Muster collects deadlines, materials and announcements from every unit and keeps them up to date in the background.",
      previewTitle: "Due in the next 7 days",
      previewItems: [
        { title: "Assignment 2", unit: "FIT1045", due: "in 2 days" },
        { title: "Weekly quiz 5", unit: "MAT1830", due: "in 4 days" },
        { title: "Lab report", unit: "PHS1011", due: "in 6 days" },
      ],
      previewNote: "Sample data",
      footerLocal: "Your data stays on this computer",
      welcome: "Sign in",
      welcomeBody: "Use your Monash student account on the university's own sign-in page.",
      signIn: "Sign in with Monash",
      securityNote: "Muster never sees your password. Your session is kept in the system keychain.",
      footNote: "Not a Monash product, not affiliated with Monash University",
      errorTitle: "Sign-in error",
      signingIn: "Signing in…",
      authStages: {
        opening: "Starting background sign-in…",
        portal: "Connecting to Monash Student Portal…",
        waitingForUser: "Complete sign-in in the Monash window",
        moodle: "Portal verified, signing into Moodle…",
        cookies: "Signed in, reading session cookies…",
        verifying: "Verifying account and saving session…",
        done: "All set, opening your dashboard…",
      } as Record<AuthProgressStage, string>,
      authSilentHint: "Sign-in runs silently in the background; a Monash window opens only if password or MFA is required.",
      authInteractiveHint: "Verification required — please finish signing in using the Monash window.",
    },
    ja: {
      tagline: "Monash 学生のためのコースアシスタント",
      heroTitle: "すべての科目を、ひとつの場所で",
      heroBody: "ログインすると、Muster が各科目の締め切り・資料・お知らせを一か所にまとめ、その後もバックグラウンドで更新します。",
      previewTitle: "7 日以内の締め切り",
      previewItems: [
        { title: "Assignment 2", unit: "FIT1045", due: "2 日後" },
        { title: "Weekly quiz 5", unit: "MAT1830", due: "4 日後" },
        { title: "Lab report", unit: "PHS1011", due: "6 日後" },
      ],
      previewNote: "サンプルデータ",
      footerLocal: "データはこのコンピューターにのみ保存されます",
      welcome: "ログイン",
      welcomeBody: "Monash の学生アカウントで、大学の公式ページからログインします。",
      signIn: "Monash アカウントでログイン",
      securityNote: "Muster がパスワードを見ることはありません。ログイン情報はシステムのキーチェーンに保存されます。",
      footNote: "Monash 公式製品ではなく、Monash University とは無関係です",
      errorTitle: "ログインエラー",
      signingIn: "バックグラウンドでログイン中…",
      authStages: {
        opening: "バックグラウンド認証を開始中…",
        portal: "Monash 学生ポータルへ接続中…",
        waitingForUser: "表示された Monash 画面で認証を完了してください",
        moodle: "ポータル確認完了、Moodle へログイン中…",
        cookies: "認証成功、セッション情報を取得中…",
        verifying: "アカウントを確認して認証情報を保存中…",
        done: "ログイン完了、ホーム画面へ移動中…",
      } as Record<AuthProgressStage, string>,
      authSilentHint: "認証は既定でバックグラウンド実行されます。パスワードや MFA が必要な場合のみ画面が表示されます。",
      authInteractiveHint: "本人確認が必要です。表示された Monash ウィンドウで操作を完了してください。",
    },
    ko: {
      tagline: "Monash 학생을 위한 코스 도우미",
      heroTitle: "모든 과목을 한곳에서",
      heroBody: "로그인하면 Muster가 각 과목의 마감일·자료·공지를 한곳에 모으고, 이후에도 백그라운드에서 최신 상태로 유지합니다.",
      previewTitle: "7일 이내 마감",
      previewItems: [
        { title: "Assignment 2", unit: "FIT1045", due: "2일 후" },
        { title: "Weekly quiz 5", unit: "MAT1830", due: "4일 후" },
        { title: "Lab report", unit: "PHS1011", due: "6일 후" },
      ],
      previewNote: "예시 데이터",
      footerLocal: "데이터는 이 컴퓨터에만 저장됩니다",
      welcome: "로그인",
      welcomeBody: "Monash 학생 계정으로 학교 공식 페이지에서 로그인합니다.",
      signIn: "Monash 계정으로 로그인",
      securityNote: "Muster는 비밀번호를 볼 수 없습니다. 로그인 정보는 시스템 키체인에 저장됩니다.",
      footNote: "Monash 공식 제품이 아니며 Monash University와 무관합니다",
      errorTitle: "로그인 오류",
      signingIn: "백그라운드 로그인 중…",
      authStages: {
        opening: "백그라운드 로그인 세션 시작 중…",
        portal: "Monash 학생 포털에 연결 중…",
        waitingForUser: "열린 Monash 창에서 로그인을 완료하세요",
        moodle: "포털 확인 완료, Moodle 백그라운드 로그인 중…",
        cookies: "로그인 성공, 세션 자격 증명 읽는 중…",
        verifying: "계정 확인 및 로그인 상태 저장 중…",
        done: "로그인 완료, 홈으로 이동 중…",
      } as Record<AuthProgressStage, string>,
      authSilentHint: "로그인 창은 기본적으로 백그라운드에서 실행되며, 비밀번호나 2단계 인증이 필요할 때만 표시됩니다.",
      authInteractiveHint: "인증이 필요합니다. 열린 Monash 창에서 로그인을 완료해 주세요.",
    },
  } as const;

  const copy = COPY[lang as keyof typeof COPY] ?? COPY.en;

  return (
    <div
      style={LIGHT_TOKENS}
      data-theme="light"
      className="h-screen w-full flex bg-background text-foreground overflow-hidden"
    >
      {/* ============ Left: Monash ambient mesh canvas + floating Liquid Glass preview ============ */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.35 }}
        data-glisse-backdrop=""
        className="relative w-[52%] p-10 flex flex-col justify-between overflow-hidden"
        style={{
          background:
            "radial-gradient(circle at 18% 20%, rgba(14, 165, 233, 0.35) 0%, transparent 45%), radial-gradient(circle at 85% 82%, rgba(99, 102, 241, 0.35) 0%, transparent 48%), linear-gradient(145deg, #0b1046 0%, #121256 45%, #005086 100%)",
        }}
      >
        {/* Brand */}
        <div className="flex items-center gap-3 shrink-0">
          <img src={appIcon} alt="" className="w-10 h-10 rounded-xl shadow-md object-contain" />
          <div>
            <div className="font-bold text-lg text-white tracking-tight leading-tight">Muster</div>
            <p className="text-[13px] text-white/70">{copy.tagline}</p>
          </div>
        </div>

        {/* Statement + Liquid Glass preview card */}
        <div className="max-w-md">
          <h1 className="text-[32px] font-bold text-white tracking-tight leading-[1.2]">
            {copy.heroTitle}
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-white/75">{copy.heroBody}</p>

          <figure className="mt-8" data-theme="dark">
            <Glass
              variant="regular"
              style={{ borderRadius: 24, padding: 18 }}
              className="text-white shadow-[0_28px_56px_-18px_rgba(0,0,0,0.55)]"
            >
              <figcaption className="mb-3 flex items-baseline justify-between px-1">
                <span className="text-sm font-semibold">{copy.previewTitle}</span>
                <span className="text-[11px] text-white/60">{copy.previewNote}</span>
              </figcaption>
              <ul className="space-y-2">
                {copy.previewItems.map((item, i) => (
                  <li
                    key={item.unit}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-white/10 border border-white/15 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-white">{item.title}</p>
                      <p className="text-[11px] text-white/65">{item.unit}</p>
                    </div>
                    <span
                      className="shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                      style={
                        i === 0
                          ? { background: "rgba(248, 113, 113, 0.25)", color: "#FECACA" }
                          : { background: "rgba(255, 255, 255, 0.14)", color: "#E2E8F0" }
                      }
                    >
                      {item.due}
                    </span>
                  </li>
                ))}
              </ul>
            </Glass>
          </figure>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between text-[12px] text-white/60 shrink-0">
          <span>© 2026 Muster</span>
          <span>{copy.footerLocal}</span>
        </div>
      </motion.div>

      {/* ============ Right: translucent light glass sign-in panel ============ */}
      <div
        data-glisse-backdrop=""
        className="relative w-[48%] p-10 flex flex-col justify-between items-center overflow-hidden"
        style={{
          background:
            "radial-gradient(circle at 80% 15%, rgba(0, 109, 174, 0.14) 0%, transparent 45%), radial-gradient(circle at 20% 85%, rgba(56, 189, 248, 0.12) 0%, transparent 45%), #f3f6fb",
        }}
      >
        <div className="w-full flex items-center justify-end shrink-0">
          <LanguageSelect />
        </div>

        <Glass
          variant="regular"
          style={{ borderRadius: 28, padding: 28 }}
          className="w-full max-w-sm my-auto space-y-6"
        >
          <div>
            <h2 className="text-2xl font-bold text-foreground tracking-tight">{copy.welcome}</h2>
            <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{copy.welcomeBody}</p>
          </div>

          {reauthReason && (
            <p role="status" className="rounded-xl glass-surface p-3 text-sm">
              {t(reauthReason === "signedOut" ? "login.signedOut" : "login.reauthRequired")}
            </p>
          )}
          {error && (
            <div
              role="alert"
              aria-live="assertive"
              className="flex items-start gap-2.5 p-3 rounded-xl bg-destructive/10 text-sm text-destructive"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">{t("login.errorTitle") || copy.errorTitle}</p>
                <p className="mt-0.5 opacity-90 leading-relaxed whitespace-pre-line">{error}</p>
              </div>
            </div>
          )}

          <div className="space-y-3">
            <GlisseButton
              type="submit"
              variant="filled"
              size="lg"
              tint={MONASH.blue}
              loading={isLoading}
              style={{ width: "100%" }}
              onClick={handleSSOLogin}
            >
              {isLoading ? (t("login.signingIn") || copy.signingIn) : copy.signIn}
            </GlisseButton>
            {isLoading && (() => {
              const progress = authProgress ?? {
                stage: "opening" as AuthProgressStage,
                done: 1,
                total: 6,
                percent: 12,
                interactive: false,
              };
              const pct = Math.min(100, Math.max(5, progress.percent ?? Math.round((progress.done / Math.max(progress.total, 1)) * 100)));
              const isInteractive = Boolean(progress.interactive || progress.stage === "waitingForUser");
              const stageLabel = copy.authStages[progress.stage] ?? copy.authStages.opening;
              return (
                <div
                  role="status"
                  aria-live="polite"
                  className="rounded-2xl glass-surface border border-black/[0.06] p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${
                          isInteractive ? "bg-amber-500 animate-pulse" : "bg-[#006DAE] animate-pulse"
                        }`}
                      />
                      <span className="font-semibold text-foreground truncate">{stageLabel}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 tabular-nums text-[11px] font-medium text-muted-foreground">
                      <span>{pct}%</span>
                      <span className="opacity-45">·</span>
                      <span>
                        {progress.done}/{progress.total}
                      </span>
                    </div>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={pct}
                    aria-label={stageLabel}
                    className="relative h-2 w-full overflow-hidden rounded-full bg-black/[0.08]"
                  >
                    <div
                      className="relative h-full rounded-full overflow-hidden transition-[width] duration-500 ease-out"
                      style={{
                        width: `${pct}%`,
                        background: isInteractive
                          ? "linear-gradient(90deg, #d97706, #f59e0b)"
                          : `linear-gradient(90deg, ${MONASH.blue}, #0ea5e9)`,
                      }}
                    >
                      {pct < 100 && (
                        <div
                          aria-hidden="true"
                          className="login-progress-shimmer absolute inset-y-0 w-1/2"
                          style={{
                            background:
                              "linear-gradient(90deg, transparent, rgba(255,255,255,0.45), transparent)",
                          }}
                        />
                      )}
                    </div>
                  </div>
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    {isInteractive ? copy.authInteractiveHint : copy.authSilentHint}
                  </p>
                </div>
              );
            })()}
            <p className="text-xs leading-relaxed text-muted-foreground">{copy.securityNote}</p>
          </div>
        </Glass>

        <p className="text-xs text-center text-muted-foreground shrink-0">
          {`v${appVersion} · ${copy.footNote}`}
        </p>
      </div>
    </div>
  );
}
