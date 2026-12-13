import { useState } from "react";
import { Button as GlisseButton, Dialog as GlisseDialog } from "glisse";
import { useTranslation } from "../i18n/useTranslation";
import { useAppStore } from "../stores/useAppStore";
import { logout } from "../services/api";

/**
 * Sign-out confirmation. Signing out always ends the Moodle session and removes the
 * portal credential from the OS keychain (backend `logout`). Local data is kept by
 * default — signing back in with the same account picks it up — and can be removed
 * explicitly for a shared computer. Downloaded files are never touched here.
 */
export function LogoutDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState<"keep" | "clear" | null>(null);

  const signOut = async (clearData: boolean) => {
    if (busy) return;
    setBusy(clearData ? "clear" : "keep");
    try {
      await logout();
    } catch (err) {
      // A failed backend call must not trap the user in a signed-in UI.
      console.warn("logout failed:", err);
    }
    if (clearData) {
      useAppStore.persist.clearStorage();
    }
    useAppStore.getState().signOut(clearData);
    setBusy(null);
    onClose();
  };

  return (
    <GlisseDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && busy === null) onClose();
      }}
      dismissible={busy === null}
      title={t("logout.title")}
      description={
        <span className="block space-y-2">
          <span className="block">{t("logout.body")}</span>
          <span className="block text-xs opacity-80">{t("logout.clearHint")}</span>
        </span>
      }
      actions={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <GlisseButton onClick={onClose} disabled={busy !== null}>
            {t("logout.cancel")}
          </GlisseButton>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <GlisseButton
              destructive
              loading={busy === "clear"}
              disabled={busy !== null}
              onClick={() => signOut(true)}
            >
              {busy === "clear" ? t("logout.working") : t("logout.clear")}
            </GlisseButton>
            <GlisseButton
              variant="filled"
              loading={busy === "keep"}
              disabled={busy !== null}
              onClick={() => signOut(false)}
              autoFocus
            >
              {busy === "keep" ? t("logout.working") : t("logout.keep")}
            </GlisseButton>
          </div>
        </div>
      }
    />
  );
}
