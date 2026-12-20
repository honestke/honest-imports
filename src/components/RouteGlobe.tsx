/**
 * Animated globe: dotted shipping routes USA → UK → Kenya with a plane and a
 * parcel travelling along them. Pure SVG (SMIL + CSS), no images or scripts;
 * moving parts are hidden for visitors who prefer reduced motion.
 */
const US = { x: 118, y: 168 };
const UK = { x: 236, y: 118 };
const KE = { x: 300, y: 262 };

const AIR = `M${US.x} ${US.y} Q 170 70 ${UK.x} ${UK.y} Q 318 160 ${KE.x} ${KE.y}`;
const SEA = `M${US.x} ${US.y} Q 170 330 ${KE.x} ${KE.y}`;

export function RouteGlobe({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 400" className={`route-globe ${className}`} role="img" aria-label="Globe showing shipping routes from the United States and United Kingdom to Kenya">
      <defs>
        <radialGradient id="rg-ocean" cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#5b9dff" />
          <stop offset=".55" stopColor="#155eef" />
          <stop offset="1" stopColor="#0a2a78" />
        </radialGradient>
        <radialGradient id="rg-glow" cx="50%" cy="50%" r="50%">
          <stop offset=".72" stopColor="#155eef" stopOpacity=".28" />
          <stop offset="1" stopColor="#155eef" stopOpacity="0" />
        </radialGradient>
        <clipPath id="rg-clip">
          <circle cx="200" cy="200" r="150" />
        </clipPath>
        <linearGradient id="rg-gold" x1="0" x2="1">
          <stop offset="0" stopColor="#f6c445" />
          <stop offset="1" stopColor="#d99a12" />
        </linearGradient>
      </defs>

      <circle cx="200" cy="200" r="196" fill="url(#rg-glow)" />
      <circle cx="200" cy="200" r="150" fill="url(#rg-ocean)" />

      <g clipPath="url(#rg-clip)" fill="none" stroke="#ffffff" strokeOpacity=".22" strokeWidth="1">
        {/* latitude lines */}
        {[-100, -50, 0, 50, 100].map((dy) => (
          <ellipse key={dy} cx="200" cy={200 + dy} rx={Math.sqrt(150 ** 2 - dy ** 2)} ry={12 - Math.abs(dy) / 12} />
        ))}
        {/* turning meridians */}
        <g className="rg-spin">
          {[0, 1, 2, 3].map((i) => (
            <ellipse key={i} cx="200" cy="200" ry="150" rx="40">
              <animate attributeName="rx" values="150;0;150" dur="12s" begin={`${-i * 3}s`} repeatCount="indefinite" />
            </ellipse>
          ))}
        </g>
        {/* stylised land masses */}
        <g fill="#ffffff" fillOpacity=".16" stroke="#ffffff" strokeOpacity=".35" strokeWidth=".8">
          <path d="M70 120c18-16 52-18 70-6 10 8 6 22-6 30-14 10-12 26-28 34-16 8-30-2-36-16-6-14-12-30 0-42z" />
          <path d="M118 214c10-6 22 0 24 12 3 16-6 34-14 46-6 9-16 6-17-4-2-16-4-46 7-54z" />
          <path d="M224 100c8-8 22-8 28 0 4 6-2 14-10 16-8 2-22-6-18-16z" />
          <path d="M250 130c26-8 60 2 76 22 10 13 2 26-12 26-16 0-30 8-42 0-16-12-40-36-22-48z" />
          <path d="M262 184c16-4 34 6 40 22 8 22-2 52-18 64-10 8-22 2-24-12-2-18-18-30-14-48 2-14 6-24 16-26z" />
        </g>
      </g>

      {/* routes */}
      <path d={SEA} fill="none" stroke="#ffffff" strokeOpacity=".55" strokeWidth="2.2" strokeDasharray="1 7" strokeLinecap="round" className="rg-dash rg-dash-slow" />
      <path d={AIR} fill="none" stroke="url(#rg-gold)" strokeWidth="2.6" strokeDasharray="1 8" strokeLinecap="round" className="rg-dash" />

      {/* places */}
      {[
        { ...US, label: "USA", dx: -16, dy: 4, anchor: "end" as const },
        { ...UK, label: "UK", dx: 0, dy: -14, anchor: "middle" as const },
        { ...KE, label: "KENYA", dx: 16, dy: 4, anchor: "start" as const },
      ].map((p) => (
        <g key={p.label}>
          <circle cx={p.x} cy={p.y} r="11" fill="#f6c445" opacity=".35" className="rg-ping" />
          <circle cx={p.x} cy={p.y} r="5.5" fill="#f6c445" stroke="#fff" strokeWidth="2" />
          <text
            x={p.x + p.dx}
            y={p.y + p.dy}
            textAnchor={p.anchor}
            fontSize="12"
            fontWeight="800"
            letterSpacing="1.5"
            fill="#fff"
            stroke="#0b2a6b"
            strokeWidth="3"
            paintOrder="stroke"
          >
            {p.label}
          </text>
        </g>
      ))}

      {/* plane on the air route */}
      <g className="rg-mover">
        <g>
          <path d="M-9 0 L6 0 M2 -7 L6 0 L2 7 M-9 0 L-12 -4 M-9 0 L-12 4" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <animateMotion dur="7s" repeatCount="indefinite" rotate="auto" path={AIR} keyPoints="0;1" keyTimes="0;1" calcMode="linear" />
        </g>
      </g>
      {/* parcel on the sea route */}
      <g className="rg-mover">
        <g>
          <rect x="-7" y="-7" width="14" height="14" rx="2.5" fill="url(#rg-gold)" stroke="#7a4b00" strokeWidth="1" />
          <path d="M-7 -1.5h14M0 -7v14" stroke="#7a4b00" strokeWidth="1.2" />
          <animateMotion dur="11s" repeatCount="indefinite" path={SEA} />
        </g>
      </g>
    </svg>
  );
}
