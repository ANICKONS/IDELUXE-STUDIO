// Renders the space backdrop's static frames (public/backdrop/still-*.webp): shown until the live
// WebGL scene's first frame, and for good without WebGL 2 (src/features/backdrop/space-scene.tsx).
// They come from the scene itself: the dev server (npm run dev) draws any preset with ?scene=<name>.
//   npm install --prefix tools/decor-render
//   npm run dev                                   — in another terminal
//   npm run stills --prefix tools/decor-render    — SITE=http://localhost:3000 by default
// Bump STILLS_VERSION in src/features/backdrop/scene-config.ts afterwards (browsers cache /backdrop).
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const sharp = createRequire(resolve(root, "package.json"))("sharp");
const outDir = resolve(root, "public/backdrop");
const site = process.env.SITE ?? "http://localhost:3000";
/** The frames (space-scene.tsx → STILL_OF maps every preset to one of them). */
const STILLS = ["hero", "showcase", "base", "faq", "pricing"];

const browser = await chromium.launch({
  ...(process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : { channel: "msedge" }),
  headless: true,
  args: ["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => console.error("[page]", e.message));
  await mkdir(outDir, { recursive: true });
  for (const name of STILLS) {
    await page.goto(`${site}/legal/privacy?scene=${name}`, { waitUntil: "networkidle" });
    await page.waitForFunction(() => !document.documentElement.hasAttribute("data-boot") && (window.__idxScene?.frames ?? 0) > 0, null, { timeout: 30000 });
    // Only the backdrop: everything else invisible (the canvas keeps its last frame)
    await page.addStyleTag({ content: "body > :not(:has(> canvas)) { display: none !important }" });
    await page.waitForTimeout(600);
    const png = await page.screenshot({ type: "png" });
    const file = resolve(outDir, `still-${name}.webp`);
    // High quality: at lower settings the near-black gradients break into visible blocks
    const info = await sharp(png).webp({ quality: 95, smartSubsample: true, effort: 6 }).toFile(file);
    console.log(`still-${name}.webp  ${Math.round(info.size / 1024)} KB`);
  }
} finally {
  await browser.close();
}
