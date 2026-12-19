import { NextResponse, type NextRequest } from "next/server";
import { findTutorialByVideo } from "@/features/learn/catalog.server";
import { canWatchTutorial } from "@/lib/access-rules";
import { findAccess } from "@/lib/server/access";
import { isKinescopeRequest, isUuid, verifyPlaybackToken } from "@/lib/server/kinescope";
import { readJsonBody } from "@/lib/server/request";

const MAX_BODY_BYTES = 4096;
const headers = { "Cache-Control": "no-store" };

/**
 * Always exactly 403: in Kinescope's non-strict mode any other code (401, 404, 5xx) lets the video
 * play. The reason goes to the server log only (no tokens, no IPs), to find out why a lesson won't play.
 */
function deny(reason: string, video?: string) {
  console.warn(`[kinescope/drm] 403 ${reason}${video ? ` ${video}` : ""}`);
  return new NextResponse(null, { status: 403, headers });
}

/**
 * Kinescope asks before giving out a DRM key (README → «Туториалы» → «Kinescope», step DRM):
 * POST { id, type, token, ip, user_agent }, signed in with Basic (KINESCOPE_DRM_USER / _PASSWORD).
 * `token` is the one the lesson page passed to the player (lib/server/kinescope.ts → playbackToken):
 * the video is let through (200) only if the token is genuine and unexpired, was given for this very
 * video, the account still exists and the lesson is open to it right now (an ended subscription
 * stops it at once). Anything else — 403. Without the DRM login and password set it's always 403.
 */
export async function POST(request: NextRequest) {
  if (!isKinescopeRequest(request)) return deny("auth");

  const read = await readJsonBody(request, MAX_BODY_BYTES);
  if (!read.ok || !read.value || typeof read.value !== "object") return deny("body");
  const { id, type, token } = read.value as Record<string, unknown>;
  if (typeof id !== "string" || !isUuid(id)) return deny("id");
  const video = id.toLowerCase();
  if (type !== "vod") return deny("type", video);
  if (typeof token !== "string" || !token) return deny("no-token", video);

  const claims = verifyPlaybackToken(token);
  if (!claims) return deny("token", video);
  if (claims.video !== video) return deny("other-video", video);

  const lesson = findTutorialByVideo(video);
  if (!lesson) return deny("unknown-video", video);
  const access = findAccess(claims.user);
  if (!access) return deny("no-account", video);
  if (!canWatchTutorial(access, lesson)) return deny("plan", video);
  // A draft plays only for admins (its page is a 404 for everyone else)
  if (lesson.draft && !access.admin) return deny("draft", video);

  return new NextResponse(null, { status: 200, headers });
}
