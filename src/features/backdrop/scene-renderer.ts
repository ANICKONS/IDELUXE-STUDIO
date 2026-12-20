import { ROCK_MAP } from "@/features/backdrop/scene-config";
import { BAKE_FRAG, QUAD_VERT, sceneFrag } from "@/features/backdrop/scene-shaders";
import type { SceneState } from "@/features/backdrop/scene-state";

/*
 * The backdrop's WebGL 2 side: one context, one program, one packed texture, one draw call per
 * frame (a full-screen triangle). Nothing is allocated per frame: the uniforms' arrays are reused.
 *
 * Start-up: the height map (56 KB) loads as an image, goes to the GPU as R8 with mipmaps, one bake
 * pass packs it into RGBA8 (height, slopes, cavity, BAKE_FRAG) with its own mipmaps, the R8 copy is
 * freed. The programs compile in the background where KHR_parallel_shader_compile exists (a long
 * compile on Windows otherwise freezes the page); `onReady` fires once everything is in place.
 * A lost context (driver reset, GPU switch) shows the static frame and rebuilds once restored.
 */

export type RendererStatus = "loading" | "ready" | "failed" | "lost";

export type SceneRenderer = {
  readonly status: RendererStatus;
  /** Draws the frame at `scale` device px per CSS px of a `width` × `height` viewport. False when not ready. */
  draw(state: SceneState, width: number, height: number, scale: number, starDensity: number): boolean;
  dispose(): void;
};

type Parallel = { COMPLETION_STATUS_KHR: number } | null;

const UNIFORMS = [
  "uSize",
  "uScale",
  "uDisc",
  "uBody",
  "uViewB",
  "uSunV",
  "uSunB",
  "uGrade",
  "uDetail",
  "uWarm",
  "uMask",
  "uMaskStrength",
  "uStarShift",
  "uStarDensity",
  "uRock",
] as const;

function compile(gl: WebGL2RenderingContext, frag: string): WebGLProgram {
  const program = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, QUAD_VERT],
    [gl.FRAGMENT_SHADER, frag],
  ] as const) {
    const sh = gl.createShader(type);
    if (!sh) throw new Error("scene: createShader failed");
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    gl.attachShader(program, sh);
    gl.deleteShader(sh);
  }
  gl.linkProgram(program);
  return program;
}

function linked(gl: WebGL2RenderingContext, p: WebGLProgram, parallel: Parallel): boolean | null {
  if (parallel && !gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR)) return null;
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) console.warn("scene:", gl.getProgramInfoLog(p));
    return false;
  }
  return true;
}

/** Row-major 3 × 3 rotation: view → planet frame (yaw about y, pitch about x, roll about z). */
function bodyMatrix(yaw: number, pitch: number, roll: number, out: Float32Array) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  // Ry · Rx · Rz
  const r = [
    cy * cr + sy * sp * sr, -cy * sr + sy * sp * cr, sy * cp,
    cp * sr, cp * cr, -sp,
    -sy * cr + cy * sp * sr, sy * sr + cy * sp * cr, cy * cp,
  ];
  // GLSL takes column-major
  out[0] = r[0]; out[1] = r[3]; out[2] = r[6];
  out[3] = r[1]; out[4] = r[4]; out[5] = r[7];
  out[6] = r[2]; out[7] = r[5]; out[8] = r[8];
  return r;
}

const mulRow = (r: number[], v: [number, number, number]): [number, number, number] => [
  r[0] * v[0] + r[1] * v[1] + r[2] * v[2],
  r[3] * v[0] + r[4] * v[1] + r[5] * v[2],
  r[6] * v[0] + r[7] * v[1] + r[8] * v[2],
];

export function createRenderer(canvas: HTMLCanvasElement, quality: 1 | 2, onStatus: (s: RendererStatus) => void): SceneRenderer | null {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    preserveDrawingBuffer: false,
    powerPreference: "default",
  });
  if (!gl) return null;

  let status: RendererStatus = "loading";
  let dead = false;
  let program: WebGLProgram | null = null;
  let bake: WebGLProgram | null = null;
  let rock: WebGLTexture | null = null;
  let vao: WebGLVertexArrayObject | null = null;
  let pollTimer = 0;
  const u = {} as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
  const body = new Float32Array(9);
  const image = new Image();
  image.decoding = "async";

  // Told in a microtask: a cached image can make everything ready while createRenderer still runs
  const set = (next: RendererStatus) => {
    if (status === next) return;
    status = next;
    queueMicrotask(() => {
      if (!dead && status === next) onStatus(next);
    });
  };

  const release = () => {
    window.clearTimeout(pollTimer);
    if (gl.isContextLost()) return;
    if (program) gl.deleteProgram(program);
    if (bake) gl.deleteProgram(bake);
    if (rock) gl.deleteTexture(rock);
    if (vao) gl.deleteVertexArray(vao);
    program = bake = rock = vao = null;
  };

  /** Height image → R8 with mips → packed RGBA8 with mips (one pass). */
  const packRock = (packer: WebGLProgram) => {
    const height = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, height);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, image);
    if (gl.getError() !== gl.NO_ERROR) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);

    const size = image.naturalWidth;
    rock = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, rock);
    gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(size)) + 1, gl.RGBA8, size, size);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, rock, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("scene: framebuffer incomplete");
    gl.viewport(0, 0, size, size);
    gl.useProgram(packer);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, height);
    gl.uniform1i(gl.getUniformLocation(packer, "uHeight"), 0);
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fbo);
    gl.deleteTexture(height);
    gl.deleteProgram(packer);
    bake = null;

    gl.bindTexture(gl.TEXTURE_2D, rock);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    // Grazing angles near the limb stay sharp without shimmering
    const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number));
    gl.generateMipmap(gl.TEXTURE_2D);
  };

  /** Programs compiled and linked (polled, off the main thread where possible), then the map. */
  const finish = (parallel: Parallel) => {
    window.clearTimeout(pollTimer);
    if (dead || status === "ready" || gl.isContextLost() || !program || !bake) return;
    const a = linked(gl, program, parallel);
    const b = linked(gl, bake, parallel);
    if (a === false || b === false) return set("failed");
    if (a === null || b === null || !image.complete || !image.naturalWidth) {
      pollTimer = window.setTimeout(() => finish(parallel), 16);
      return;
    }
    try {
      packRock(bake);
    } catch (err) {
      console.warn(err);
      return set("failed");
    }
    for (const name of UNIFORMS) u[name] = gl.getUniformLocation(program, name);
    gl.useProgram(program);
    gl.uniform1i(u.uRock, 0);
    set("ready");
  };

  const build = () => {
    const parallel = gl.getExtension("KHR_parallel_shader_compile") as Parallel;
    vao = gl.createVertexArray();
    program = compile(gl, sceneFrag(quality));
    bake = compile(gl, BAKE_FRAG);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    finish(parallel);
  };

  const onLost = (e: Event) => {
    e.preventDefault();
    window.clearTimeout(pollTimer);
    program = bake = rock = vao = null;
    set("lost");
  };
  const onRestored = () => {
    if (dead) return;
    set("loading");
    build();
  };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);

  // finish() polls until the image is in as well
  image.onerror = () => set("failed");
  image.src = ROCK_MAP;
  build();

  return {
    get status() {
      return status;
    },

    draw(st, width, height, scale, starDensity) {
      if (status !== "ready" || !program || gl.isContextLost()) return false;
      const w = Math.max(1, Math.round(width * scale));
      const h = Math.max(1, Math.round(height * scale));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      gl.viewport(0, 0, w, h);
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, rock);

      const r = bodyMatrix(st.yaw, st.pitch, st.roll, body);
      const behind = Math.max(0.05, st.sunBehind);
      const ls = Math.hypot(1, behind);
      const sun: [number, number, number] = [Math.cos(st.sunAngle) / ls, Math.sin(st.sunAngle) / ls, -behind / ls];
      const sunB = mulRow(r, sun);
      const viewB = mulRow(r, [0, 0, 1]);
      gl.uniform2f(u.uSize, w, h);
      gl.uniform1f(u.uScale, w / width);
      gl.uniform3f(u.uDisc, st.x * (w / width), st.y * (h / height), st.r * (w / width));
      gl.uniformMatrix3fv(u.uBody, false, body);
      gl.uniform3f(u.uViewB, viewB[0], viewB[1], viewB[2]);
      gl.uniform3f(u.uSunV, sun[0], sun[1], sun[2]);
      gl.uniform3f(u.uSunB, sunB[0], sunB[1], sunB[2]);
      gl.uniform4f(u.uGrade, st.surface, st.atmosphere, st.rim, st.stars);
      gl.uniform4f(u.uDetail, st.relief, st.parallax, st.micro, st.nebula);
      gl.uniform2f(u.uWarm, st.warmth, st.warmSide);
      gl.uniform4f(u.uMask, st.maskX, st.maskY, st.maskRx, st.maskRy);
      gl.uniform1f(u.uMaskStrength, st.maskStrength);
      // Stars drift a little with the camera: the nearest layer by this much, the far ones less
      gl.uniform2f(u.uStarShift, -((st.x - width / 2) / height) * 0.05 - st.yaw * 0.03, -((st.y - height) / height) * 0.03 + st.pitch * 0.02);
      gl.uniform1f(u.uStarDensity, starDensity);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    },

    // Frees the GPU objects; the context itself stays with the canvas (a remount gets it back)
    dispose() {
      dead = true;
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      image.onload = image.onerror = null;
      release();
    },
  };
}
