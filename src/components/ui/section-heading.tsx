import { cn } from "@/lib/utils";

/**
 * Section header: the title and its lead, over a huge outlined word — «IDX» by default (`ghost`,
 * e.g. «FAQ»; `false` — none). (The editor's own marks — COMP labels, timecodes — stay inside the
 * hero's editor window: as small print over every section they only cluttered the page.)
 */
export function SectionHeading({
  title,
  description,
  ghost = "IDX",
  align = "left",
  className,
  as: Tag = "h2",
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  ghost?: string | false;
  align?: "left" | "center";
  className?: string;
  as?: "h1" | "h2";
}) {
  const centered = align === "center";
  return (
    <div className={cn("reveal relative isolate", centered && "mx-auto text-center", className)}>
      {ghost && (
        <span
          aria-hidden
          className={cn(
            // lg: the ghost only slightly sticks out above the heading, so after a menu jump it
            // doesn't disappear under the floating header
            "ghost-text pointer-events-none absolute -top-12 -z-10 font-display text-[5.5rem] leading-none font-bold whitespace-nowrap select-none sm:-top-20 sm:text-[10rem] lg:-top-4",
            centered ? "left-1/2 -translate-x-1/2" : "-left-2",
          )}
        >
          {ghost}
        </span>
      )}
      <Tag className="font-display text-[2rem] leading-[1.1] font-semibold tracking-tight text-balance sm:text-5xl">
        {title}
      </Tag>
      {description && (
        <p className={cn("mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg", centered && "mx-auto")}>{description}</p>
      )}
    </div>
  );
}
