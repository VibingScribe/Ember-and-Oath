/** The drawing at the top of Camp: dusk, a broken tent and a cold fire with one live ember. */

const STARS = [
  [34, 40, 1.4], [78, 86, 1], [122, 30, 1.2], [168, 66, 0.9], [214, 24, 1.5], [262, 78, 1],
  [304, 38, 1.2], [352, 60, 1.4], [372, 112, 0.9], [20, 124, 1], [146, 112, 0.8], [242, 120, 0.8],
] as const;

/** Decorative only, so it is hidden from VoiceOver; the text beside it tells the same story. */
export function CampScene() {
  return (
    <svg className="camp-scene" viewBox="0 0 390 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#12142b" />
          <stop offset="0.6" stopColor="#4a2b4f" />
          <stop offset="1" stopColor="#b4573f" />
        </linearGradient>
        <radialGradient id="glow">
          <stop offset="0" stopColor="#ff9a52" stopOpacity="0.75" />
          <stop offset="1" stopColor="#ff9a52" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="390" height="300" fill="url(#sky)" />
      <g fill="#f6ead2">
        {STARS.map(([x, y, r]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
        ))}
      </g>
      <path d="M0 214l58-46 44 30 62-62 58 54 46-30 60 48 62-40v132H0z" fill="#3a2446" />
      <path d="M0 244q90-26 196-14t194-12v82H0z" fill="#1b1730" />
      <g stroke="#0f0d1e" strokeWidth="4" strokeLinecap="round" fill="none">
        <path d="M70 246l34-70 12 8M134 250l-30-74" />
      </g>
      <path d="M72 246l31-66 6 30-9 12 15 4 14 22z" fill="#6a4a5c" />
      <path d="M109 210l-9 12 15 4z" fill="#1b1730" />
      <ellipse className="camp-glow" cx="236" cy="256" rx="76" ry="34" fill="url(#glow)" />
      <g stroke="#0f0d1e" strokeWidth="9" strokeLinecap="round">
        <path d="M212 264l48-14M260 264l-48-14" />
      </g>
      <g fill="#4d4460">
        <ellipse cx="200" cy="268" rx="10" ry="6" />
        <ellipse cx="222" cy="275" rx="11" ry="6" />
        <ellipse cx="248" cy="275" rx="11" ry="6" />
        <ellipse cx="271" cy="268" rx="10" ry="6" />
      </g>
      <circle className="camp-ember" cx="236" cy="254" r="5" fill="#ffd27a" />
    </svg>
  );
}
