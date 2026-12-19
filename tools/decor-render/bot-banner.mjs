// The picture on top of the Telegram bot's menu (lib/server/bot.ts): public/bot/banner.jpg,
// 1280×640, the IDX mark (src/app/icon.svg) over the site's dark with a warm glow and the planet's
// rim. Fonts from Google Fonts (the site's Unbounded and Manrope), so it needs the internet.
// Run after changing the mark: npm run bot-banner --prefix tools/decor-render
import { mkdir, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const out = resolve(root, "public/bot/banner.jpg");
// The letters only: the favicon's tile goes, the mark's own group stays
const svg = (await readFile(resolve(root, "src/app/icon.svg"), "utf8"))
  .replace(/<!--[\s\S]*?-->/g, "")
  .replace(/<rect data-tile[^>]*\/>\s*/g, "")
  .replace(/width="32" height="32" viewBox="0 0 32 32"/, 'width="330" height="149" viewBox="2.5 9.898 27 12.204"');

const html = `<!doctype html>
<html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Unbounded:wght@600&family=Manrope:wght@500;600&display=block">
<style>
  * { margin: 0; box-sizing: border-box; }
  body { width: 1280px; height: 640px; overflow: hidden; background: #060709; }
  .stage { position: relative; width: 1280px; height: 640px; overflow: hidden;
    background:
      radial-gradient(42% 52% at 50% 40%, rgb(214 181 131 / 0.20), transparent 70%),
      radial-gradient(90% 60% at 50% -10%, rgb(168 192 222 / 0.10), transparent 65%),
      #060709; }
  /* Stars: a few soft points */
  .stars { position: absolute; inset: 0; background-image:
      radial-gradient(1.2px 1.2px at 12% 22%, #fff9 50%, transparent 51%),
      radial-gradient(1px 1px at 23% 64%, #fff7 50%, transparent 51%),
      radial-gradient(1.4px 1.4px at 34% 14%, #fffa 50%, transparent 51%),
      radial-gradient(1px 1px at 71% 18%, #fff8 50%, transparent 51%),
      radial-gradient(1.3px 1.3px at 82% 42%, #fff9 50%, transparent 51%),
      radial-gradient(1px 1px at 91% 12%, #fff6 50%, transparent 51%),
      radial-gradient(1px 1px at 6% 48%, #fff6 50%, transparent 51%),
      radial-gradient(1.2px 1.2px at 63% 8%, #fff7 50%, transparent 51%),
      radial-gradient(1px 1px at 46% 30%, #fff5 50%, transparent 51%); }
  /* The planet's lit rim along the bottom, like the site's backdrop */
  .planet { position: absolute; left: 50%; top: 498px; width: 2300px; height: 2300px; margin-left: -1150px; border-radius: 50%;
    background: radial-gradient(closest-side, #050608 97%, transparent 100%);
    box-shadow: 0 -2px 0 0 rgb(237 220 189 / 0.55), 0 -18px 60px -6px rgb(214 181 131 / 0.45), 0 -60px 160px -20px rgb(168 192 222 / 0.18); }
  .content { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; padding-bottom: 70px; }
  .mark { filter: drop-shadow(0 18px 40px rgb(214 181 131 / 0.35)); }
  .word { margin-top: 38px; padding-left: 0.42em; font: 600 30px/1 Unbounded, sans-serif; letter-spacing: 0.42em; color: #f3f0ea; }
  .line { margin-top: 22px; font: 500 22px/1 Manrope, sans-serif; letter-spacing: 0.02em; color: #a8a49c; }
  .line b { color: #eddcbd; font-weight: 600; }
  .dot { display: inline-block; width: 6px; height: 6px; margin: 0 16px 4px; border-radius: 1.5px; background: #d6b583; transform: rotate(45deg); box-shadow: 0 0 8px 1px rgb(214 181 131 / 0.55); }
</style></head>
<body><div class="stage"><div class="stars"></div><div class="planet"></div>
  <div class="content">
    <div class="mark">${svg}</div>
    <div class="word">IDELUXE</div>
    <div class="line">Туториалы<span class="dot"></span>Ресурсы<span class="dot"></span><b>IDX PACK</b><span class="dot"></span>ИИ-ассистент</div>
  </div>
</div></body></html>`;

const browser = await chromium.launch({
  ...(process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : { channel: "msedge" }),
  headless: true,
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 640 } });
  await page.setContent(html, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await mkdir(dirname(out), { recursive: true });
  await page.screenshot({ path: out, type: "jpeg", quality: 90 });
  console.log(`public/bot/banner.jpg 1280×640`);
} finally {
  await browser.close();
}
