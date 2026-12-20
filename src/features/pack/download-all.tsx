"use client";

import { Download } from "lucide-react";
import { packDownloadHref } from "@/config/routes";
import { packModules } from "@/content/pack";

/** A pause between two downloads: browsers drop downloads started in the same instant. */
const STEP_MS = 1500;

/**
 * «Скачать весь пак»: starts every module's download one after another, each through a hidden
 * frame (the site's link answers with a redirect to the archive, sent as an attachment). The
 * browser asks once to allow several downloads. The frames go away after a minute: by then the
 * download has been handed to the browser.
 */
export function DownloadAll() {
  const start = () => {
    packModules.forEach((m, i) => {
      window.setTimeout(() => {
        const frame = document.createElement("iframe");
        frame.hidden = true;
        frame.src = packDownloadHref(m.id);
        document.body.append(frame);
        window.setTimeout(() => frame.remove(), 60_000);
      }, i * STEP_MS);
    });
  };
  return (
    <button type="button" onClick={start} className="btn btn-primary btn-md">
      <Download size={17} /> Скачать весь пак
    </button>
  );
}
