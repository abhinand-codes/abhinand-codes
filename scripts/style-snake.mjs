// Post-processes the SVG produced by Platane/snk so it reads like the native
// GitHub contribution graph: a dark GitHub-style card, no progress bar, and
// eaten squares that fade out instead of snapping off.
// Run: node scripts/style-snake.mjs <file.svg>
import { readFileSync, writeFileSync } from "node:fs";

const file = process.argv[2];
if (!file) {
  console.error("usage: node scripts/style-snake.mjs <file.svg>");
  process.exit(1);
}

let svg = readFileSync(file, "utf8");

const vb = svg.match(/viewBox="(-?[\d.]+) (-?[\d.]+) ([\d.]+) ([\d.]+)"/);
if (!vb || !svg.includes("</style>")) {
  console.error("unexpected snk output: no viewBox or <style> found");
  process.exit(1);
}
const [, x, y, w, oldH] = vb;

// snk adds a colour-usage progress bar under the grid (y=144). The native
// graph has none, so drop it and trim the card to the grid plus a margin.
const H = Math.max(Number(oldH) - 32, 0);
svg = svg.replace(vb[0], `viewBox="${x} ${y} ${w} ${H}"`);
svg = svg.replace(/(<svg[^>]*?)height="[\d.]+"/, `$1height="${H}"`);

// Eaten squares: snk flips them off in 0.02% of the loop (instant). Stretch
// that to ~1.1% (about 0.3s) so each one fades as the snake passes.
const FADE = 1.1;
let faded = 0;
svg = svg.replace(
  /@keyframes (\w+)\{([\d.]+)%\{fill:var\(--c(\d)\)\}([\d.]+)%,100%\{fill:var\(--ce\)\}\}/g,
  (_, name, start, level) => {
    faded++;
    const end = Math.min(Number(start) + FADE, 99.99).toFixed(2);
    return `@keyframes ${name}{${start}%{fill:var(--c${level})}${end}%,100%{fill:var(--ce)}}`;
  },
);

const extraCss =
  ".u{display:none}" +
  ".c{stroke:none;animation-timing-function:ease-out}" +
  ".s{filter:url(#snake-glow)}";

const defs =
  `<defs><filter id="snake-glow" x="-60%" y="-60%" width="220%" height="220%">` +
  `<feGaussianBlur stdDeviation="1.6" result="b"/>` +
  `<feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>` +
  `</filter></defs>`;

const card =
  `<rect x="${Number(x) + 0.5}" y="${Number(y) + 0.5}" width="${Number(w) - 1}" height="${H - 1}" ` +
  `rx="6" fill="#0d1117" stroke="#30363d"/>`;

svg = svg.replace("</style>", `${extraCss}</style>${defs}${card}`);
writeFileSync(file, svg);
console.log(`styled ${file} (${faded} fading cells, height ${oldH} -> ${H})`);
