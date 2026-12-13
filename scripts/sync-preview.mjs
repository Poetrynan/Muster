// Sync preview assets from the single source of truth (assets/preview)
// to both the standalone landing page (landing-page/preview) and the
// GitHub Pages site (docs/preview).
//
// Why: README (all 4 languages), landing-page/ and docs/ all reference
// preview SVGs via relative paths. This script keeps all copies in lockstep:
// edit assets/preview/*.svg only, then run `npm run sync:preview`.
//
// Usage: node scripts/sync-preview.mjs

import { cpSync, readdirSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = join(root, "assets", "preview");
const dstDirs = [
  join(root, "landing-page", "preview"),
  join(root, "docs", "preview"),
];

if (!existsSync(srcDir)) {
  console.error(`Source dir missing: ${srcDir}`);
  process.exit(1);
}
for (const d of dstDirs) mkdirSync(d, { recursive: true });

const files = readdirSync(srcDir).filter((f) => /\.svg$/i.test(f));
if (files.length === 0) {
  console.error("No SVG files found in assets/preview — nothing to sync.");
  process.exit(1);
}

const hash = (p) => createHash("sha256").update(readFileSync(p)).digest("hex").slice(0, 12);

let synced = 0;
for (const f of files) {
  const src = join(srcDir, f);
  const hSrc = hash(src);
  let allMatch = true;
  for (const dstDir of dstDirs) {
    const dst = join(dstDir, f);
    cpSync(src, dst, { force: true });
    if (hash(dst) !== hSrc) allMatch = false;
  }
  const ok = allMatch ? "OK " : "MISMATCH";
  if (allMatch) synced++;
  console.log(`${ok}  ${f}  ${hSrc}`);
}

console.log(`\nSynced ${synced}/${files.length} preview assets: assets/preview → landing-page/preview & docs/preview`);
if (synced !== files.length) process.exit(1);
