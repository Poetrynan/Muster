import { useEffect, useMemo, useState } from "react";
import { Bot, Check, Copy, ExternalLink, PlugZap } from "lucide-react";
import { Select as GlisseSelect } from "glisse";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { showToast } from "./ui/toast";
import { useTranslation } from "../i18n/useTranslation";
import {
  AGENT_CLIENTS,
  agentClientLogoUrl,
  agentClientMonogram,
  buildClientSnippet,
  musterExecutablePath,
  type AgentClient,
} from "../lib/agentClients";
import { getDesktopPlatform } from "../lib/utils";

const isTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

/**
 * A client's bundled brand mark. The logo ships locally in `public/agent-icons/` so it
 * works offline and with no icon CDN; if the image cannot load, a monogram tile is shown
 * instead of a broken image.
 */
function AgentLogo({ client, className }: { client: AgentClient; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex items-center justify-center rounded-lg bg-secondary text-foreground font-semibold text-[10px] leading-none ${className ?? ""}`}
      >
        {agentClientMonogram(client.name)}
      </span>
    );
  }
  return (
    <img
      src={agentClientLogoUrl(client)}
      alt=""
      loading="lazy"
      draggable={false}
      onError={() => setFailed(true)}
      className={`object-contain ${client.logoClass ?? ""} ${className ?? ""}`}
    />
  );
}

export function AgentConnectPanel() {
  const { t, lang } = useTranslation();
  const [clientId, setClientId] = useState<string>("claude-desktop");
  const [copied, setCopied] = useState(false);
  const [exePath, setExePath] = useState<string>("");

  // Prefer the running binary's real path (self-contained install); fall back to the
  // per-platform default when the bridge is unavailable (browser preview / tests).
  useEffect(() => {
    if (!isTauri) return;
    let cancelled = false;
    import("@tauri-apps/api/core")
      .then(({ invoke }) => invoke<string>("get_agent_executable_path"))
      .then((p) => {
        if (!cancelled && p) setExePath(p);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const platform = getDesktopPlatform();
  const client = useMemo(
    () => AGENT_CLIENTS.find((c) => c.id === clientId) ?? AGENT_CLIENTS[0],
    [clientId],
  );
  const snippet = useMemo(() => buildClientSnippet(client, exePath || undefined, platform), [client, exePath, platform]);
  const location = useMemo(() => {
    if (platform === "windows") return client.locations.windows;
    if (platform === "macos") return client.locations.macOS;
    return client.locations.linux;
  }, [client, platform]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      showToast(t("settings.agent.copied"));
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast(t("settings.agent.copyFailed"));
    }
  };

  const fallbackExe = musterExecutablePath(platform);
  const usingRealPath = Boolean(exePath);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-1">{t("settings.agent.title")}</h2>
        <p className="text-muted-foreground">{t("settings.agent.subtitle")}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bot className="w-4 h-4" />
            {t("settings.agent.pickClient")}
          </CardTitle>
          <CardDescription>{t("settings.agent.pickClientDesc")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-muted-foreground">{t("settings.agent.client")}</span>
              <GlisseSelect
                aria-label={t("settings.agent.client")}
                value={clientId}
                onValueChange={(v) => {
                  if (v) setClientId(v);
                  setCopied(false);
                }}
                items={AGENT_CLIENTS.map((c) => ({ value: c.id, label: c.name }))}
              />
            </label>
            <Button variant="outline" className="h-9 gap-1.5" onClick={() => void copy()}>
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? t("settings.agent.copied") : t("settings.agent.copy")}
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {AGENT_CLIENTS.map((c) => {
              const active = c.id === clientId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setClientId(c.id);
                    setCopied(false);
                  }}
                  aria-pressed={active}
                  title={c.name}
                  className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    active
                      ? "border-primary bg-primary/10"
                      : "border-border bg-secondary/30 hover:bg-secondary/60"
                  }`}
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-background/80 border border-border/60">
                    <AgentLogo client={c} className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 truncate text-xs font-medium">{c.name}</span>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-border bg-secondary/30 p-3 space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border/60 bg-background">
                  <AgentLogo client={client} className="h-6 w-6" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium">{client.name}</p>
                  <p className="text-xs text-muted-foreground">{client.note}</p>
                </div>
              </div>
              <span className="shrink-0 rounded-full border border-border bg-background px-2 py-0.5 text-[10px] text-muted-foreground">
                {t("settings.agent.count", { count: AGENT_CLIENTS.length })}
              </span>
            </div>
            <div className="text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{t("settings.agent.configFile")}:</span> {client.configFile}
            </div>
            <div className="text-xs text-muted-foreground break-all">
              <span className="font-medium text-foreground">{t("settings.agent.location")}:</span> {location}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">{t("settings.agent.snippet")}</span>
              <span className="text-[10px] text-muted-foreground">{client.language.toUpperCase()}</span>
            </div>
            <pre className="max-h-72 overflow-auto rounded-xl border border-border bg-background p-3 text-[11px] leading-relaxed font-mono whitespace-pre-wrap break-all select-all">
              {snippet}
            </pre>
            <p className="text-[11px] text-muted-foreground">
              {t("settings.agent.exeHint", { path: usingRealPath ? exePath : fallbackExe })}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-muted/40 p-3 text-xs text-muted-foreground leading-relaxed space-y-1.5">
            <p className="font-medium text-foreground flex items-center gap-1.5">
              <PlugZap className="w-3.5 h-3.5" />
              {t("settings.agent.howTitle")}
            </p>
            <p>{t("settings.agent.how1")}</p>
            <p>{t("settings.agent.how2")}</p>
            <p>{t("settings.agent.how3")}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <a
              className="inline-flex items-center gap-1 text-primary hover:underline"
              href="https://github.com/Poetrynan/Muster/blob/main/AGENT-MCP.md"
              target="_blank"
              rel="noreferrer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              AGENT-MCP.md
            </a>
            <span className="text-muted-foreground">·</span>
            <span className="text-muted-foreground">{t("settings.agent.docsHint")}</span>
          </div>

          <p className="text-[11px] text-muted-foreground">
            {lang === "zh"
              ? "说明：不同客户端的配置文件位置可能随版本变化；如未生效，请以该客户端当前的 MCP 文档为准。"
              : t("settings.agent.versionHint")}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export type { AgentClient };
