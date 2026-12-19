/**
 * Snow caps on the IDX logotype: on the «I», along the top of the «D» sliding down its curve, and on
 * both top arms of the «X», each with a drip or two. Shapes on the mark's grid (components/icons.tsx →
 * IDX_MARK, 44.25 × 20): render it inside the logo's <svg>, after the mark; the caps rise up to
 * 1.5 units above the letters (the logo's svg lets them overflow). A darker copy just below each cap
 * gives it thickness on the gold.
 */
const CAPS = [
  // «I»
  "M-0.35 1.15C-0.55 -0.35 0.55 -1.4 2.1 -1.3C3.3 -1.75 5.2 -1.25 5.8 0.15C6.05 0.85 5.5 1.3 5 0.95C4.5 0.6 4.05 1.05 3.75 1.7C3.45 2.35 2.75 2.2 2.6 1.45C2.5 0.9 1.9 0.75 1.35 1.05C0.8 1.4 0.15 1.6 -0.35 1.15Z",
  // «D»: from its left edge along the top and down the curve
  "M7 1.3C6.8 -0.3 7.9 -1.4 9.5 -1.3C10.6 -1.85 12.6 -1.8 13.6 -1.2C15.2 -1.7 17.6 -1.1 18.9 -0.2C19.9 0.4 20.45 1.35 19.95 1.8C19.45 2.2 18.85 1.65 18.25 1.35C17.55 1 17.05 1.35 16.85 2.05C16.55 3.05 15.65 3.1 15.45 2.1C15.25 1.2 14.6 1 13.8 1.1C12.8 1.2 12.1 1.3 11.6 1.9C11.2 2.4 10.5 2.2 10.4 1.6C10.3 1 9.6 0.9 9 1.2C8.3 1.6 7.6 1.8 7 1.3Z",
  // «X», left arm
  "M21.95 1.1C21.75 -0.3 22.85 -1.3 24.4 -1.2C25.85 -1.7 28.15 -1.3 29.25 -0.25C29.75 0.3 29.5 1 28.9 0.9C28.3 0.8 27.9 1.25 27.7 1.9C27.4 2.65 26.65 2.5 26.55 1.75C26.45 1.15 25.8 0.95 25.15 1.15C24.3 1.45 23.55 1.6 23 1.3C22.65 1.1 22.3 1.3 21.95 1.1Z",
  // «X», right arm
  "M36.95 1C36.85 -0.4 37.95 -1.4 39.5 -1.3C41.05 -1.8 43.45 -1.3 44.45 -0.1C44.85 0.5 44.55 1.1 43.95 1C43.45 0.9 43.1 1.3 42.85 1.95C42.55 2.65 41.8 2.55 41.7 1.8C41.6 1.2 40.9 1.1 40.3 1.3C39.35 1.6 38.6 1.6 38.05 1.2C37.65 0.9 37.3 1.2 36.95 1Z",
];

export function LogoSnow() {
  const id = "idx-snow";
  return (
    <g>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#ffffff" />
          <stop offset=".6" stopColor="#f1f4f9" />
          <stop offset="1" stopColor="#cfdbea" />
        </linearGradient>
      </defs>
      {CAPS.map((d) => (
        <g key={d}>
          <path d={d} transform="translate(0 .4)" fill="#2a1d0c" fillOpacity=".45" />
          <path d={d} fill={`url(#${id})`} />
        </g>
      ))}
    </g>
  );
}
