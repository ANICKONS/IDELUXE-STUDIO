"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { DiscSpec, MaskSpec, PresetEntry, PresetName, ScenePreset } from "@/features/backdrop/scene-config";
import type { SceneController } from "@/features/backdrop/scene-controller";
import { isPortrait, presetFor } from "@/features/backdrop/scene-state";

/*
 * Dev-only tuning panel of the space backdrop (loaded by space-scene.tsx in development only):
 * Ctrl + Alt + S toggles it. Edits the preset on screen live (portrait screens: its `mobile`
 * overrides); «Скопировать» puts the preset's code on the clipboard — paste it into scene-config.ts.
 * The frame counter shows that the scene renders only while it moves.
 */

type Field = { key: string; min: number; max: number; step: number };

const TOP: Field[] = [
  { key: "yaw", min: -120, max: 120, step: 1 },
  { key: "pitch", min: -60, max: 60, step: 1 },
  { key: "roll", min: -60, max: 60, step: 1 },
  { key: "sunAngle", min: 0, max: 360, step: 1 },
  { key: "sunBehind", min: 0.2, max: 3, step: 0.05 },
  { key: "surface", min: 0, max: 1, step: 0.01 },
  { key: "atmosphere", min: 0, max: 1, step: 0.01 },
  { key: "rim", min: 0, max: 1, step: 0.01 },
  { key: "stars", min: 0, max: 1, step: 0.01 },
  { key: "relief", min: 0, max: 2, step: 0.05 },
  { key: "parallax", min: 0, max: 1, step: 0.05 },
  { key: "micro", min: 0, max: 1.5, step: 0.05 },
  { key: "warmth", min: -1, max: 1, step: 0.05 },
  { key: "warmSide", min: -1, max: 1, step: 0.1 },
  { key: "nebula", min: 0, max: 1, step: 0.05 },
];
const DISC: Field[] = [
  { key: "x", min: -0.8, max: 1.8, step: 0.005 },
  { key: "left", min: -0.5, max: 1.2, step: 0.005 },
  { key: "y", min: -0.5, max: 2, step: 0.005 },
  { key: "top", min: -0.2, max: 1.4, step: 0.005 },
  { key: "rw", min: 0.1, max: 2.5, step: 0.01 },
  { key: "rh", min: 0.1, max: 4, step: 0.01 },
];
const MASK: Field[] = [
  { key: "x", min: 0, max: 1, step: 0.01 },
  { key: "y", min: 0, max: 1, step: 0.01 },
  { key: "rx", min: 0.1, max: 1.2, step: 0.01 },
  { key: "ry", min: 0.1, max: 1.2, step: 0.01 },
  { key: "strength", min: 0, max: 1, step: 0.01 },
];

export function ScenePanel({ controller, presets }: { controller: SceneController; presets: Record<PresetName, PresetEntry> }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState<PresetName>(controller.presetOnScreen);
  const [frames, setFrames] = useState(0);
  const [edits, setEdits] = useState<Partial<Record<PresetName, PresetEntry>>>({});

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.altKey && e.code === "KeyS") setOpen((v) => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => {
      setName(controller.presetOnScreen);
      setFrames(controller.frames);
    }, 300);
    return () => window.clearInterval(id);
  }, [open, controller]);

  if (!open) return null;
  const entry: PresetEntry = edits[name] ?? structuredClone(presets[name]);
  const { w, h } = controller.size;
  const portrait = isPortrait(w, h);
  const shown: ScenePreset = presetFor(entry, w, h);

  const commit = (next: PresetEntry) => {
    setEdits((all) => ({ ...all, [name]: next }));
    controller.override(name, next);
  };
  const setTop = (key: string, v: number) => {
    const next = structuredClone(entry);
    if (portrait) next.mobile = { ...next.mobile, [key]: v };
    else Object.assign(next, { [key]: v });
    commit(next);
  };
  const setNested = (part: "disc" | "mask", key: string, v: number) => {
    const next = structuredClone(entry);
    const base = { ...(shown[part] as DiscSpec & MaskSpec), [key]: v };
    if (portrait) next.mobile = { ...next.mobile, [part]: base };
    else Object.assign(next, { [part]: base });
    commit(next);
  };
  const reset = () => {
    setEdits((all) => {
      const copy = { ...all };
      delete copy[name];
      return copy;
    });
    controller.override(name, null);
  };

  const row = (label: string, value: number, f: Field, onChange: (v: number) => void) => (
    <label key={label} className="grid grid-cols-[6.5rem_1fr_3.2rem] items-center gap-2 text-[11px]">
      <span className="truncate text-white/70">{label}</span>
      <input type="range" min={f.min} max={f.max} step={f.step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="text-right font-mono tabular-nums">{Number(value.toFixed(3))}</span>
    </label>
  );

  return createPortal(
    <div className="fixed top-20 right-3 z-[300] max-h-[calc(100vh-6rem)] w-80 overflow-y-auto rounded-xl border border-white/15 bg-black/85 p-3 text-white shadow-2xl">
      <div className="mb-2 flex items-center justify-between gap-2 text-xs">
        <b>
          {name}
          {portrait ? " · mobile" : ""}
        </b>
        <span className="font-mono text-white/60">кадров: {frames}</span>
      </div>
      <div className="space-y-1">
        {DISC.filter((f) => (shown.disc as Record<string, number | undefined>)[f.key] !== undefined).map((f) =>
          row(`disc.${f.key}`, (shown.disc as Record<string, number>)[f.key], f, (v) => setNested("disc", f.key, v)),
        )}
        {TOP.map((f) => row(f.key, (shown as unknown as Record<string, number>)[f.key], f, (v) => setTop(f.key, v)))}
        {MASK.map((f) => row(`mask.${f.key}`, (shown.mask as Record<string, number>)[f.key], f, (v) => setNested("mask", f.key, v)))}
      </div>
      <div className="mt-3 flex gap-2">
        <button type="button" className="rounded-md bg-white/15 px-2.5 py-1 text-xs" onClick={() => void navigator.clipboard.writeText(`${name}: ${JSON.stringify(entry, null, 2)},`)}>
          Скопировать
        </button>
        <button type="button" className="rounded-md bg-white/10 px-2.5 py-1 text-xs" onClick={reset}>
          Сбросить
        </button>
      </div>
    </div>,
    document.body,
  );
}
