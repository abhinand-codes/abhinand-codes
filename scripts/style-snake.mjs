// Post-processes the SVG produced by Platane/snk into an arcade-style card:
// a HUD with a live score that ticks up as the snake eats, glowing pellets,
// a neon border and scanlines. Run: node scripts/style-snake.mjs <file.svg>
import { readFileSync, writeFileSync } from "node:fs";

const file = process.argv[2];
if (!file) {
  console.error("usage: node scripts/style-snake.mjs <file.svg>");
  process.exit(1);
}

let svg = readFileSync(file, "utf8");

const vb = svg.match(/viewBox="(-?[\d.]+) (-?[\d.]+) ([\d.]+) ([\d.]+)"/);
const dur = svg.match(/animation:none (\d+)ms linear infinite/);
if (!vb || !dur || !svg.includes("</style>")) {
  console.error("unexpected snk output: no viewBox, duration or <style> found");
  process.exit(1);
}
const [, x0, y0, w0, h0] = vb.map(Number);
const DUR = dur[1];

// Layout: snk leaves 32px under the grid for a progress bar we hide; trim it,
// and add a 44px HUD band on top.
const HUD = 44;
const top = y0 - HUD;
const bottom = y0 + h0 - 32;
const H = bottom - top;
const W = w0;
svg = svg.replace(vb[0], `viewBox="${x0} ${top} ${W} ${H}"`);
svg = svg.replace(/(<svg[^>]*?)height="[\d.]+"/, `$1height="${H}"`);

// Every squares that gets eaten has a keyframe at the moment it is eaten.
// Stretch the instant switch-off into a short fade, and remember when each
// one happens so the score can tick up in step.
const FADE = 1.1;
const eatTimes = [];
svg = svg.replace(
  /@keyframes (\w+)\{([\d.]+)%\{fill:var\(--c(\d)\)\}([\d.]+)%,100%\{fill:var\(--ce\)\}\}/g,
  (_, name, start, level) => {
    eatTimes.push(Number(start));
    const end = Math.min(Number(start) + FADE, 99.99).toFixed(2);
    return `@keyframes ${name}{${start}%{fill:var(--c${level})}${end}%,100%{fill:var(--ce)}}`;
  },
);
eatTimes.sort((a, b) => a - b);
const total = eatTimes.length;

const pad = (n) => String(n).padStart(2, "0");
const pct = (n) => Math.min(Math.max(n, 0), 100).toFixed(2);

// One <text> per score value, shown only between two eat times.
let scoreCss = "";
let scoreText = "";
for (let i = 0; i <= total; i++) {
  const a = i === 0 ? 0 : eatTimes[i - 1];
  const b = i === total ? 100 : eatTimes[i];
  let frames;
  if (b - a <= 0.02) frames = "0%,100%{opacity:0}";
  else if (i === 0) frames = `0%,${pct(b)}%{opacity:1}${pct(b + 0.01)}%,100%{opacity:0}`;
  else if (i === total) frames = `0%,${pct(a)}%{opacity:0}${pct(a + 0.01)}%,100%{opacity:1}`;
  else
    frames = `0%,${pct(a)}%{opacity:0}${pct(a + 0.01)}%,${pct(b)}%{opacity:1}${pct(b + 0.01)}%,100%{opacity:0}`;
  scoreCss += `@keyframes hs${i}{${frames}}.h${i}{opacity:0;animation:hs${i} ${DUR}ms linear infinite}`;
  scoreText += `<text class="h${i}" x="${x0 + 262}" y="${top + 27}" fill="#fde047" font-size="15" font-weight="700" letter-spacing="2">${pad(i)}</text>`;
}

const FONT = `font-family="'Courier New', Consolas, Menlo, monospace" font-weight="700"`;

const css =
  ".u{display:none}" +
  ".c{stroke:none;rx:5px;ry:5px;animation-timing-function:ease-out}" +
  '.c:not([class="c"]){filter:url(#pellet)}' +
  ".s{filter:url(#snake-glow)}" +
  scoreCss;

const defs =
  `<defs>` +
  `<linearGradient id="arc-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c1224"/><stop offset="1" stop-color="#070b16"/></linearGradient>` +
  `<linearGradient id="arc-border" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset="0.5" stop-color="#8b5cf6"/><stop offset="1" stop-color="#f472b6"/></linearGradient>` +
  `<pattern id="scan" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="1" fill="#000" opacity="0.28"/></pattern>` +
  `<filter id="snake-glow" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>` +
  `<filter id="pellet" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>` +
  `</defs>`;

const cardRect = (extra) =>
  `<rect x="${x0 + 0.75}" y="${top + 0.75}" width="${W - 1.5}" height="${H - 1.5}" rx="12" ${extra}/>`;

const ty = top + 27;
const hud =
  cardRect(`fill="url(#arc-bg)" stroke="url(#arc-border)" stroke-width="1.5"`) +
  `<g ${FONT} font-size="12">` +
  `<text x="${x0 + 18}" y="${ty}" fill="#22d3ee" letter-spacing="3">&#9654; SNAKE.EXE</text>` +
  `<text x="${x0 + 188}" y="${ty}" fill="#94a3b8" letter-spacing="2">SCORE</text>` +
  scoreText +
  `<text x="${x0 + 330}" y="${ty}" fill="#94a3b8" letter-spacing="2">HI-SCORE</text>` +
  `<text x="${x0 + 410}" y="${ty}" fill="#22d3ee" font-size="15" letter-spacing="2">${pad(total)}</text>` +
  `<text x="${x0 + W - 18}" y="${ty}" fill="#f472b6" text-anchor="end" font-size="15" letter-spacing="4">&#9829;&#9829;&#9829;</text>` +
  `</g>` +
  `<line x1="${x0 + 14}" y1="${top + 38}" x2="${x0 + W - 14}" y2="${top + 38}" stroke="#ffffff" stroke-opacity="0.1"/>`;

const overlay = cardRect(`fill="url(#scan)" pointer-events="none"`);

svg = svg.replace("</style>", `${css}</style>${defs}${hud}`);
svg = svg.replace(/<\/svg>\s*$/, `${overlay}</svg>`);
writeFileSync(file, svg);
console.log(`styled ${file}: ${total} pellets, ${DUR}ms loop, ${W}x${H}`);
