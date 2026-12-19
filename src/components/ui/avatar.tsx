"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Avatar with gradient-initials fallback. Plain <img> keeps remote avatars (Google/Telegram/Yandex)
 * simple. If the picture doesn't load (gone, blocked), it's dropped and the initials stay, instead
 * of the browser's broken-image mark over them.
 */
export function Avatar({
  name,
  src,
  size = 40,
  className,
}: {
  name: string;
  src?: string | null;
  size?: number;
  className?: string;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  // A picture that failed before the page came alive fired its error with nobody listening
  useEffect(() => {
    const img = imgRef.current;
    if (img && src && img.complete && img.naturalWidth === 0) setFailed(src);
  }, [src]);
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "ID";
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-display font-semibold text-white",
        "bg-[linear-gradient(135deg,#d9bd8f,#8f6c3d)] shadow-[inset_0_1px_0_rgb(255_255_255/0.4),0_0_0_1px_rgb(var(--rgb-accent-soft)/0.35)]",
        className,
      )}
      style={{ width: size, height: size, fontSize: Math.max(10, size * 0.36) }}
      aria-hidden
    >
      {initials}
      {src && failed !== src && (
        // eslint-disable-next-line @next/next/no-img-element
        <img ref={imgRef} src={src} alt="" onError={() => setFailed(src)} className="absolute inset-0 size-full object-cover" referrerPolicy="no-referrer" />
      )}
    </span>
  );
}
