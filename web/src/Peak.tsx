import { memo } from 'react'

// Layered ridges with a deterministic skyline, so route art stays stable on re-render.
function Peak() {
  let seed = 3827
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const forest = (x: number, y: number, n: number, h: number, slope: number) =>
    Array.from({ length: n }, (_, i) => {
      const px = x + i * 4,
        py = y + slope * i * 4 + Math.sin(i * 0.25) * 4,
        z = (0.28 + random() * 0.87) * h
      return (
        <path
          key={i}
          transform={`translate(${px},${py}) scale(${z * 0.01})`}
          d="M0 -100 -11 -62 -6 -65 -18 -40 -10 -43 -25 -9 -5 -12 -5 0 5 0 5 -12 25 -9 10 -43 18 -40 6 -65 11 -62Z"
        />
      )
    })
  return (
    <svg viewBox="0 0 560 256" preserveAspectRatio="none" className="peak" aria-hidden="true">
      <defs>
        <radialGradient id="sky" cx=".66" cy=".6" r=".67">
          <stop stopColor="#ef7339" />
          <stop offset=".32" stopColor="#a9492b" />
          <stop offset=".67" stopColor="#422528" />
          <stop offset="1" stopColor="#1d1c20" />
        </radialGradient>
        <linearGradient id="sun" x2="0" y2="1">
          <stop stopColor="#fff0b1" />
          <stop offset=".65" stopColor="#ffad5d" />
          <stop offset="1" stopColor="#ff6731" />
        </linearGradient>
        <linearGradient id="ridge" x2=".16" y2="1">
          <stop stopColor="#f1804a" />
          <stop offset="1" stopColor="#75372b" />
        </linearGradient>
        <linearGradient id="slope" x2="0" y2="1">
          <stop stopColor="#4d2e2c" />
          <stop offset="1" stopColor="#201d23" />
        </linearGradient>
        <linearGradient id="mist">
          <stop stopColor="#1d1c20" />
          <stop offset=".62" stopColor="#1d1c20" stopOpacity="0" />
        </linearGradient>
        <filter id="grain">
          <feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="3" stitchTiles="stitch" />
        </filter>
        <path
          id="cliff"
          d="M132 257 214 208 265 194 290 178 307 174 333 156 358 148 367 134 377 131 404 104 414 101 432 81 444 84 466 114 473 114 491 132 503 133 560 184V260Z"
        />
      </defs>
      <path fill="url(#sky)" d="M0 0h560v256H0z" />
      {Array.from({ length: 100 }, (_, i) => (
        <circle
          key={i}
          cx={random() * 560}
          cy={random() * 152}
          r={random() * 0.86}
          fill="#ffe7c9"
          opacity={0.3 + random() * 0.7}
        />
      ))}
      <g stroke="#ffba87" strokeWidth=".6" fill="none" opacity=".24">
        <circle cx="363" cy="128" r="87" />
        <circle cx="363" cy="128" r="102" />
        <circle cx="363" cy="128" r="130" />
      </g>
      <circle cx="363" cy="128" r="71" fill="url(#sun)" />
      <g fill="#ffc18a" opacity=".68">
        <path d="m220 104 65-2 48 2H220m215-17 76-2 47 2H435M241 114h68l-105 2Z" />
        <path d="m476 94 52-3 32 3zm-222-7 24-1 23 1Z" />
      </g>
      <path
        fill="#da6636"
        d="M110 162 200 127 223 130 245 124 262 133 279 131 310 145 329 136 335 136 361 115 397 134 438 140 500 116 528 118 554 100 560 100V256H110Z"
      />
      <path
        fill="url(#ridge)"
        d="m123 176 57-42 68 30 28-9 14 6 29-8 14 6 44-30 36 28 26-14 14 8 40-12 41-21 26-3v141H123Z"
      />
      <path
        fill="#8e4132"
        d="M125 120 206 154 220 155 260 172 291 168 341 181 423 167 496 161 536 142 560 145V256H125Z"
      />
      <use href="#cliff" fill="url(#slope)" />
      <path
        fill="#ef7942"
        d="m214 208 51-14 25-16 17-4 26-18 25-8 9-14 10-3 27-27 10-3 18-20-9 21-12 11-15 26 2-16-20 24-19 6-3 8-16 1-26 20-32 9-15 11Z"
      />
      <path
        fill="#a04b32"
        d="m432 81-8 23-17 29-16 12-9 15-21 5-15 17-48 15 41-25 11-8 16-2 8-12 11-2 11-12 10-18 11-8Z"
      />
      <path fill="#62342c" d="m443 85-1 29 16 25-3-21 23 36 31 11-17-17-15-8Z" />
      <path fill="#281f23" d="m435 84-7 33-15 19-9 29-24 15 18-6-15 18 28-16 23-23-2-26 11 13Z" />
      <g stroke="#fd9a56" strokeWidth="1.7" fill="none">
        <path d="M433 84V36" />
      </g>
      <path fill="#ff7531" d="M434 37c12-8 21 6 36 0l-5 8 5 8c-15 5-24-9-36-1Z" />
      <g fill="#342329">
        {forest(461, 189, 27, 42, -0.44)}
        <path d="m410 209 150-72v120H410Z" />
      </g>
      <path fill="#211c21" d="m0 138 161 25 90 46 70 9 83 28 156-55v65H0Z" />
      <g fill="#201b20">
        {forest(124, 151, 50, 38, 0.39)}
        {forest(447, 217, 30, 62, -0.48)}
      </g>
      <path fill="#14151b" d="M0 155 158 192 249 216 323 252 411 218 469 212 560 167V256H0Z" />
      <g fill="#14151b">
        {forest(212, 221, 30, 45, 0.38)}
        {forest(404, 243, 41, 68, -0.4)}
        {forest(523, 199, 10, 90, -0.3)}
      </g>
      <path d="M0 0h560v256H0z" filter="url(#grain)" opacity=".095" />
      <path fill="url(#mist)" d="M0 0h560v256H0z" />
    </svg>
  )
}
export default memo(Peak)
