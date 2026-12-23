// Generates a self-playing arcade Snake card (SVG, pure CSS animation).
// Each run plays a different game: apples spawn at random cells, the snake takes
// a random shortest route to each one and grows.
// Run: node scripts/build-snake.mjs <out.svg>   (SEED=<number> reproduces a game)
import { writeFileSync } from "node:fs";
import { randomInt } from "node:crypto";

const OUT = process.argv[2] ?? "dist/github-snake.svg";

const COLS = 53, ROWS = 7, PITCH = 16;
const TICK = 85; // ms per cell the snake moves
const APPLES = 16; // apples per loop
const START_LEN = 4;
const ENTRY = 5; // cells the head travels off-screen before entering
const MIN_DEPTH = 6, MAX_DEPTH = 26; // how far away a new apple may spawn

/* ------------------------------------------------------------------ rng */
function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const baseSeed = process.env.SEED ? Number(process.env.SEED) : randomInt(1, 2 ** 31);

/* ----------------------------------------------------------- simulation */
const key = (c, r) => `${c},${r}`;
const inGrid = (c, r) => c >= 0 && c < COLS && r >= 0 && r < ROWS;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function simulate(seed) {
  const rnd = mulberry32(seed);
  const ri = (n) => Math.floor(rnd() * n);
  const pick = (arr) => arr[ri(arr.length)];

  const r0 = ri(ROWS);
  const path = [];
  for (let c = -ENTRY; c <= 0; c++) path.push({ c, r: r0 });
  const body = path.slice(-START_LEN).map((p) => ({ ...p }));
  const apples = [];

  // Breadth-first search from the head. A cell the body occupies is free again
  // by the time the head arrives if its distance from the tail is below the step.
  function search() {
    const occ = new Map();
    body.forEach((p, j) => occ.set(key(p.c, p.r), j));
    const head = body.at(-1);
    const depth = new Map([[key(head.c, head.r), 0]]);
    const parents = new Map();
    const queue = [head];
    for (let qi = 0; qi < queue.length; qi++) {
      const cur = queue[qi];
      const d = depth.get(key(cur.c, cur.r));
      for (const [dc, dr] of DIRS) {
        const c = cur.c + dc, r = cur.r + dr;
        if (!inGrid(c, r)) continue;
        const k = key(c, r);
        const j = occ.get(k);
        if (j !== undefined && j >= d + 1) continue;
        if (depth.has(k)) {
          if (depth.get(k) === d + 1) parents.get(k).push(cur);
          continue;
        }
        depth.set(k, d + 1);
        parents.set(k, [cur]);
        queue.push({ c, r });
      }
    }
    return { depth, parents, occ };
  }

  // Pick one of the equally short routes at random.
  function randomRoute(target, { depth, parents }) {
    const cells = [target];
    let cur = target;
    while (depth.get(key(cur.c, cur.r)) > 0) {
      cur = pick(parents.get(key(cur.c, cur.r)));
      cells.push(cur);
    }
    return cells.reverse().slice(1);
  }

  function advance(steps, grow) {
    steps.forEach((p, i) => {
      path.push({ ...p });
      body.push({ ...p });
      if (!(grow && i === steps.length - 1)) body.shift();
    });
  }

  let spawnIndex = 0;
  for (let k = 0; k < APPLES; k++) {
    const s = search();
    const far = [];
    const any = [];
    for (const [kk, d] of s.depth) {
      if (s.occ.has(kk) || d < 2) continue;
      const [c, r] = kk.split(",").map(Number);
      any.push({ c, r });
      if (d >= MIN_DEPTH && d <= MAX_DEPTH) far.push({ c, r });
    }
    const pool = far.length ? far : any;
    if (!pool.length) throw new Error("snake is boxed in");
    const apple = pick(pool);
    advance(randomRoute(apple, s), true);
    apples.push({ c: apple.c, r: apple.r, spawn: spawnIndex, eaten: path.length - 1 });
    spawnIndex = path.length - 1;
  }

  // Leave through the right edge so the loop restarts off-screen.
  const s = search();
  const exits = [];
  for (const [kk] of s.depth) {
    const [c, r] = kk.split(",").map(Number);
    if (c === COLS - 1 && !s.occ.has(kk)) exits.push({ c, r });
  }
  if (!exits.length) throw new Error("no exit reachable");
  advance(randomRoute(pick(exits), s), false);
  const last = path.at(-1);
  const length = body.length;
  for (let c = last.c + 1; c <= COLS + 2; c++) path.push({ c, r: last.r });

  return { path, apples, length };
}

let game = null;
for (let attempt = 0; attempt < 200 && !game; attempt++) {
  try {
    game = simulate(baseSeed + attempt);
  } catch {
    /* retry with the next seed */
  }
}
if (!game) throw new Error("could not simulate a game");

/* -------------------------------------------------------- self-checking */
{
  // Re-play the path and make sure the snake never runs into itself.
  const { path, apples } = game;
  const eatenAt = new Set(apples.map((a) => a.eaten));
  const body = path.slice(0, START_LEN).map((p) => ({ ...p }));
  for (let i = START_LEN; i < path.length; i++) {
    const p = path[i];
    const prev = path[i - 1];
    if (Math.abs(p.c - prev.c) + Math.abs(p.r - prev.r) !== 1) throw new Error(`teleport at ${i}`);
    const grow = eatenAt.has(i);
    const checkAgainst = grow ? body : body.slice(1);
    if (checkAgainst.some((b) => b.c === p.c && b.r === p.r)) throw new Error(`collision at ${i}`);
    body.push({ ...p });
    if (!grow) body.shift();
  }
}

/* ------------------------------------------------------------ rendering */
const HOLD = game.length + 2;
const END = game.path.length - 1 + HOLD; // total ticks in one loop
const DUR = END * TICK;
const pct = (tick) => Math.min(Math.max((tick / END) * 100, 0), 100).toFixed(3);
const px = (c) => c * PITCH;

// Head path keyframes, only where the direction changes.
const { path, apples } = game;
let frames = "";
for (let i = 0; i < path.length; i++) {
  const turn =
    i === 0 ||
    i === path.length - 1 ||
    path[i].c - path[i - 1].c !== path[i + 1].c - path[i].c ||
    path[i].r - path[i - 1].r !== path[i + 1].r - path[i].r;
  if (turn) frames += `${pct(i)}%{transform:translate(${px(path[i].c)}px,${px(path[i].r)}px)}`;
}
frames += `100%{transform:translate(${px(path.at(-1).c)}px,${px(path.at(-1).r)}px)}`;

// Snake segments: every segment follows the head's path, delayed by its index.
const SEGMENTS = START_LEN + APPLES;
const lerp = (a, b, t) => Math.round(a + (b - a) * t);
const hex = (n) => n.toString(16).padStart(2, "0");
const bodyColor = (j) => {
  const t = Math.min(j / (SEGMENTS - 1), 1);
  return `#${hex(lerp(0x67, 0x0e, t))}${hex(lerp(0xe8, 0x74, t))}${hex(lerp(0xf9, 0x90, t))}`;
};

let segCss = "";
let segSvg = "";
for (let j = SEGMENTS - 1; j >= 0; j--) {
  const w = j === 0 ? 14.4 : Math.max(8, 13.2 - j * 0.28);
  const off = (16 - w) / 2;
  if (j < START_LEN) {
    segCss += `.s${j}{animation:mv ${DUR}ms linear infinite both;animation-delay:${j * TICK}ms}`;
  } else {
    const grown = apples[j - START_LEN].eaten;
    segCss +=
      `@keyframes g${j}{0%,${pct(grown)}%{opacity:0}${pct(grown + 0.01)}%,100%{opacity:1}}` +
      `.s${j}{opacity:0;animation:mv ${DUR}ms linear infinite both,g${j} ${DUR}ms linear infinite;animation-delay:${j * TICK}ms,0ms}`;
  }
  segSvg += `<rect class="s s${j}" x="${off.toFixed(2)}" y="${off.toFixed(2)}" width="${w.toFixed(2)}" height="${w.toFixed(2)}" rx="${(w / 2.4).toFixed(2)}" fill="${j === 0 ? "#22d3ee" : bodyColor(j)}"/>`;
}

// Apples: visible from spawn until eaten.
let appleCss = "";
let appleSvg = "";
apples.forEach((a, i) => {
  appleCss +=
    `@keyframes a${i}{0%,${pct(a.spawn)}%{opacity:0}${pct(a.spawn + 0.6)}%,${pct(a.eaten)}%{opacity:1}${pct(a.eaten + 0.8)}%,100%{opacity:0}}` +
    `.a${i}{opacity:0;animation:a${i} ${DUR}ms linear infinite}`;
  appleSvg +=
    `<g class="ap a${i}" transform="translate(${px(a.c)},${px(a.r)})">` +
    `<circle class="pl" cx="8" cy="8.6" r="6.2" fill="#ef4444"/>` +
    `<circle cx="6" cy="6.8" r="1.5" fill="#fecaca" opacity="0.7"/>` +
    `<path d="M8 2.9 q2.6 -2.8 4.8 -0.9 q-2.4 2.6 -4.8 0.9z" fill="#4ade80"/></g>`;
});

// Score: one <text> per value, shown between two eat times.
const eat = apples.map((a) => a.eaten);
const HUD = 44;
const TOP = -32 - HUD;
const BOTTOM = ROWS * PITCH + 16;
const H = BOTTOM - TOP, W = 880, X0 = -16;
const ty = TOP + 27;
const pad = (n) => String(n).padStart(2, "0");
let scoreCss = "";
let scoreSvg = "";
for (let i = 0; i <= APPLES; i++) {
  const a = i === 0 ? 0 : eat[i - 1];
  const b = i === APPLES ? END : eat[i];
  let f;
  if (i === 0) f = `0%,${pct(b)}%{opacity:1}${pct(b + 0.01)}%,100%{opacity:0}`;
  else if (i === APPLES) f = `0%,${pct(a)}%{opacity:0}${pct(a + 0.01)}%,100%{opacity:1}`;
  else f = `0%,${pct(a)}%{opacity:0}${pct(a + 0.01)}%,${pct(b)}%{opacity:1}${pct(b + 0.01)}%,100%{opacity:0}`;
  scoreCss += `@keyframes hs${i}{${f}}.h${i}{opacity:0;animation:hs${i} ${DUR}ms linear infinite}`;
  scoreSvg += `<text class="h${i}" x="${X0 + 262}" y="${ty}" fill="#fde047" font-size="15" letter-spacing="2">${pad(i)}</text>`;
}

let cells = "";
for (let c = 0; c < COLS; c++)
  for (let r = 0; r < ROWS; r++) cells += `<rect class="c" x="${2 + c * PITCH}" y="${2 + r * PITCH}"/>`;

const FONT = `font-family="'Courier New', Consolas, Menlo, monospace" font-weight="700"`;
const card = (extra) =>
  `<rect x="${X0 + 0.75}" y="${TOP + 0.75}" width="${W - 1.5}" height="${H - 1.5}" rx="12" ${extra}/>`;

const css =
  `.c{width:12px;height:12px;rx:5px;ry:5px;fill:#161b2c}` +
  `.s{filter:url(#glow)}.ap{filter:url(#glow)}` +
  `.pl{transform-box:fill-box;transform-origin:center;animation:pulse .9s ease-in-out infinite}` +
  `@keyframes pulse{50%{transform:scale(1.12)}}` +
  `@keyframes mv{${frames}}` +
  segCss +
  appleCss +
  scoreCss;

const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${X0} ${TOP} ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Arcade snake game: a snake chases randomly placed apples and grows">` +
  `<title>Arcade snake game</title><desc>Generated by scripts/build-snake.mjs, seed ${baseSeed}</desc>` +
  `<style>${css}</style>` +
  `<defs>` +
  `<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c1224"/><stop offset="1" stop-color="#070b16"/></linearGradient>` +
  `<linearGradient id="bd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset="0.5" stop-color="#8b5cf6"/><stop offset="1" stop-color="#f472b6"/></linearGradient>` +
  `<pattern id="scan" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="1" fill="#000" opacity="0.28"/></pattern>` +
  `<filter id="glow" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>` +
  `</defs>` +
  card(`fill="url(#bg)" stroke="url(#bd)" stroke-width="1.5"`) +
  `<g ${FONT} font-size="12">` +
  `<text x="${X0 + 18}" y="${ty}" fill="#22d3ee" letter-spacing="3">&#9654; SNAKE.EXE</text>` +
  `<text x="${X0 + 188}" y="${ty}" fill="#94a3b8" letter-spacing="2">SCORE</text>` +
  scoreSvg +
  `<text x="${X0 + 330}" y="${ty}" fill="#94a3b8" letter-spacing="2">HI-SCORE</text>` +
  `<text x="${X0 + 410}" y="${ty}" fill="#22d3ee" font-size="15" letter-spacing="2">${pad(APPLES)}</text>` +
  `<text x="${X0 + W - 18}" y="${ty}" fill="#f472b6" text-anchor="end" font-size="15" letter-spacing="4">&#9829;&#9829;&#9829;</text>` +
  `</g>` +
  `<line x1="${X0 + 14}" y1="${TOP + 38}" x2="${X0 + W - 14}" y2="${TOP + 38}" stroke="#fff" stroke-opacity="0.1"/>` +
  cells +
  appleSvg +
  segSvg +
  card(`fill="url(#scan)" pointer-events="none"`) +
  `</svg>`;

writeFileSync(OUT, svg);
console.log(
  `wrote ${OUT}: seed ${baseSeed}, ${APPLES} apples, ${path.length - 1} moves, loop ${(DUR / 1000).toFixed(1)}s, ${(svg.length / 1024).toFixed(1)} KB`,
);
