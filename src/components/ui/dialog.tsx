import * as React from "react";
import { Modal } from "glisse";
import { X } from "lucide-react";
import { cn } from "../../lib/utils";
import { Button } from "./button";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
  ariaLabel?: string;
}

/**
 * Glisse sizes `.lg-modal-card.lg-glass` with
 * `width: min(100% - 32px, var(--lg-modal-width, 520px))`. That rule is not in a
 * @layer, so Tailwind's `max-w-*` utilities (which live in @layer utilities)
 * never win. Map the familiar width classes onto Glisse's CSS variables so
 * `className="max-w-3xl"` actually widens the card instead of being ignored.
 */
const MODAL_WIDTHS: Record<string, string> = {
  "max-w-4xl": "920px",
  "max-w-3xl": "860px",
  "max-w-2xl": "680px",
  "max-w-xl": "600px",
  "max-w-lg": "540px",
  "max-w-md": "460px",
};

export function Dialog({ open, onClose, children, className, ariaLabel }: DialogProps) {
  if (!open) return null;

  const widthClass = className?.split(/\s+/).find((c) => c in MODAL_WIDTHS);
  const resolvedWidth = widthClass ? MODAL_WIDTHS[widthClass] : undefined;
  const style: React.CSSProperties = {
    ...(resolvedWidth ? { "--lg-modal-width": resolvedWidth } : {}),
    "--lg-modal-height": "88vh",
  } as React.CSSProperties;

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      closeButton={false}
      aria-label={ariaLabel ?? "Dialog"}
      className={cn("w-full", className)}
      style={style}
    >
      <div className="p-5 sm:p-6">{children}</div>
    </Modal>
  );
}

interface DialogHeaderProps {
  title: string;
  description?: string;
  onClose?: () => void;
}

export function DialogHeader({ title, description, onClose }: DialogHeaderProps) {
  return (
    <div className="mb-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold leading-snug">{title}</h2>
        {onClose && (
          <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={onClose} aria-label="Close">
            <X className="w-4 h-4" />
          </Button>
        )}
      </div>
      {description && (
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      )}
    </div>
  );
}

export function DialogContent({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("py-1", className)}>{children}</div>;
}

export function DialogFooter({ children }: { children: React.ReactNode }) {
  return <div className="mt-5 flex justify-end gap-2">{children}</div>;
}
