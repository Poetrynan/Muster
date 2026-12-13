import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button as GlisseButton, Glass, Progress as GlisseProgress } from "glisse";
import { AlertCircle, CheckCircle2, Download, FolderOpen, X } from "lucide-react";
import { useAppStore } from "../stores/useAppStore";
import { useTranslation } from "../i18n/useTranslation";
import { Button } from "./ui/button";
import { Dialog } from "./ui/dialog";
import type { DownloadItem } from "../services/api";

const openDownloadFolder = async (filePath: string) => {
  try {
    const { openPath } = await import("@tauri-apps/plugin-opener");
    const dir = filePath.replace(/\\[^\\/]+$/, "").replace(/\/[^/]+$/, "");
    await openPath(dir);
  } catch (err) {
    console.warn("openPath failed, falling back to revealItemInDir:", err);
    try {
      const { revealItemInDir } = await import("@tauri-apps/plugin-opener");
      await revealItemInDir(filePath);
    } catch (err2) {
      console.warn("revealItemInDir failed:", err2);
    }
  }
};

interface DownloadCenterProps {
  /** When this value changes the dropdown closes (e.g. the active tab). */
  autoCloseKey?: string | number;
}

/**
 * Shared download center — Liquid Glass toolbar button, floating Glass dropdown
 * panel, and "view all" modal.
 */
export function DownloadCenter({ autoCloseKey }: DownloadCenterProps) {
  const { t } = useTranslation();
  const downloads = useAppStore((s) => s.downloads);
  const removeDownload = useAppStore((s) => s.removeDownload);
  const clearDownloads = useAppStore((s) => s.clearDownloads);

  const [dlOpen, setDlOpen] = useState(false);
  const [dlModalOpen, setDlModalOpen] = useState(false);
  const dlPanelRef = useRef<HTMLDivElement>(null);
  const dlBtnRef = useRef<HTMLDivElement>(null);
  const [dlAnchor, setDlAnchor] = useState<{ top: number; right: number } | null>(null);

  // Fixed-layer positioning: measure the toolbar button, then render the panel
  // as a viewport-fixed layer. Keeping the 320px panel out of the Toolbar's
  // flex flow is what stops the surrounding toolbar items from being shoved.
  useLayoutEffect(() => {
    if (!dlOpen) { setDlAnchor(null); return; }
    const place = () => {
      const el = dlBtnRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      setDlAnchor({ top: r.bottom + 8, right: window.innerWidth - r.right });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [dlOpen]);

  const activeDownloadCount = downloads.filter((x) => x.status === "downloading").length;

  useEffect(() => {
    setDlOpen(false);
  }, [autoCloseKey]);

  useEffect(() => {
    if (!dlOpen) return;
    const handleOutsideClick = (e: MouseEvent | TouchEvent) => {
      if (dlPanelRef.current && !dlPanelRef.current.contains(e.target as Node)) {
        setDlOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDlOpen(false);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [dlOpen]);

  const pctOf = (dl: DownloadItem) =>
    dl.total && dl.total > 0 ? Math.min(100, Math.round((dl.received / dl.total) * 100)) : 0;
  const speedTextOf = (dl: DownloadItem) =>
    dl.speed > 0 ? `${(dl.speed / 1024 / 1024).toFixed(1)} MB/s` : "";
  const sizeTextOf = (dl: DownloadItem) =>
    dl.total && dl.total > 0
      ? `${(dl.received / 1024 / 1024).toFixed(1)} / ${(dl.total / 1024 / 1024).toFixed(1)} MB`
      : dl.received > 0
        ? `${(dl.received / 1024 / 1024).toFixed(1)} MB`
        : "";

  const statusIcon = (dl: DownloadItem) =>
    dl.status === "downloading" ? (
      <div className="w-4 h-4 border-2 border-primary/30 border-t-primary rounded-full animate-spin shrink-0" />
    ) : dl.status === "done" ? (
      <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
    ) : (
      <AlertCircle className="w-4 h-4 text-destructive shrink-0" />
    );

  const renderItem = (dl: DownloadItem, showRemoveAlways: boolean) => (
    <div key={dl.key} className={`glass-surface rounded-xl p-2.5 ${showRemoveAlways ? "" : ""}`}>
      <div className="flex items-center gap-2">
        {statusIcon(dl)}
        <p className="text-xs font-medium truncate flex-1">{dl.name}</p>
        {(showRemoveAlways || dl.status !== "downloading") && (
          <Button variant="ghost" size="sm" className="h-6 px-2" onClick={() => removeDownload(dl.key)} aria-label={t("common.close")}>
            <X className="w-3 h-3" />
          </Button>
        )}
      </div>
      {dl.status === "downloading" && (
        <div className="mt-2 space-y-1">
          <GlisseProgress aria-label={dl.name} value={pctOf(dl)} max={100} />
          <p className="text-[11px] text-muted-foreground tabular-nums">
            {pctOf(dl)}% {sizeTextOf(dl) && `· ${sizeTextOf(dl)}`} {speedTextOf(dl) && `· ${speedTextOf(dl)}`}
          </p>
        </div>
      )}
      {dl.status === "done" && (
        <div className="flex items-center justify-between mt-1">
          <p className="text-[11px] text-success">{t("downloads.done")}</p>
          {dl.path && (
            <Button variant="ghost" size="sm" className="h-6 px-2" onClick={() => openDownloadFolder(dl.path!)}>
              <FolderOpen className="w-3 h-3 mr-1" />
              {t("downloads.openFolder")}
            </Button>
          )}
        </div>
      )}
      {dl.status === "error" && (
        <p className="text-[11px] text-destructive mt-1">
          {t("downloads.failed")}{dl.error ? `: ${dl.error}` : ""}
        </p>
      )}
    </div>
  );

  return (
    <>
      <div className="relative" ref={dlPanelRef}>
        <div className="relative inline-flex" ref={dlBtnRef}>
          <GlisseButton
            icon={<Download />}
            onClick={() => setDlOpen((v) => !v)}
            aria-label={t("downloads.openPanel")}
            title={t("downloads.title")}
          />
          {activeDownloadCount > 0 && (
            <span className="pointer-events-none absolute -top-0.5 -right-0.5 inline-flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-semibold tabular-nums shadow">
              {activeDownloadCount}
            </span>
          )}
        </div>
        {dlOpen && dlAnchor && (
          <div style={{ position: "fixed", top: dlAnchor.top, right: dlAnchor.right, zIndex: 9998 }}>
          <Glass
            variant="regular"
            style={{ borderRadius: 20, padding: 12 }}
            className="w-80 shadow-2xl"
          >
            <div className="space-y-2 max-h-80 overflow-y-auto">
              <div className="flex items-center justify-between mb-1 px-0.5">
                <span className="text-sm font-semibold">{t("downloads.title")}</span>
                {downloads.length > 0 && (
                  <Button variant="ghost" size="sm" onClick={clearDownloads}>
                    {t("downloads.clearAll")}
                  </Button>
                )}
              </div>
              {downloads.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-6">{t("downloads.empty")}</p>
              )}
              {downloads.slice(0, 5).map((dl) => renderItem(dl, false))}
              {downloads.length > 5 && (
                <Button variant="outline" size="sm" className="w-full mt-1" onClick={() => setDlModalOpen(true)}>
                  {t("dashboard.downloadsViewAll", { count: downloads.length })}
                </Button>
              )}
            </div>
          </Glass>
          </div>
        )}
      </div>

      <Dialog open={dlModalOpen} onClose={() => setDlModalOpen(false)} ariaLabel={t("downloads.title")} className="w-[560px] max-w-[92vw]">
        <div>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-foreground">{t("downloads.title")}</h3>
            <span className="text-xs text-muted-foreground tabular-nums">{downloads.length}</span>
          </div>
          {downloads.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">{t("downloads.empty")}</p>
          ) : (
            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
              {downloads.map((dl) => renderItem(dl, true))}
            </div>
          )}
          <div className="flex justify-between mt-4 pt-3 border-t border-border/60">
            <Button variant="outline" size="sm" onClick={clearDownloads}>
              {t("downloads.clearAll")}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setDlModalOpen(false)}>
              {t("common.close")}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
