"use client";

import { useEffect } from "react";

/**
 * One global listener that makes the `.glass` surface under the cursor catch light.
 * The light is a single element (`.glass-spot`, styles/components.css) moved into the card the
 * cursor is over; inside it a soft glow follows the cursor by transform. Moving it costs the
 * compositor nothing to repaint — the old radial gradient at var(--mx) repainted the whole card,
 * text included, on every pointer move, and the variables restyled its subtree.
 */
export function SpotlightTracker() {
  useEffect(() => {
    if (window.matchMedia("(pointer: coarse)").matches) return;

    const spot = document.createElement("span");
    spot.className = "glass-spot";
    spot.setAttribute("aria-hidden", "true");
    const glow = document.createElement("span");
    spot.append(glow);

    let active: HTMLElement | null = null;
    // The card's rect is read once per card (and again after a scroll/resize), not on every move
    let rect: DOMRect | null = null;
    let frame = 0;

    const release = () => {
      spot.removeAttribute("data-on");
      active = null;
      rect = null;
    };

    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        // data-no-spot: big panels (the editor) stay as they are
        const found = (e.target as Element | null)?.closest?.(".glass") as HTMLElement | null;
        const target = found && !found.hasAttribute("data-no-spot") ? found : null;
        if (!target) return release();
        if (target !== active || !spot.isConnected || spot.parentElement !== target) {
          active = target;
          rect = null;
          target.append(spot);
        }
        rect ??= target.getBoundingClientRect();
        glow.style.transform = `translate3d(${Math.round(e.clientX - rect.left)}px, ${Math.round(e.clientY - rect.top)}px, 0)`;
        if (!spot.hasAttribute("data-on")) spot.setAttribute("data-on", "");
      });
    };
    const forget = () => {
      rect = null;
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", forget, { passive: true });
    window.addEventListener("resize", forget);
    document.documentElement.addEventListener("pointerleave", release);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", forget);
      window.removeEventListener("resize", forget);
      document.documentElement.removeEventListener("pointerleave", release);
      spot.remove();
    };
  }, []);

  return null;
}
