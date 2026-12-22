import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Dashboard } from "./pages/Dashboard";
import { LoginPage } from "./pages/LoginPage";
import { LiquidBackdrop } from "./components/LiquidBackdrop";
import { useAppStore } from "./stores/useAppStore";
import { ToastHost } from "./components/ui/toast";
import { loadSavedSession, onSessionExpired, onSessionUserUpdated, registerAiUsageReporter } from "./services/api";
import { refreshExamSchedule } from "./services/examSchedule";
import { ACCENT_COLORS } from "./types";
import { startAgentBridge, onAgentDownloadRequest } from "./services/agentBridge";

function resolveTheme(mode: "light" | "dark" | "system"): "light" | "dark" {
  if (mode === "dark" || mode === "light") return mode;
  if (typeof window !== "undefined" && window.matchMedia) {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return "light";
}

function App() {
  const { isLoggedIn, settings, setLoggedIn, setUser, reset } = useAppStore();
  // Startup gate: keep the login page hidden until the saved session has been restored.
  // Rendering LoginPage before loadSavedSession() resolves made an already-signed-in
  // user see a flash of the landing page on every launch.
  const [sessionChecked, setSessionChecked] = useState(false);
  const [effectiveTheme, setEffectiveTheme] = useState<"light" | "dark">(() =>
    resolveTheme(settings.darkMode)
  );

  // Mirror synced data into the snapshot read by `Muster --mcp` (external agents), and
  // run download plans requested by the MCP server.
  useEffect(() => startAgentBridge(), []);
  useEffect(() => onAgentDownloadRequest(), []);

  useEffect(() => {
    registerAiUsageReporter((inputText, outputText) => {
      useAppStore.getState().recordAiUsage(inputText, outputText);
    });
    return () => registerAiUsageReporter(null);
  }, []);

  // Keep effectiveTheme synchronized with user preference and OS system theme changes.
  useEffect(() => {
    const sync = () => setEffectiveTheme(resolveTheme(settings.darkMode));
    sync();
    if (settings.darkMode !== "system" || typeof window === "undefined" || !window.matchMedia) {
      return;
    }
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [settings.darkMode]);

  // Apply both `.dark` (Muster CSS / Tailwind) and `data-theme` (Glisse) + accent `--lg-*` tokens.
  useEffect(() => {
    const root = document.documentElement;
    const isDark = effectiveTheme === "dark";
    root.classList.toggle("dark", isDark);
    root.setAttribute("data-theme", effectiveTheme);
    // Refraction is the dominant glass cost in Chromium/WebView2. Keep glass
    // frosted, tinted and rim-lit, but never bend the pixels behind it.
    root.setAttribute("data-glisse-refraction", "off");

    const accent = ACCENT_COLORS[settings.accentColor] ?? ACCENT_COLORS.blue;

    root.style.setProperty("--color-primary", isDark ? accent.light : accent.base);
    root.style.setProperty("--color-primary-hover", isDark ? accent.base : accent.hover);
    root.style.setProperty("--color-primary-light", accent.light);
    root.style.setProperty("--color-primary-foreground", isDark ? "#0b1120" : "#FFFFFF");
    root.style.setProperty("--color-ring", isDark ? accent.light : accent.base);

    // Keep accent surface crisp and high-contrast for badges, indicators, and buttons.
    root.style.setProperty("--color-accent", isDark ? accent.light : accent.base);
    root.style.setProperty("--color-accent-foreground", isDark ? "#0b1120" : "#FFFFFF");

    // Glisse Liquid Glass custom properties
    root.style.setProperty("--lg-fill", isDark ? accent.light : accent.base);
    root.style.setProperty("--lg-on", isDark ? accent.light : accent.base);
    root.style.setProperty(
      "--lg-sidebar-selection",
      `color-mix(in srgb, ${accent.base} ${isDark ? "28%" : "18%"}, transparent)`
    );
    root.style.setProperty("--lg-corner-shape", "squircle");
    root.style.setProperty("--lg-sidebar-width", "256px");
  }, [settings.accentColor, effectiveTheme]);

  // P0-2: native window is shown on the very first frame — the user must see an
  // immediate response. Boot-screen removal is deliberately NOT done here: doing
  // it on first paint uncovered an empty placeholder div after MIN_SHOW while
  // loadSavedSession() was still running, producing a long white screen.
  useEffect(() => {
    let cancelled = false;
    const mark = (window as unknown as { __bootMark?: (s: string, d?: string) => void }).__bootMark;
    mark?.("app-effect", "App mounted, first useEffect running");
    requestAnimationFrame(() => {
      if (cancelled) return;
      mark?.("app-raf", "requestAnimationFrame fired (first paint imminent)");
      const win = getCurrentWindow();
      win.show().catch(() => {});
      win.setFocus().catch(() => {});
      win.emit("app-ready").catch(() => {});
    });
    return () => { cancelled = true; };
  }, []);

  // Fade the boot screen only once the saved session has resolved, so the real
  // Dashboard (or LoginPage) is already committed underneath it.
  useEffect(() => {
    if (!sessionChecked) return;
    const mark = (window as unknown as { __bootMark?: (s: string, d?: string) => void }).__bootMark;
    const raf = requestAnimationFrame(() => {
      mark?.("boot-done", "session checked, real app mounted, hiding boot screen");
      (window as unknown as { __bootDone?: () => void }).__bootDone?.();
    });
    return () => cancelAnimationFrame(raf);
  }, [sessionChecked]);

  // Restore saved session instantaneously (<5ms from keyring/disk) alongside
  // IndexedDB store hydration so cached dashboards open immediately without
  // blocking the LOGO screen on network round-trips. Live verification runs
  // asynchronously in Rust and emits `session-expired` / `session-user-updated`.
  useEffect(() => {
    const waitForHydration = (): Promise<void> => {
      if (useAppStore.persist.hasHydrated()) return Promise.resolve();
      return new Promise((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          unsub();
          resolve();
        };
        const unsub = useAppStore.persist.onFinishHydration(finish);
        const timer = setTimeout(finish, 150);
      });
    };

    Promise.all([
      waitForHydration(),
      loadSavedSession(useAppStore.getState().examsFetched),
    ])
      .then(([, result]) => {
        if (result.user) setUser(result.user);
        if (result.loggedIn) {
          setLoggedIn(true);
        } else {
          const cached = useAppStore.getState();
          if (cached.cacheOwnerEmail) cached.requireReauthentication(cached.signedOut ? "signedOut" : "moodle");
          else reset();
        }
      })
      .catch((err) => {
        console.log("Background session check error:", err);
      })
      .finally(() => {
        setSessionChecked(true);
      });
  }, [setLoggedIn, setUser, reset]);

  // Listen for session-expired and background user refresh events from Tauri backend
  useEffect(() => {
    const unlistenExpired = onSessionExpired(() => {
      console.log("Session expired event received, resetting app store");
      useAppStore.getState().requireReauthentication("moodle");
    });
    const unlistenUser = onSessionUserUpdated((user) => {
      setUser(user);
      if (!useAppStore.getState().examsFetched) {
        void refreshExamSchedule();
      }
    });

    return () => {
      unlistenExpired.then((unlisten) => unlisten());
      unlistenUser.then((unlisten) => unlisten());
    };
  }, [reset, setUser]);

  if (!sessionChecked) {
    // The boot screen still covers the window at this point; render nothing but the
    // page background so a signed-in user never sees the landing page flash before
    // the Dashboard mounts.
    return <div className="min-h-screen bg-background" />;
  }

  return (
    <div className="relative min-h-screen text-foreground">
      {isLoggedIn && (
        <LiquidBackdrop theme={effectiveTheme} accentColor={settings.accentColor} />
      )}
      <div className="relative z-10 min-h-screen">
        {isLoggedIn ? <Dashboard /> : <LoginPage />}
        {/* Global toast host: showToast() from anywhere */}
        <ToastHost />
      </div>
    </div>
  );
}

export default App;
