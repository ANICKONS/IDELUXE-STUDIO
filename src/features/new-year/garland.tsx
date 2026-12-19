import "@/features/new-year/garland.css";

/** Scallops rendered; garland.css shows as many as the screen fits (6 / 9 / 12 / 16). */
const SPANS = 16;
/**
 * Bulbs on a scallop: share of its width, how far down the wire hangs there (px, the wire's
 * curve below) and the tilt that keeps the bulb square to the wire.
 */
const BULBS = [
  { x: "20%", y: 6.6, tilt: 12 },
  { x: "50%", y: 10, tilt: 0 },
  { x: "80%", y: 6.6, tilt: -12 },
];
/** Bulb colours (RGB channels): champagne, ivory, frost, rose gold — the site's palette, lit up. */
const COLORS = ["242 205 140", "255 243 222", "178 206 242", "238 168 150"];
/**
 * The bulbs breathe in three groups with unrelated periods and phases; neighbours are always in
 * different groups, so the string never pulses in sync. A group's glows and its bulbs are each one
 * layer that breathes as a whole (garland.css): 6 animations for the whole string — one per bulb
 * (96) kept the page's main thread busy on every display refresh.
 */
const GROUPS = [
  { d: "2.9s", delay: "0s" },
  { d: "3.6s", delay: "-1.3s" },
  { d: "4.4s", delay: "-2.6s" },
];

const place = (j: number) => ({ "--x": BULBS[j].x, "--y": `${BULBS[j].y}px`, "--tilt": `${BULBS[j].tilt}deg` });

/**
 * One row of scallops, all rows lying on top of each other: the wire with the sockets (no
 * `group`), or one part — the glows or the glasses — of one group's bulbs.
 */
function Row({ group, part }: { group?: number; part?: "glow" | "glass" }) {
  const lit = group !== undefined && part !== undefined;
  return (
    <div
      className={lit ? `ny-garland-row ${part === "glow" ? "ny-garland-glows" : "ny-garland-glasses"}` : "ny-garland-row"}
      style={lit ? ({ "--d": GROUPS[group].d, "--delay": GROUPS[group].delay } as React.CSSProperties) : undefined}
    >
      {Array.from({ length: SPANS }, (_, i) => (
        <div key={i} className="ny-garland-span">
          {lit ? (
            BULBS.map((_, j) =>
              (i + j) % GROUPS.length === group ? (
                <span
                  key={j}
                  className={`ny-bulb ny-bulb-${part}`}
                  style={{ ...place(j), "--c": COLORS[(i * BULBS.length + j) % COLORS.length] } as React.CSSProperties}
                />
              ) : null,
            )
          ) : (
            <>
              {/* (0, 0.5) → (100, 0.5) through (50, 19.5): sags 9.5 px in the middle */}
              <svg className="ny-garland-wire" viewBox="0 0 100 12" preserveAspectRatio="none">
                <path d="M0 0.5Q50 19.5 100 0.5" fill="none" stroke="rgb(var(--rgb-accent) / 0.45)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
              </svg>
              {/* The sockets stay still on the wire; only the glass and the glow breathe */}
              {BULBS.map((_, j) => (
                <span key={j} className="ny-bulb ny-bulb-socket" style={place(j) as React.CSSProperties} />
              ))}
            </>
          )}
        </div>
      ))}
    </div>
  );
}

/**
 * String lights hanging from the header's bottom edge (put it inside the header's bar, which must
 * be positioned). Purely decorative: aria-hidden, no pointer events. When the header floats, the
 * garland pulls in from its rounded corners, like the scroll progress line.
 */
export function Garland() {
  return (
    <div
      aria-hidden
      className="ny-garland pointer-events-none absolute inset-x-0 top-full transition-[left,right] duration-500 group-data-[floating=true]/header:inset-x-7"
    >
      <Row />
      {GROUPS.map((_, group) => (
        <Row key={`glow${group}`} group={group} part="glow" />
      ))}
      {GROUPS.map((_, group) => (
        <Row key={`glass${group}`} group={group} part="glass" />
      ))}
    </div>
  );
}
