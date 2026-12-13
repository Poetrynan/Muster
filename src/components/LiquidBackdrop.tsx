import type { CSSProperties } from "react";
import type { AccentColor } from "../types";

interface LiquidBackdropProps {
  theme: "light" | "dark";
  accentColor: AccentColor;
}

const ACCENT_ORBS: Record<AccentColor, { primary: string; secondary: string; highlight: string }> = {
  blue: {
    primary: "rgba(0, 109, 174, 0.20)",
    secondary: "rgba(56, 189, 248, 0.16)",
    highlight: "rgba(99, 102, 241, 0.12)",
  },
  purple: {
    primary: "rgba(139, 92, 246, 0.22)",
    secondary: "rgba(192, 132, 252, 0.16)",
    highlight: "rgba(59, 130, 246, 0.12)",
  },
  green: {
    primary: "rgba(16, 185, 129, 0.20)",
    secondary: "rgba(52, 211, 153, 0.15)",
    highlight: "rgba(14, 165, 233, 0.12)",
  },
  orange: {
    primary: "rgba(249, 115, 22, 0.20)",
    secondary: "rgba(251, 191, 36, 0.15)",
    highlight: "rgba(244, 63, 94, 0.10)",
  },
  pink: {
    primary: "rgba(236, 72, 153, 0.20)",
    secondary: "rgba(168, 85, 247, 0.15)",
    highlight: "rgba(56, 189, 248, 0.11)",
  },
};

const DARK_ACCENT_ORBS: Record<AccentColor, { primary: string; secondary: string; highlight: string }> = {
  blue: {
    primary: "rgba(14, 165, 233, 0.24)",
    secondary: "rgba(37, 99, 235, 0.22)",
    highlight: "rgba(99, 102, 241, 0.16)",
  },
  purple: {
    primary: "rgba(168, 85, 247, 0.24)",
    secondary: "rgba(99, 102, 241, 0.20)",
    highlight: "rgba(56, 189, 248, 0.14)",
  },
  green: {
    primary: "rgba(16, 185, 129, 0.22)",
    secondary: "rgba(6, 182, 212, 0.18)",
    highlight: "rgba(59, 130, 246, 0.14)",
  },
  orange: {
    primary: "rgba(249, 115, 22, 0.22)",
    secondary: "rgba(245, 158, 11, 0.18)",
    highlight: "rgba(236, 72, 153, 0.12)",
  },
  pink: {
    primary: "rgba(236, 72, 153, 0.24)",
    secondary: "rgba(139, 92, 246, 0.20)",
    highlight: "rgba(56, 189, 248, 0.14)",
  },
};

/**
 * Full-viewport ambient mesh, now pure CSS.
 *
 * This used to be a <canvas data-glisse-backdrop=""> whose pixels Glisse read
 * back on every scroll/refraction frame — the single biggest cost in WebView2.
 * Refraction is disabled globally (`data-glisse-refraction="off"`), so a static
 * layered radial-gradient gives the same light-and-colour field for free: zero
 * canvas memory, zero JS drawing, zero readback, GPU-composited by the browser.
 * Reduced-transparency is handled by the `.liquid-backdrop` CSS media query.
 */
export function LiquidBackdrop({ theme, accentColor }: LiquidBackdropProps) {
  const palette = theme === "dark" ? DARK_ACCENT_ORBS[accentColor] : ACCENT_ORBS[accentColor];
  const base =
    theme === "dark"
      ? "linear-gradient(135deg, #070b14 0%, #0c1322 50%, #090d18 100%)"
      : "linear-gradient(135deg, #eef3fb 0%, #f6f7fb 50%, #edf2fa 100%)";

  const style: CSSProperties = {
    backgroundImage: [
      `radial-gradient(44vmax circle at 16% 18%, ${palette.primary}, transparent 70%)`,
      `radial-gradient(38vmax circle at 84% 22%, ${palette.secondary}, transparent 70%)`,
      `radial-gradient(42vmax circle at 56% 86%, ${palette.highlight}, transparent 70%)`,
      base,
    ].join(", "),
  };

  return <div aria-hidden="true" className="liquid-backdrop" style={style} />;
}
