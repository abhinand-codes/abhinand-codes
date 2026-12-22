// Post-processes the SVG produced by Platane/snk so the snake card matches the
// header and skills cards: the same deep-teal gradient, a soft glow on the
// snake, and rounded corners. Run: node scripts/style-snake.mjs <file.svg>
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
const [, x, y, w, h] = vb;

const extraCss =
  ".s{filter:url(#snake-glow)}" +
  ".c{stroke:none}" +
  ".u{opacity:.9}";

const defs =
  `<defs>` +
  `<linearGradient id="snake-bg" x1="0" y1="0" x2="1" y2="1">` +
  `<stop offset="0" stop-color="#0F2027"/><stop offset="0.5" stop-color="#203A43"/><stop offset="1" stop-color="#2C5364"/>` +
  `</linearGradient>` +
  `<filter id="snake-glow" x="-60%" y="-60%" width="220%" height="220%">` +
  `<feGaussianBlur stdDeviation="2.2" result="b"/>` +
  `<feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>` +
  `</filter></defs>`;

const card = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" fill="url(#snake-bg)"/>`;

svg = svg.replace("</style>", `${extraCss}</style>${defs}${card}`);
writeFileSync(file, svg);
console.log(`styled ${file}`);
