import { describe, expect, it } from "vitest";
import { getUnitGradient } from "./unitPalette";

describe("getUnitGradient", () => {
  it("returns deterministic gradients for identical inputs", () => {
    const a = getUnitGradient("FIT5201", 10);
    const b = getUnitGradient("FIT5201", 99);
    expect(a).toEqual(b);
    expect(a.background).toContain("linear-gradient(");
    expect(a.badgeBg).toContain("rgba(");
  });

  it("handles null, undefined, and empty code strings via id fallback", () => {
    const a = getUnitGradient(null, 3);
    const b = getUnitGradient(undefined, 3);
    const c = getUnitGradient("   ", 3);
    expect(a).toEqual(b);
    expect(b).toEqual(c);
    expect(a.background.length).toBeGreaterThan(0);

    const zero = getUnitGradient(null);
    expect(zero.background.length).toBeGreaterThan(0);
  });

  it("distributes common Monash unit codes across distinct gradients", () => {
    const codes = ["FIT5201", "FIT9132", "FIT5217", "FIT5215", "FIT4005", "FIT5125", "MAT1830", "PHS1011"];
    const unique = new Set(codes.map((code) => getUnitGradient(code).background));
    expect(unique.size).toBeGreaterThanOrEqual(4);
  });
});
