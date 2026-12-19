import {
  Aperture,
  AudioLines,
  Blend,
  Box,
  Camera,
  Film,
  Layers,
  LayoutGrid,
  MonitorUp,
  Music,
  Palette,
  Scissors,
  Sparkles,
  Spline,
  Type,
  WandSparkles,
  Zap,
} from "lucide-react";
import { AppTile } from "@/components/ui/app-tile";
import { programCode, programName, type ProgramId } from "@/content/resource-taxonomy";
import type { SectionIcon } from "@/features/learn/categories";
import { formatClock, pluralRu } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * A section's icon (features/learn/categories.ts → SECTION_ICONS; «all» — every lesson). A component,
 * not a lookup: lint forbids creating components while rendering.
 */
export function SectionGlyph({ icon, size = 16, className }: { icon: SectionIcon | "all"; size?: number; className?: string }) {
  const props = { size, className, "aria-hidden": true } as const;
  switch (icon) {
    case "wand":
      return <WandSparkles {...props} />;
    case "sparkles":
      return <Sparkles {...props} />;
    case "audio":
      return <AudioLines {...props} />;
    case "music":
      return <Music {...props} />;
    case "spline":
      return <Spline {...props} />;
    case "blend":
      return <Blend {...props} />;
    case "palette":
      return <Palette {...props} />;
    case "aperture":
      return <Aperture {...props} />;
    case "monitor":
      return <MonitorUp {...props} />;
    case "film":
      return <Film {...props} />;
    case "camera":
      return <Camera {...props} />;
    case "type":
      return <Type {...props} />;
    case "layers":
      return <Layers {...props} />;
    case "box":
      return <Box {...props} />;
    case "scissors":
      return <Scissors {...props} />;
    case "zap":
      return <Zap {...props} />;
    default:
      return <LayoutGrid {...props} />;
  }
}

/** The programs a lesson is made in: their tiles side by side (names for screen readers and on hover). */
export function ProgramTiles({ programs, size = 20, className }: { programs: ProgramId[]; size?: number; className?: string }) {
  const names = programs.map((p) => programName[p]).join(", ");
  return (
    <span className={cn("inline-flex items-center gap-1", className)} title={names}>
      <span className="sr-only">{names}</span>
      {programs.map((p) => (
        <AppTile key={p} code={programCode[p]} size={size} />
      ))}
    </span>
  );
}

const lessonForms = ["разбор", "разбора", "разборов"] as const;
/** «1 разбор», «4 разбора», «16 разборов». */
export const lessonsCount = (n: number) => `${n} ${pluralRu(n, lessonForms)}`;

/** «6 глав». */
export const chaptersCount = (n: number) => `${n} ${pluralRu(n, ["глава", "главы", "глав"])}`;

/** A lesson's length for people: «9 мин», «1 ч 05 мин»; under a minute — «0:45». */
export function minutes(seconds: number): string {
  if (seconds < 60) return formatClock(seconds);
  const m = Math.round(seconds / 60);
  return m >= 60 ? `${Math.floor(m / 60)} ч ${String(m % 60).padStart(2, "0")} мин` : `${m} мин`;
}
