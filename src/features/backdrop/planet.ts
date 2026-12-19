import { PLANET_FRAG, QUAD_VERT, SURFACE_FRAG } from "@/features/backdrop/planet-shaders";
import { canvasScale, initQuality, QUALITY, readQuality, rendererOf } from "@/lib/quality";

/*
 * A huge planet in the backdrop, lit from behind (rim light, sunrise glow); its night side is
 * speckled with city lights. Where it sits on screen and from which side we see it is decided by
 * the camera (camera.ts). Rendered with WebGL 1: the surface map is baked once (a few strips per
 * frame, so the load doesn't stutter), then every frame is just two texture lookups per pixel.
 * Without WebGL the sky canvas draws a flat silhouette instead (drawPlanetFallback).
 */

/** How far the atmosphere reaches beyond the limb, CSS px: rows further away are not drawn. */
const GLOW_PAD = 240;
/** Spin axis tilted away from the viewer (the pole hides behind the limb) and leaning sideways. */
const TILT = 0.45;
const ROLL = -0.18;
/** Direction to the sun in world space: above the planet and behind it, as seen on the landing. */
const SUN = normalize([0.2, 0.4, -0.9]);
/** Surface map strips baked per frame. */
const STRIP = 128;

export type PlanetView = {
  /** Disc centre and radius, viewport CSS px. */
  x: number;
  y: number;
  r: number;
  /** Rotation of the surface, rad. */
  spin: number;
  /** Rotation of the cloud layer, rad. */
  clouds: number;
  /** Camera orbit around the planet, rad (camera.ts → Pose). */
  yaw: number;
  pitch: number;
};

export type Planet = {
  resize(width: number, height: number): void;
  /**
   * Draws a frame; false while the surface map is still baking.
   * `finish`: bake the whole map now (single static frame, e.g. with reduced motion).
   */
  draw(view: PlanetView, finish?: boolean): boolean;
  dispose(): void;
};

type Vec3 = [number, number, number];
type Mat3 = number[]; // row-major

function normalize(v: Vec3): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
}

function mul(a: Mat3, b: Mat3): Mat3 {
  const out: Mat3 = [];
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) out.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]);
  return out;
}

const transpose = (m: Mat3): Mat3 => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
const apply = (m: Mat3, v: Vec3): Vec3 => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
  m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
];

const rotX = (t: number): Mat3 => [1, 0, 0, 0, Math.cos(t), -Math.sin(t), 0, Math.sin(t), Math.cos(t)];
const rotY = (t: number): Mat3 => [Math.cos(t), 0, Math.sin(t), 0, 1, 0, -Math.sin(t), 0, Math.cos(t)];
const rotZ = (t: number): Mat3 => [Math.cos(t), -Math.sin(t), 0, Math.sin(t), Math.cos(t), 0, 0, 0, 1];

/** World → tilted planet frame: undo the roll and the tilt. */
const AXIS = mul(rotX(TILT), rotZ(-ROLL));
/** View → world: the camera orbit. */
const orbit = (yaw: number, pitch: number) => mul(rotY(yaw), rotX(pitch));
/** GLSL wants column-major. */
const columnMajor = (m: Mat3) => new Float32Array(transpose(m));

/*
 * Shader compilation. The surface shader (lots of noise) takes the GPU seconds to compile on
 * Windows (ANGLE → Direct3D): asking for the link status right away froze the page's main thread
 * for that long — the preloader stood still and the site opened ~5 s late. With
 * KHR_parallel_shader_compile the programs compile in the background and the frames poll
 * COMPLETION_STATUS_KHR; the planet simply fades in once it's ready. Without the extension the
 * status is read at once (the old, blocking way).
 */
type Parallel = { COMPLETION_STATUS_KHR: number } | null;

function program(gl: WebGLRenderingContext, fragment: string) {
  const p = gl.createProgram();
  if (!p) throw new Error("planet: createProgram failed");
  const shader = (type: number, src: string) => {
    const sh = gl.createShader(type);
    if (!sh) throw new Error("planet: createShader failed");
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    gl.attachShader(p, sh);
    return sh;
  };
  const vs = shader(gl.VERTEX_SHADER, QUAD_VERT);
  const fs = shader(gl.FRAGMENT_SHADER, fragment);
  gl.bindAttribLocation(p, 0, "aPos");
  gl.linkProgram(p);
  // Flagged for deletion, freed with the program
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return p;
}

/** True once the program has linked (throws if it failed); false while it's still compiling. */
function linked(gl: WebGLRenderingContext, p: WebGLProgram, parallel: Parallel): boolean {
  if (parallel && !gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR)) return false;
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`planet: ${gl.getProgramInfoLog(p)}`);
  return true;
}

type Resources = {
  buffer: WebGLBuffer | null;
  draw: WebGLProgram;
  bake: WebGLProgram | null;
  fbo: WebGLFramebuffer | null;
  map: WebGLTexture;
  size: [number, number];
  baked: number;
  /** Both programs have linked and the uniforms are looked up. */
  ready: boolean;
  parallel: Parallel;
  u: Record<string, WebGLUniformLocation | null>;
};

/**
 * Once both programs have linked: the uniforms (looking them up earlier would wait for the compile).
 * `wait`: a single still frame (reduced motion, paused) that has to show the planet — wait for it.
 */
function whenLinked(gl: WebGLRenderingContext, res: Resources, wait: boolean): boolean {
  if (res.ready) return true;
  const parallel = wait ? null : res.parallel;
  if (!linked(gl, res.draw, parallel) || (res.bake && !linked(gl, res.bake, parallel))) return false;
  for (const name of ["uMap", "uTexel", "uCanvas", "uScale", "uPlanet", "uGround", "uSky", "uSun", "uSnow"]) res.u[name] = gl.getUniformLocation(res.draw, name);
  if (res.bake) res.u.uSize = gl.getUniformLocation(res.bake, "uSize");
  res.ready = true;
  return true;
}

function setup(gl: WebGLRenderingContext, small: boolean, mapCap: number): Resources {
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  // Power-of-two map, so it can wrap around the planet (REPEAT) in WebGL 1. Wide screens get 4K:
  // the landing planet is ~7000 CSS px around, a 2K map made its coastlines and clouds soft
  // (32 MB of GPU memory, baked once over ~30 frames). The render level caps it (lib/quality.ts)
  const maxSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
  const tw = Math.min(mapCap, small || maxSize < 2048 ? 1024 : window.innerWidth >= 1200 && maxSize >= 4096 ? 4096 : 2048);
  const size: [number, number] = [tw, tw / 2];
  const map = gl.createTexture();
  if (!map) throw new Error("planet: createTexture failed");
  gl.bindTexture(gl.TEXTURE_2D, map);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size[0], size[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, map, 0);
  const complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (!complete) throw new Error("planet: framebuffer incomplete");

  const parallel = gl.getExtension("KHR_parallel_shader_compile") as Parallel;
  const draw = program(gl, PLANET_FRAG);
  const bake = program(gl, SURFACE_FRAG);

  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);
  gl.clearColor(0, 0, 0, 0);
  return { buffer, draw, bake, fbo, map, size, baked: 0, ready: false, parallel, u: {} };
}

function release(gl: WebGLRenderingContext, res: Resources) {
  gl.deleteBuffer(res.buffer);
  gl.deleteProgram(res.draw);
  gl.deleteTexture(res.map);
  if (res.bake) gl.deleteProgram(res.bake);
  if (res.fbo) gl.deleteFramebuffer(res.fbo);
}

/** Bakes the next strip(s) of the surface map; true once the map is complete. */
function bakeStrips(gl: WebGLRenderingContext, res: Resources, all: boolean) {
  if (!res.bake || !res.fbo) return true;
  const [tw, th] = res.size;
  // Same pixel count per frame whatever the map size (STRIP rows of a 2K map)
  const strip = Math.max(16, Math.round((STRIP * 2048) / tw));
  const rows = all ? th - res.baked : Math.min(strip, th - res.baked);
  gl.bindFramebuffer(gl.FRAMEBUFFER, res.fbo);
  gl.viewport(0, 0, tw, th);
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(0, res.baked, tw, rows);
  gl.useProgram(res.bake);
  gl.uniform2f(res.u.uSize, tw, th);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.disable(gl.SCISSOR_TEST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  res.baked += rows;
  if (res.baked < th) return false;
  gl.deleteFramebuffer(res.fbo);
  gl.deleteProgram(res.bake);
  res.fbo = null;
  res.bake = null;
  return true;
}

export type PlanetLook = {
  /** 0–1: winter snow over the land of the higher latitudes and on the mountains (seasonal). */
  snow?: number;
};

export function createPlanet(canvas: HTMLCanvasElement, { snow = 0 }: PlanetLook = {}): Planet | null {
  const gl = canvas.getContext("webgl", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
  });
  if (!gl) return null;
  // The device's render level starts from its GPU (lib/quality.ts); it also caps the map's size
  initQuality(rendererOf(gl));

  let res: Resources | null;
  try {
    res = setup(gl, window.innerWidth < 768, QUALITY[readQuality()].map);
  } catch {
    return null;
  }

  let w = 0;
  let h = 0;
  let scale = 1;
  /** The canvas is already empty: nothing to clear while the planet stays off screen. */
  let blank = false;

  const onLost = (e: Event) => {
    e.preventDefault();
    res = null;
  };
  const onRestored = () => {
    try {
      res = setup(gl, w < 768, QUALITY[readQuality()].map);
      blank = false;
    } catch {
      res = null;
    }
  };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);

  return {
    // The canvas covers the whole screen (the camera can put the planet anywhere); each frame
    // only renders the rows the planet and its glow actually cover. Its resolution follows the
    // render level (lib/quality.ts → canvasScale): the backdrop calls this again when it changes.
    resize(width, height) {
      w = width;
      h = height;
      scale = canvasScale(w, h);
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      blank = false;
    },

    draw(view, finish = false) {
      if (!res || gl.isContextLost()) return false;
      // Still compiling (in the background): nothing to draw yet, the canvas stays transparent
      try {
        if (!whenLinked(gl, res, finish)) return false;
      } catch {
        release(gl, res);
        res = null;
        return false;
      }
      if (!bakeStrips(gl, res, finish)) return false;

      const top = Math.max(0, view.y - view.r - GLOW_PAD);
      const bottom = Math.min(h, view.y + view.r + GLOW_PAD);
      const visible = bottom > top && view.x + view.r + GLOW_PAD > 0 && view.x - view.r - GLOW_PAD < w;
      gl.viewport(0, 0, canvas.width, canvas.height);
      if (!visible) {
        // Off screen (the login shot): clear once, then the canvas just keeps showing nothing
        if (!blank) gl.clear(gl.COLOR_BUFFER_BIT);
        blank = true;
        return true;
      }
      blank = false;
      gl.clear(gl.COLOR_BUFFER_BIT);

      // Device rows, counted from the bottom in GL
      const y0 = Math.max(0, Math.floor((h - bottom) * scale));
      const y1 = Math.min(canvas.height, Math.ceil((h - top) * scale));
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, y0, canvas.width, y1 - y0);

      const cam = orbit(view.yaw, view.pitch);
      const sun = apply(transpose(cam), SUN);
      const { u } = res;
      gl.useProgram(res.draw);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, res.map);
      gl.uniform1i(u.uMap, 0);
      gl.uniform2f(u.uTexel, 1 / res.size[0], 1 / res.size[1]);
      gl.uniform2f(u.uCanvas, canvas.width, canvas.height);
      gl.uniform1f(u.uScale, scale);
      gl.uniform3f(u.uPlanet, view.x, view.y, view.r);
      // View → world (orbit) → tilted planet → spin about its own axis
      gl.uniformMatrix3fv(u.uGround, false, columnMajor(mul(mul(rotY(view.spin), AXIS), cam)));
      gl.uniformMatrix3fv(u.uSky, false, columnMajor(mul(mul(rotY(view.clouds), AXIS), cam)));
      gl.uniform3f(u.uSun, sun[0], sun[1], sun[2]);
      gl.uniform1f(u.uSnow, snow);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.SCISSOR_TEST);
      // Fade in once the first real frame is on screen
      if (canvas.style.opacity !== "1") canvas.style.opacity = "1";
      return true;
    },

    // Frees the GPU objects but keeps the context: a remount (React dev double-mount) gets the
    // same context back from getContext() and must find it alive.
    dispose() {
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      if (res && !gl.isContextLost()) release(gl, res);
      res = null;
    },
  };
}

/** A point fixed on the surface: latitude and longitude, rad, as on the surface map (planet-shaders.ts). */
export type SurfacePoint = { lat: number; lon: number };

/**
 * The planet's frame right now, for layers drawn over it in step with its spin and the camera (the
 * seasonal trees, features/new-year). Directions are in view space: x right, y up, z towards the
 * camera; a surface point's direction is also its normal, its screen position is the disc centre
 * + radius × (x, −y). The same matrices as the shader's uGround, so things stay glued to the map.
 */
export function planetGeometry(view: Pick<PlanetView, "spin" | "yaw" | "pitch">) {
  const cam = orbit(view.yaw, view.pitch);
  const toBody = mul(mul(rotY(view.spin), AXIS), cam);
  const toView = transpose(toBody);
  return {
    /** Where a surface point is now. */
    surface: ({ lat, lon }: SurfacePoint): Vec3 => apply(toView, [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)]),
    /** The surface point seen in a view direction (unit vector on the visible side). */
    locate: (v: Vec3): SurfacePoint => {
      const b = apply(toBody, v);
      return { lat: Math.asin(Math.min(1, Math.max(-1, b[1]))), lon: Math.atan2(b[2], b[0]) };
    },
    /** Direction to the sun. */
    sun: apply(transpose(cam), SUN),
  };
}

/** Flat stand-in without WebGL: dark disc, soft limb, glow (drawn on the sky canvas). */
export function drawPlanetFallback(ctx: CanvasRenderingContext2D, g: { x: number; y: number; r: number }) {
  const { x, y, r } = g;
  if (y - r - 160 > ctx.canvas.clientHeight) return;
  const halo = ctx.createRadialGradient(x, y, r, x, y, r + 160);
  halo.addColorStop(0, "rgb(120 160 230 / 0.24)");
  halo.addColorStop(0.25, "rgb(80 120 200 / 0.09)");
  halo.addColorStop(1, "rgb(80 120 200 / 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, r + 160, 0, Math.PI * 2);
  ctx.fill();

  const body = ctx.createRadialGradient(x, y - r * 0.2, r * 0.7, x, y, r);
  body.addColorStop(0, "#050608");
  body.addColorStop(0.8, "#0b0e14");
  body.addColorStop(1, "#22324d");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgb(214 226 245 / 0.4)";
  ctx.lineWidth = 1.5;
  ctx.shadowColor = "rgb(120 160 230 / 0.6)";
  ctx.shadowBlur = 16;
  ctx.stroke();
  ctx.shadowBlur = 0;
}
