import type { SVGProps } from "react";
import { NewYearLogoSnow } from "@/features/new-year";
import { cn } from "@/lib/utils";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

/**
 * The IDX logotype (the variant picked from the logo sheet): a heavy geometric «I», a blocky «D» with
 * a slit counter and a wide «X» whose left notch takes the «D»'s round side. Flat shapes on a
 * 44.25 × 20 grid, the same gap (≈1.75) between the letters; gold with a polished top (MarkDefs).
 * Shared by LogoMark, the preloader (which draws it line by line), the New Year snow caps
 * (features/new-year/logo-snow.tsx) and app/icon.svg — keep them in sync.
 */
const IDX_MARK = {
  width: 44.25,
  height: 20,
  i: "M0 0H5.5V20H0Z",
  d: "M7.25 0H15.25A10 10 0 0 1 15.25 20H7.25Z",
  /** The «D»'s hole: cut out of it (even-odd), so the page shows through. */
  counter: "M12.75 7H15.25A3 3 0 0 1 15.25 13H12.75Z",
  x: "M22.25 0H29.25L33.25 5.333L37.25 0H44.25L36.75 10L44.25 20H37.25L33.25 14.667L29.25 20H22.25L29.75 10Z",
} as const;

/** The mark's width for a given height, px. */
const markWidth = (height: number) => Math.round(((height * IDX_MARK.width) / IDX_MARK.height) * 100) / 100;

/** Gradients of the mark; `id` prefixes keep the logo and the preloader's copy apart. */
function MarkDefs({ id }: { id: string }) {
  return (
    <defs>
      {/* One sweep of metal across the whole word: pale on the «I», deep gold on the «X», a glint at its end */}
      <linearGradient id={`${id}-gold`} x1="0" y1="0" x2={IDX_MARK.width} y2={IDX_MARK.height} gradientUnits="userSpaceOnUse">
        <stop stopColor="#fff3d6" />
        <stop offset=".22" stopColor="#f0d08f" />
        <stop offset=".5" stopColor="#d6a95f" />
        <stop offset=".78" stopColor="#ad7d3c" />
        <stop offset="1" stopColor="#edcc8a" />
      </linearGradient>
      {/* Light catching the top edge, like polished metal */}
      <linearGradient id={`${id}-sheen`} x1="0" y1="0" x2="0" y2={IDX_MARK.height} gradientUnits="userSpaceOnUse">
        <stop stopColor="#fff" stopOpacity=".4" />
        <stop offset=".4" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
    </defs>
  );
}

/** The three letters filled with one paint. */
function MarkShapes({ fill }: { fill: string }) {
  return (
    <g fill={fill}>
      <path d={IDX_MARK.i} />
      <path d={IDX_MARK.d + IDX_MARK.counter} fillRule="evenodd" />
      <path d={IDX_MARK.x} />
    </g>
  );
}

type MarkProps = Omit<SVGProps<SVGSVGElement>, "width" | "height"> & {
  /** Height of the letters, px; the width follows (≈2.2×). */
  height?: number;
};

/**
 * The logo (header, footer, sign-in card). Decorative: the link around it carries the name.
 * `overflow: visible`: the New Year snow rises a little above the letters.
 */
export function LogoMark({ height = 18, className, ...props }: MarkProps) {
  const id = "idx-logo";
  return (
    <svg
      width={markWidth(height)}
      height={height}
      viewBox={`0 0 ${IDX_MARK.width} ${IDX_MARK.height}`}
      fill="none"
      overflow="visible"
      aria-hidden
      className={cn("shrink-0", className)}
      {...props}
    >
      <MarkDefs id={id} />
      <MarkShapes fill={`url(#${id}-gold)`} />
      <MarkShapes fill={`url(#${id}-sheen)`} />
      {/* New Year theme (features/new-year): snow caps on the letters */}
      <NewYearLogoSnow />
    </svg>
  );
}

/**
 * The mark for the preloader: its gold outlines draw themselves (pathLength = 1 for the dash
 * animation), the «I» and the «D» first, then the counter and the «X»; the gold fills in under them
 * and the outlines melt into it (styles/components.css → .preloader-*).
 */
export function LogoMarkDrawn({ height = 56 }: { height?: number }) {
  const id = "idx-pl";
  const line = { stroke: `url(#${id}-gold)`, strokeWidth: 0.6, strokeLinejoin: "round", pathLength: 1 } as const;
  return (
    <svg
      width={markWidth(height)}
      height={height}
      viewBox={`0 0 ${IDX_MARK.width} ${IDX_MARK.height}`}
      fill="none"
      overflow="visible"
      aria-hidden
      className="relative block"
    >
      <MarkDefs id={id} />
      <g className="preloader-plate">
        <MarkShapes fill={`url(#${id}-gold)`} />
        <MarkShapes fill={`url(#${id}-sheen)`} />
      </g>
      <path d={IDX_MARK.i} {...line} className="preloader-stroke" />
      <path d={IDX_MARK.d} {...line} className="preloader-stroke" />
      <path d={IDX_MARK.counter} {...line} strokeWidth={0.45} className="preloader-stroke preloader-stroke-late" />
      <path d={IDX_MARK.x} {...line} className="preloader-stroke preloader-stroke-late" />
    </svg>
  );
}

export function GoogleIcon({ size = 18, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden {...props}>
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.2-.1-2.3-.4-3.5z"
      />
    </svg>
  );
}

export function TelegramIcon({ size = 18, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M21.94 4.3a1.5 1.5 0 0 0-1.6-.23L2.9 11.05c-.9.37-.87 1.66.04 1.99l4.37 1.57 1.7 5.33c.2.62.98.82 1.45.37l2.47-2.36 4.6 3.4c.57.42 1.38.12 1.54-.57l3.36-14.9a1.5 1.5 0 0 0-.49-1.58zM9.9 14.37l-.53 3.2-1.13-3.55 9.63-6.1-7.97 6.45z" />
    </svg>
  );
}

/** Yandex's mark (the red circle with «Я»): «Войти с Яндекс ID». Keeps its own colours. */
export function YandexIcon({ size = 18, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="2 2 20 20" aria-hidden {...props}>
      <circle cx="12" cy="12" r="10" fill="#FC3F1D" />
      <path
        fill="#fff"
        d="M13.32 7.666h-.924c-1.694 0-2.585.858-2.585 2.123 0 1.43.616 2.1 1.881 2.959l1.045.704-3.003 4.487H7.49l2.695-4.014c-1.55-1.111-2.42-2.19-2.42-4.015 0-2.288 1.595-3.85 4.62-3.85h3.003v11.868H13.32V7.666z"
      />
    </svg>
  );
}

/** Discord's logo (Simple Icons, CC0): links to the IDELUXE server. */
export function DiscordIcon({ size = 18, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.865-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  );
}
