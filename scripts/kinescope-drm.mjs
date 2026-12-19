/*
 * Kinescope's DRM check → this site (README → «Туториалы» → «Kinescope», step DRM). Kinescope has no
 * screen for it, only its API, so this script does it once:
 *
 *   npm run kinescope:drm               — show what is set now
 *   npm run kinescope:drm -- --apply    — Kinescope asks <NEXT_PUBLIC_SITE_URL>/api/kinescope/drm before giving out a key
 *   npm run kinescope:drm -- --remove   — stop asking
 *
 * Reads .env.local (or the environment): KINESCOPE_API_TOKEN (Kinescope → Настройки → API-токены),
 * NEXT_PUBLIC_SITE_URL (the public https address), KINESCOPE_DRM_USER and KINESCOPE_DRM_PASSWORD
 * (the same ones the site has), KINESCOPE_PROJECT_ID (optional: only this project, otherwise the
 * whole workspace). Strict mode: the video plays only if the site said yes.
 */
import { existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const env = (name) => (process.env[name] ?? "").trim();
const token = env("KINESCOPE_API_TOKEN");
const project = env("KINESCOPE_PROJECT_ID");
const site = env("NEXT_PUBLIC_SITE_URL").replace(/\/$/, "");
const user = env("KINESCOPE_DRM_USER");
const password = env("KINESCOPE_DRM_PASSWORD");
const action = process.argv.includes("--apply") ? "apply" : process.argv.includes("--remove") ? "remove" : "show";

function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

if (!token) fail("KINESCOPE_API_TOKEN не задан: Kinescope → Настройки → API-токены, впиши его в .env.local");

const endpoint = `https://api.kinescope.io/v1/drm/auth${project ? `/${encodeURIComponent(project)}` : ""}`;
const scope = project ? `проект ${project}` : "всё рабочее пространство";

async function call(method, body) {
  const response = await fetch(endpoint, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await response.json().catch(() => null);
  return { status: response.status, json };
}

const show = (data) =>
  console.log(
    data
      ? `  адрес: ${data.url}\n  логин: ${data.username || "—"}\n  пароль: ${data.password ? "задан" : "—"}\n  строгий режим: ${data.strict ?? "?"}`
      : "  не настроено",
  );

if (action === "show") {
  const { status, json } = await call("GET");
  if (status === 404 || json?.error?.code === 400404) {
    console.log(`DRM-проверка (${scope}): не настроена`);
    process.exit(0);
  }
  if (status !== 200) fail(`Kinescope ответил ${status}: ${json?.error?.message ?? "без описания"}`);
  console.log(`DRM-проверка (${scope}):`);
  show(json?.data);
} else if (action === "apply") {
  if (!/^https:\/\//.test(site)) fail("NEXT_PUBLIC_SITE_URL должен быть публичным адресом на https: Kinescope не достучится до localhost");
  if (!user || password.length < 24) fail("Задай KINESCOPE_DRM_USER и KINESCOPE_DRM_PASSWORD (24+ символа) — те же, что на сайте");
  const { status, json } = await call("PUT", { url: `${site}/api/kinescope/drm`, username: user, password, strict: true });
  if (status !== 200) fail(`Kinescope ответил ${status}: ${json?.error?.message ?? "без описания"}`);
  console.log(`✓ DRM-проверка (${scope}) включена:`);
  show(json?.data);
} else {
  const { status, json } = await call("DELETE");
  if (status !== 200) fail(`Kinescope ответил ${status}: ${json?.error?.message ?? "без описания"}`);
  console.log(`✓ DRM-проверка (${scope}) отключена`);
}
