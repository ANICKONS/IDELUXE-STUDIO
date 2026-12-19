import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/config/env.server";

/*
 * Kinescope, the lessons' video hosting (README → «Туториалы» → «Kinescope»):
 *  - video ids: a lesson names its video by a link or id, the site needs both forms of it;
 *  - playback tokens: signed per account and video, passed to the player; with DRM on, Kinescope
 *    hands the token to /api/kinescope/drm before giving out the key, and the site checks it there;
 *  - that endpoint's own sign-in (Basic, KINESCOPE_DRM_USER / KINESCOPE_DRM_PASSWORD).
 */

/* ───────────────────────── Video ids ───────────────────────── */

/**
 * A Kinescope video. `embed` — the short id of its links (kinescope.io/embed/<embed>), `uuid` — the
 * same id as its API and DRM checks send it. The short id is the UUID's 16 bytes in base58 (Flickr
 * alphabet), so either one gives the other without asking Kinescope.
 */
export type KinescopeId = { embed: string; uuid: string };

const BASE58 = "123456789abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SHORT_RE = /^[1-9a-km-zA-HJ-NP-Z]{20,22}$/;
const MAX = (1n << 128n) - 1n;

function shortToUuid(short: string): string | null {
  let n = 0n;
  for (const c of short) n = n * 58n + BigInt(BASE58.indexOf(c));
  if (n > MAX) return null;
  const h = n.toString(16).padStart(32, "0");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function uuidToShort(uuid: string): string {
  let n = BigInt(`0x${uuid.replace(/-/g, "")}`);
  let out = "";
  while (n > 0n) {
    out = BASE58[Number(n % 58n)] + out;
    n /= 58n;
  }
  return out.padStart(22, BASE58[0]);
}

/**
 * Reads what was pasted into content/tutorials.ts: a link (https://kinescope.io/<id>,
 * …/embed/<id>, with or without a query), the short id or the UUID. null — not a Kinescope video.
 */
export function parseKinescopeId(input: string): KinescopeId | null {
  let id = input.trim();
  if (/^https?:\/\//i.test(id)) {
    try {
      const url = new URL(id);
      if (!/(^|\.)kinescope\.io$/i.test(url.hostname)) return null;
      id = url.pathname.split("/").filter(Boolean).pop() ?? "";
    } catch {
      return null;
    }
  }
  if (UUID_RE.test(id)) {
    const uuid = id.toLowerCase();
    return { uuid, embed: uuidToShort(uuid) };
  }
  if (SHORT_RE.test(id)) {
    const uuid = shortToUuid(id);
    return uuid ? { uuid, embed: id } : null;
  }
  return null;
}

export const kinescopeEmbedUrl = (id: KinescopeId) => `https://kinescope.io/embed/${id.embed}`;

/* ───────────────────────── Playback tokens ───────────────────────── */

/** How long a token is good for: a lesson page left open asks for a key again on a reload anyway. */
const TOKEN_TTL_S = 6 * 3600;

/**
 * The tokens' key, derived from BETTER_AUTH_SECRET (one secret less to keep). In development
 * without it a fixed key; in production without it there are no valid tokens at all.
 */
function tokenKey(): Buffer | null {
  const secret = serverEnv.authSecret || (process.env.NODE_ENV === "production" ? "" : "dev-only:ideluxe");
  return secret ? createHmac("sha256", secret).update("idx:kinescope-playback:v1").digest() : null;
}

const b64url = (b: Buffer | string) => Buffer.from(b).toString("base64url");
const sign = (key: Buffer, payload: string) => createHmac("sha256", key).update(payload).digest();

/** A token for this account to play this video: `<payload>.<signature>`, base64url. "" without a key. */
export function playbackToken(userId: string, video: KinescopeId, now = Date.now()): string {
  const key = tokenKey();
  if (!key) return "";
  const payload = b64url(JSON.stringify({ u: userId, v: video.uuid, e: Math.floor(now / 1000) + TOKEN_TTL_S }));
  return `${payload}.${b64url(sign(key, payload))}`;
}

/** The account and the video a valid, unexpired token was given for, or null. */
export function verifyPlaybackToken(token: string, now = Date.now()): { user: string; video: string } | null {
  const key = tokenKey();
  if (!key || token.length > 1024) return null;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) return null;
  const expected = sign(key, payload);
  const given = Buffer.from(signature, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { u?: unknown; v?: unknown; e?: unknown };
    if (typeof claims.u !== "string" || typeof claims.v !== "string" || typeof claims.e !== "number") return null;
    if (claims.e * 1000 <= now) return null;
    return { user: claims.u, video: claims.v };
  } catch {
    return null;
  }
}

/* ───────────────────────── Kinescope → /api/kinescope/drm ───────────────────────── */

/** The DRM check is on: a login and a password of 24+ characters are set. */
function kinescopeDrmEnabled(): boolean {
  return serverEnv.kinescopeDrmUser.length > 0 && serverEnv.kinescopeDrmPassword.length >= 24;
}

/** The request carries Kinescope's sign-in (`Authorization: Basic`), compared in constant time. */
export function isKinescopeRequest(request: Request): boolean {
  if (!kinescopeDrmEnabled()) return false;
  const header = request.headers.get("authorization") ?? "";
  const given = header.startsWith("Basic ") ? Buffer.from(header.slice(6), "base64").toString("utf8") : "";
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return given.length > 0 && timingSafeEqual(digest(given), digest(`${serverEnv.kinescopeDrmUser}:${serverEnv.kinescopeDrmPassword}`));
}

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

/* ───────────────────────── Kinescope API: a video's details ───────────────────────── */

/** The lesson editor can read videos from Kinescope (KINESCOPE_API_TOKEN is set). */
export const kinescopeApiEnabled = () => serverEnv.kinescopeApiToken.length > 0;

export type VideoInfo = {
  title: string;
  /** Seconds, rounded. */
  duration: number;
  /** The video's active poster (Kinescope's CDN, mid size), if it has one. */
  poster: string | null;
  /** Still processing: the length may be 0 and the poster missing for now. */
  processing: boolean;
};

export type VideoInfoResult = { ok: true; video: VideoInfo } | { ok: false; reason: "no-token" | "not-found" | "denied" | "failed" };

/** Only Kinescope's own CDN goes into a lesson as its poster. */
const posterUrl = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && /(^|\.)kinescopecdn\.net$/i.test(url.hostname) ? url.href : null;
  } catch {
    return null;
  }
};

/** GET /v1/videos/:id (docs.kinescope.com → API → Video): the title, length and poster of a video. */
export async function fetchVideoInfo(id: KinescopeId): Promise<VideoInfoResult> {
  if (!kinescopeApiEnabled()) return { ok: false, reason: "no-token" };
  try {
    const response = await fetch(`https://api.kinescope.io/v1/videos/${id.uuid}`, {
      headers: { Authorization: `Bearer ${serverEnv.kinescopeApiToken}`, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 404) return { ok: false, reason: "not-found" };
    if (response.status === 401 || response.status === 403) return { ok: false, reason: "denied" };
    if (!response.ok) {
      console.error(`[kinescope] GET video ${id.uuid}: HTTP ${response.status}`);
      return { ok: false, reason: "failed" };
    }
    const body = (await response.json()) as { data?: { title?: unknown; duration?: unknown; status?: unknown; poster?: { md?: unknown; original?: unknown } | null } };
    const data = body.data ?? {};
    const duration = typeof data.duration === "number" && Number.isFinite(data.duration) ? Math.round(data.duration) : 0;
    return {
      ok: true,
      video: {
        title: typeof data.title === "string" ? data.title.trim() : "",
        duration,
        poster: posterUrl(data.poster?.md) ?? posterUrl(data.poster?.original),
        processing: data.status !== "done",
      },
    };
  } catch (error) {
    console.error(`[kinescope] GET video ${id.uuid}:`, error instanceof Error ? error.message : error);
    return { ok: false, reason: "failed" };
  }
}
