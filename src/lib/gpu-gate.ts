/*
 * Waits, off the main thread, until the GPU process can take a new WebGL context.
 *
 * Creating a WebGL context is a synchronous call into the GPU process, and right after the page
 * opens that process is busy rasterising the first frames: the call sat in its queue and the main
 * thread froze for ~1.3 s on a cold start (measured; the preloader stood still, Lighthouse counted
 * it as one long task). So a worker first makes a throwaway context on an OffscreenCanvas: it does
 * the waiting (and the GPU process's one-time WebGL start-up) on its own thread. Once it answers,
 * the queue ahead has drained and the page's own context takes ~20 ms. It also reports the GPU's
 * name, for the render level (lib/quality.ts).
 * Without workers or OffscreenCanvas WebGL (older Safari) it resolves at once; if the worker takes
 * longer than `timeout`, the page goes ahead without it (the old, blocking way).
 */

const WORKER = `try{var g=new OffscreenCanvas(1,1).getContext("webgl",{antialias:false,depth:false,stencil:false,powerPreference:"low-power"}),r=null;if(g){var i=g.getExtension("WEBGL_debug_renderer_info");r=String(i?g.getParameter(i.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER))}postMessage(r)}catch(e){postMessage(null)}close()`;

/** The GPU's name (WebGL renderer string) when the worker got a context, else null. */
export function waitForGpu(timeout = 3000): Promise<string | null> {
  if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    let worker: Worker;
    let url = "";
    try {
      url = URL.createObjectURL(new Blob([WORKER], { type: "text/javascript" }));
      worker = new Worker(url);
    } catch {
      if (url) URL.revokeObjectURL(url);
      resolve(null);
      return;
    }
    const finish = (renderer: string | null) => {
      window.clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve(renderer);
    };
    const timer = window.setTimeout(() => finish(null), timeout);
    worker.onmessage = (e: MessageEvent<string | null>) => finish(typeof e.data === "string" ? e.data : null);
    worker.onerror = () => finish(null);
  });
}
