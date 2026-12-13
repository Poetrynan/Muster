/**
 * Deterministic academic unit gradient palette for course cards and detail banners.
 * Replaces the uniform flat `bg-sky-400` banner so students can distinguish units
 * at a glance on Liquid Glass surfaces.
 */

export interface UnitGradient {
  background: string;
  badgeBg: string;
}

const UNIT_GRADIENTS: readonly UnitGradient[] = [
  // Monash Sapphire
  {
    background: "linear-gradient(135deg, #006DAE 0%, #0EA5E9 100%)",
    badgeBg: "rgba(0, 109, 174, 0.22)",
  },
  // Deep Indigo
  {
    background: "linear-gradient(135deg, #4338CA 0%, #6366F1 100%)",
    badgeBg: "rgba(79, 70, 229, 0.22)",
  },
  // Royal Violet
  {
    background: "linear-gradient(135deg, #6D28D9 0%, #A855F7 100%)",
    badgeBg: "rgba(124, 58, 237, 0.22)",
  },
  // Teal Emerald
  {
    background: "linear-gradient(135deg, #0F766E 0%, #10B981 100%)",
    badgeBg: "rgba(13, 148, 136, 0.22)",
  },
  // Ocean Cobalt
  {
    background: "linear-gradient(135deg, #1D4ED8 0%, #38BDF8 100%)",
    badgeBg: "rgba(37, 99, 235, 0.22)",
  },
  // Rose Plum
  {
    background: "linear-gradient(135deg, #BE185D 0%, #F472B6 100%)",
    badgeBg: "rgba(219, 39, 119, 0.22)",
  },
  // Warm Amber Coral
  {
    background: "linear-gradient(135deg, #C2410C 0%, #F59E0B 100%)",
    badgeBg: "rgba(234, 88, 12, 0.22)",
  },
  // Slate Cyan
  {
    background: "linear-gradient(135deg, #0E7490 0%, #22D3EE 100%)",
    badgeBg: "rgba(8, 145, 178, 0.22)",
  },
] as const;

export function getUnitGradient(
  codeOrName: string | null | undefined,
  id?: number,
): UnitGradient {
  const key = (codeOrName ?? "").trim();
  if (!key) {
    const idx = typeof id === "number" && Number.isFinite(id)
      ? Math.abs(Math.trunc(id)) % UNIT_GRADIENTS.length
      : 0;
    return UNIT_GRADIENTS[idx];
  }

  let hash = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const index = (hash >>> 0) % UNIT_GRADIENTS.length;
  return UNIT_GRADIENTS[index];
}
