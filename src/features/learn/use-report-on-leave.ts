import { useEffect } from "react";

/**
 * Leaving a lesson: the position is saved when the tab is hidden or the page closes (`report(true)`
 * sends it at once). Both players use it (player.tsx, kinescope-player.tsx).
 */
export function useReportOnLeave(report: (now: boolean) => void) {
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") report(true);
    };
    const onPageHide = () => report(true);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [report]);
}
