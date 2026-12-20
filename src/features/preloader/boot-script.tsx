import { BOOT_SEEN_KEY } from "@/lib/boot";
import { QUALITY_KEY } from "@/lib/quality";

/** Failsafe, ms: if the app never takes over (a script failed to load), the page opens anyway. */
const FAILSAFE = 10000;

/*
 * Runs while the HTML is parsed, before the first paint: html[data-boot] shows the preloader and
 * holds the entrance animations (styles/components.css → «Preloader»). "first" — the first load in
 * this tab (full sequence), "repeat" — a reload (short one). Without JavaScript the attribute is
 * never set, so the preloader never shows.
 * html[data-quality]: the device's level as guessed on an earlier visit (lib/quality.ts), so a weak
 * device gets its lighter glass from the first frame; a first visit gets it once the backdrop starts.
 */
const script = `(function(){var d=document.documentElement,s;try{s=sessionStorage.getItem(${JSON.stringify(BOOT_SEEN_KEY)})}catch(e){}d.setAttribute("data-boot",s?"repeat":"first");try{var q=localStorage.getItem(${JSON.stringify(QUALITY_KEY)});if(q==="medium"||q==="low")d.setAttribute("data-quality",q)}catch(e){}setTimeout(function(){d.removeAttribute("data-boot")},${FAILSAFE})})();`;

/** Put it first in <body>, before <Preloader />. `<html>` needs suppressHydrationWarning. */
export function BootScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
