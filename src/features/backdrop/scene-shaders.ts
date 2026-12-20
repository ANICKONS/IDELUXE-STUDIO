/*
 * GLSL ES 3.00 (WebGL 2) of the space backdrop. One full-screen triangle, one draw per frame:
 * deep space, three layers of stars, the planet (an analytic sphere under an orthographic camera)
 * and its atmosphere. Colours are computed in linear light and written as sRGB once.
 *
 * The surface: one tileable height map (public/backdrop/rock-height.webp, 1024², from the IDX ORBIT
 * KIT) packed once on the GPU into RGBA8 — height, its slope along u and v, cavity (BAKE_FRAG) — with
 * mipmaps, so a lookup gives height and normal at once and far detail fades by itself. It is
 * mapped triplanar in the planet's own frame (no seams, no pinched poles) at three scales: macro
 * (big basins and highlands), mid (ridges, craters), micro (rough grain, faded with distance).
 * Material: dark basalt with lighter ash on the heights, GGX + Smith + Schlick, roughness 0.8–0.95,
 * no metal, no emission. Light comes from behind the planet: most of it stays in shadow, the relief
 * shows along the lit horizon, the glow is strongest in one small part of the limb, cold on one
 * flank and faintly warm on the other.
 */

export const QUAD_VERT = /* glsl */ `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

/** Slope encoding of the packed map: stored as 0.5 + slope × SLOPE_ENC (slope per texel). */
const SLOPE_ENC = "6.0";

/** Height (R8, with mipmaps) → height, slope u, slope v, cavity. */
export const BAKE_FRAG = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uHeight;
out vec4 outColor;
void main() {
  vec2 texel = 1.0 / vec2(textureSize(uHeight, 0));
  vec2 uv = gl_FragCoord.xy * texel;
  #define H(dx, dy) textureLod(uHeight, uv + texel * vec2(dx, dy), 0.0).r
  float tl = H(-1., 1.), t = H(0., 1.), tr = H(1., 1.);
  float l = H(-1., 0.), c = H(0., 0.), r = H(1., 0.);
  float bl = H(-1., -1.), b = H(0., -1.), br = H(1., -1.);
  // Sobel: smoother than a plain difference, per texel
  float gu = ((tr + 2.0 * r + br) - (tl + 2.0 * l + bl)) / 8.0;
  float gv = ((tl + 2.0 * t + tr) - (bl + 2.0 * b + br)) / 8.0;
  // Cavity: lower than the neighbourhood (craters, gullies) — the occlusion term
  float mean = 0.5 * textureLod(uHeight, uv, 3.0).r + 0.5 * textureLod(uHeight, uv, 5.0).r;
  outColor = vec4(c, 0.5 + gu * ${SLOPE_ENC}, 0.5 + gv * ${SLOPE_ENC}, clamp(0.5 + (c - mean) * 2.4, 0.0, 1.0));
}`;

/** The scene; `quality` 2 — three detail levels, height parallax, relief on the silhouette; 1 — two levels. */
export function sceneFrag(quality: 1 | 2): string {
  return /* glsl */ `#version 300 es
precision highp float;
precision highp int;
#define QUALITY ${quality}
out vec4 outColor;

uniform vec2 uSize;        // drawing buffer, px
uniform float uScale;      // buffer px per CSS px
uniform vec3 uDisc;        // planet centre (buffer px, origin top left) and radius (px)
uniform mat3 uBody;        // view → planet frame
uniform vec3 uViewB;       // towards the eye, planet frame
uniform vec3 uSunV;        // towards the light, view space
uniform vec3 uSunB;        // towards the light, planet frame
uniform vec4 uGrade;       // surface, atmosphere, rim, stars
uniform vec4 uDetail;      // relief, parallax, micro, nebula
uniform vec2 uWarm;        // warmth (−1 cold … 1 warm), warm flank (−1 / 1)
uniform vec4 uMask;        // content darkening: centre (viewport shares, y down), radii
uniform float uMaskStrength;
uniform vec2 uStarShift;   // the near stars' shift, viewport heights
uniform float uStarDensity;
uniform sampler2D uRock;

const float PI = 3.14159265;
const float TEX = 1024.0;
const float SLOPE = ${SLOPE_ENC};

// Palette, linear (the art reference in sRGB in the comments)
const vec3 SPACE = vec3(0.00125, 0.00138, 0.00215);   // #040508
const vec3 SHADOW = vec3(0.00243, 0.00273, 0.00402);  // #08090D
const vec3 COLD = vec3(0.423, 0.497, 0.651);          // #AEBBD3
const vec3 WARM = vec3(0.693, 0.462, 0.205);          // #D9B57D
const vec3 PEAK = vec3(0.913, 0.784, 0.617);          // #F5E5CE

// ── Hashing (integer, the same on every GPU) ──
uint pcg(uint v) {
  uint s = v * 747796405u + 2891336453u;
  uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
float hash(ivec2 c, uint seed) {
  return float(pcg(uint(c.x) * 1973u ^ pcg(uint(c.y) + seed * 9277u))) * (1.0 / 4294967295.0);
}

// ── Stars: one per lucky cell, a soft point of light, no twinkle ──
vec3 starLayer(vec2 s, float cells, float chance, float sizePx, float bright, uint seed) {
  vec2 g = s * cells;
  ivec2 id = ivec2(floor(g));
  if (hash(id, seed) > chance * uStarDensity) return vec3(0.0);
  vec2 at = vec2(hash(id, seed + 1u), hash(id, seed + 2u)) * 0.76 + 0.12;
  vec2 d = (fract(g) - at) / cells * uSize.y;
  float r2 = dot(d, d) / (sizePx * sizePx);
  float b = hash(id, seed + 3u);
  b = 0.16 + 0.84 * b * b * b;
  vec3 tint = mix(vec3(0.82, 0.88, 1.0), vec3(1.0, 0.9, 0.76), hash(id, seed + 4u));
  return tint * (bright * b * (exp(-r2) + 0.025 * exp(-r2 * 0.06)));
}

// ── Packed rock map, triplanar in the planet frame ──
// Returns height and the height's gradient in the planet frame (per unit of the radius); cavity out
vec4 rock(vec3 p, vec3 dx, vec3 dy, vec3 w, float scale, vec2 off, out float cavity) {
  vec3 q = p * scale, qx = dx * scale, qy = dy * scale;
  vec4 a = textureGrad(uRock, q.zy + off, qx.zy, qy.zy);
  vec4 b = textureGrad(uRock, q.xz + off.yx, qx.xz, qy.xz);
  vec4 c = textureGrad(uRock, q.xy - off, qx.xy, qy.xy);
  float k = TEX * scale / SLOPE;
  vec2 ga = (a.yz - 0.5) * k, gb = (b.yz - 0.5) * k, gc = (c.yz - 0.5) * k;
  vec3 g = w.x * vec3(0.0, ga.y, ga.x) + w.y * vec3(gb.x, 0.0, gb.y) + w.z * vec3(gc.x, gc.y, 0.0);
  cavity = a.w * w.x + b.w * w.y + c.w * w.z;
  return vec4(a.x * w.x + b.x * w.y + c.x * w.z, g);
}

// Decorrelating turns between the detail levels (no level lines up with another)
const mat3 TURN_MID = mat3(0.80, 0.36, -0.48, -0.20, 0.91, 0.36, 0.56, -0.20, 0.80);
const mat3 TURN_MICRO = mat3(0.48, -0.60, 0.64, 0.80, 0.60, 0.0, -0.38, 0.53, 0.76);

// GGX microfacet, Smith visibility, Schlick Fresnel (dielectric), Lambert diffuse
vec3 brdf(vec3 N, vec3 V, vec3 L, vec3 albedo, float rough) {
  vec3 H = normalize(V + L);
  float nl = max(dot(N, L), 0.0), nv = max(dot(N, V), 0.04);
  float nh = max(dot(N, H), 0.0), vh = max(dot(V, H), 0.0);
  float a = rough * rough, a2 = a * a;
  float den = nh * nh * (a2 - 1.0) + 1.0;
  float D = a2 / (PI * den * den);
  float vis = 0.5 / max(0.001, nl * sqrt(nv * nv * (1.0 - a2) + a2) + nv * sqrt(nl * nl * (1.0 - a2) + a2));
  float F = 0.04 + 0.96 * pow(1.0 - vh, 5.0);
  return ((1.0 - F) * albedo / PI + vec3(D * vis * F * 0.6)) * nl;
}

vec3 toSrgb(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(12.92 * c, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
}

void main() {
  vec2 frag = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  vec2 uv = frag / uSize;
  vec2 s = (frag - 0.5 * uSize) / uSize.y;
  vec2 xy = vec2(frag.x - uDisc.x, uDisc.y - frag.y) / uDisc.z;
  float rr = dot(xy, xy);
  float rl = sqrt(rr);

  // The sphere point under every pixel (clamped to the limb outside): its derivatives are taken
  // here, in uniform control flow, for the texture lookups inside the planet below
  vec3 n = vec3(xy / max(rl, 1.0), sqrt(max(0.0, 1.0 - rr)));
  vec3 nb = uBody * n;
  vec3 dnx = dFdx(nb), dny = dFdy(nb);

  vec2 sun2 = normalize(uSunV.xy + vec2(1e-5, 0.0));
  vec2 arc = xy / max(rl, 1e-5);
  float face = max(0.0, dot(arc, sun2));
  // A big disc shows only a short stretch of its limb: the light gathers tighter, so the brightest
  // part stays a small share of what is on screen
  float spread = clamp(uDisc.z / (0.55 * uSize.y), 1.0, 4.0);
  float focus = pow(face, 5.0 * spread);
  float hot = pow(face, 34.0 * spread);
  // −1 … 1 across the limb from one flank of the light to the other: cold silver on most of it,
  // a faint warmth on one flank, warm white where the light is
  float flank = (arc.x * sun2.y - arc.y * sun2.x) * uWarm.y;
  vec3 tint = mix(COLD, WARM, smoothstep(0.05, 0.85, flank * spread + uWarm.x * 0.45));
  tint = mix(tint, mix(COLD, PEAK, 0.55 + 0.25 * uWarm.x), hot);
  // The light on the rock: silver, coloured a little by the limb it comes through
  vec3 sunCol = mix(mix(COLD, PEAK, 0.4), tint, 0.35);

  float edge = (rl - 1.0) * uDisc.z; // px from the limb, + outside

#if QUALITY == 2
  // Mountains on the horizon: the silhouette follows the relief right at the limb
  if (abs(edge) < 14.0 * uScale) {
    vec3 lb = uBody * vec3(arc, 0.0);
    vec3 lw = pow(abs(lb), vec3(4.0));
    lw /= lw.x + lw.y + lw.z;
    float lod = log2(max(1.0, TEX * 2.6 / uDisc.z));
    vec3 q = TURN_MID * lb * 2.6;
    float hl = textureLod(uRock, q.zy + vec2(0.31, 0.17), lod).r * lw.x + textureLod(uRock, q.xz + vec2(0.17, 0.31), lod).r * lw.y + textureLod(uRock, q.xy - vec2(0.31, 0.17), lod).r * lw.z;
    edge += (hl - 0.42) * 0.004 * uDetail.x * uDisc.z;
  }
#endif

  float H = uSize.y;
  float edgeH = edge / H;
  vec3 col = SPACE;

  // Deep space: faint cold and warm clouds, far below everything else
  // (a few broad waves, not a texture: a tiny mip magnified this much shows its texel grid)
  if (uDetail.w > 0.001) {
    vec2 q = s + uStarShift * 0.1;
    float c1 = sin(q.x * 2.3 + 1.1) * sin(q.y * 2.9 + 0.4) + 0.5 * sin(q.x * 4.1 - q.y * 3.3 + 2.0);
    float c2 = sin(q.x * 1.7 - 2.2) * sin(q.y * 3.4 - 1.3) + 0.5 * sin(q.x * 3.6 + q.y * 2.6 + 0.7);
    col += (COLD * smoothstep(0.2, 1.2, c1) * 0.0018 + WARM * smoothstep(0.4, 1.3, c2) * 0.0011) * uDetail.w;
  }

  // Stars: far (most, faint), middle, near (rare accents); each layer shifts by its depth
  if (edge > -1.0 && uGrade.w > 0.001) {
    float px = uScale;
    vec3 st = starLayer(s + uStarShift * 0.15, 62.0, 0.085, 0.55 * px, 0.32, 11u)
            + starLayer(s + uStarShift * 0.45, 26.0, 0.075, 0.8 * px, 0.85, 23u)
            + starLayer(s + uStarShift, 11.0, 0.08, 1.1 * px, 1.9, 37u);
    // Hidden by the planet's glow near the limb
    st *= smoothstep(0.0, 0.02, edgeH);
    col += st * uGrade.w * 0.12;
  }

  // ── The planet ──
  if (edge < 1.5 * uScale) {
    vec3 w = pow(abs(nb), vec3(4.0));
    w /= w.x + w.y + w.z;
    float cavM, cavm, cavu = 0.5;
    vec4 M = rock(nb, dnx, dny, w, 0.72, vec2(0.11, 0.53), cavM);
    vec3 pm = TURN_MID * nb;
    vec4 m = rock(pm, TURN_MID * dnx, TURN_MID * dny, w, 2.6, vec2(0.31, 0.17), cavm);
    vec3 G = M.yzw * 0.03 + m.yzw * 0.014;
    float hgt = M.x * 0.45 + m.x * 0.55;
#if QUALITY == 2
    // Height parallax: one offset of the lookup along the view, held back near the silhouette
    vec3 tv = uViewB - nb * dot(uViewB, nb);
    float par = (m.x - 0.45) * 0.006 * uDetail.y / (0.3 + n.z) * smoothstep(0.04, 0.3, n.z);
    vec3 nb2 = normalize(nb + tv * par);
    vec3 pm2 = TURN_MID * nb2;
    m = rock(pm2, TURN_MID * dnx, TURN_MID * dny, w, 2.6, vec2(0.31, 0.17), cavm);
    // Fine grain, faded once a texel gets smaller than a pixel (no shimmer)
    vec3 pu = TURN_MICRO * nb2;
    float foot = length(TURN_MICRO * dnx) * 9.0 * TEX;
    float fine = (1.0 - smoothstep(0.6, 2.2, foot)) * uDetail.z;
    vec4 u = rock(pu, TURN_MICRO * dnx, TURN_MICRO * dny, w, 9.0, vec2(0.73, 0.41), cavu);
    G = M.yzw * 0.03 + m.yzw * 0.014 + u.yzw * 0.0032 * fine;
    hgt = M.x * 0.4 + m.x * 0.5 + u.x * 0.1;
    cavu = mix(0.5, cavu, fine);
#endif
    vec3 N = normalize(nb - uDetail.x * (G - nb * dot(G, nb)));

    float high = smoothstep(0.34, 0.7, hgt);
    vec3 albedo = mix(vec3(0.045, 0.047, 0.054), vec3(0.17, 0.165, 0.158), high);
    albedo *= mix(0.72, 1.12, smoothstep(0.36, 0.66, M.x));
    float ao = clamp(0.35 + 0.65 * (cavM * 0.3 + cavm * 0.5 + cavu * 0.2) * 1.25, 0.25, 1.0) * (0.55 + 0.45 * high);
    float rough = mix(0.95, 0.8, high);

    vec3 L = uSunB, V = uViewB;
    // Soft terminator: light fades out over a band past the geometric boundary, and the relief
    // there catches it at a grazing angle
    float geo = dot(nb, L);
    float lit = smoothstep(-0.08, 0.1, geo);
    // Atmosphere on the light's way: most of the light reaches the rim, less towards the middle
    float reach = exp(-3.4 * n.z) * (0.08 + 0.92 * focus);
    vec3 direct = brdf(N, V, L, albedo, rough) * lit * reach * 7.5;
    // Faint light reflected back from space and the haze: the dark side keeps a trace of relief
    float fill = 0.0012 + 0.035 * reach;
    vec3 ground = SHADOW * (0.5 + 0.5 * ao) + uGrade.x * ao * (direct * sunCol + albedo * fill * mix(COLD, WARM, 0.25));
    // Thin haze over the ground near the limb, on the lit side
    ground += tint * uGrade.y * (0.016 * exp(-n.z * 16.0) + 0.004 * exp(-n.z * 4.5)) * (0.06 + 0.94 * focus);
    float cover = 1.0 - smoothstep(-0.75 * uScale, 0.75 * uScale, edge);
    col = mix(col, ground, cover);
  }

  // ── Atmosphere: a thin line on the limb and a soft glow, strongest in one place ──
  if (edgeH < 0.2) {
    float outD = max(0.0, edgeH), inD = max(0.0, -edgeH);
    float halo = 0.02 * exp(-outD * 32.0 - inD * 240.0) + 0.09 * exp(-outD * 150.0 - inD * 430.0);
    float line = exp(-abs(edge) / (0.9 * uScale));
    float glow = uGrade.y * (0.02 + 0.24 * focus + 0.74 * hot);
    float rim = uGrade.z * (0.015 + 0.3 * focus + 0.68 * hot);
    col += tint * (glow * halo + rim * line * 0.8);
  }

  // ── Calm where the content is, a soft vignette at the corners ──
  float e = length((uv - uMask.xy) / uMask.zw);
  col *= 1.0 - uMaskStrength * (1.0 - smoothstep(0.25, 1.05, e));
  float vig = smoothstep(0.55, 1.25, length((uv - 0.5) * vec2(1.1, 1.0)) * 1.3);
  col *= 1.0 - 0.32 * vig;

  // Soft shoulder for the brightest rim, then sRGB with a half-step dither against banding
  col = col * (1.0 + col / 4.0) / (1.0 + col);
  vec3 c = toSrgb(col);
  float dither = hash(ivec2(gl_FragCoord.xy), 101u) + hash(ivec2(gl_FragCoord.xy), 211u) - 1.0;
  outColor = vec4(c + dither / 255.0, 1.0);
}`;
}
