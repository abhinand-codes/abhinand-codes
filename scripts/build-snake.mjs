// Generates a self-playing arcade Snake card (SVG, pure CSS animation).
// Each LEVEL scatters a fresh set of differently coloured apples at random
// cells; the snake chases them down one by one along random shortest routes.
// When the board is clear the next level drops new apples somewhere else.
// Every run of this script plays a different game.
// Run: node scripts/build-snake.mjs <out.svg>   (SEED=<number> reproduces a game)
import { writeFileSync } from "node:fs";
import { randomInt } from "node:crypto";

const OUT = process.argv[2] ?? "dist/github-snake.svg";

const COLS = 53, ROWS = 7, PITCH = 16;
const TICK = 87.5; // ms per cell the snake moves (20% slower than the original 70ms)
const LEVELS = 3; // rounds of apples per loop
const PER_LEVEL = 10; // apples on the board at the start of each level
const START_LEN = 4;
const MAX_LEN = 16; // the snake stops growing here
const ENTRY = 5; // cells the head travels off-screen before entering
const MIN_SPACING = 3; // apples start at least this far apart
const PALETTE = ["#ef4444", "#fde047", "#fb923c", "#f472b6", "#c084fc", "#38bdf8"];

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
  const apples = []; // every apple of the loop
  let remaining = []; // apples currently on the board
  const levels = [];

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

  // Move along a route; any apple on the way gets eaten, and the snake grows
  // for each one until it reaches its maximum length.
  function advance(steps) {
    for (const p of steps) {
      path.push({ ...p });
      const hit = remaining.findIndex((a) => a.c === p.c && a.r === p.r);
      const grow = hit !== -1 && body.length < MAX_LEN;
      body.push({ ...p });
      if (!grow) body.shift();
      if (hit !== -1) {
        const apple = remaining.splice(hit, 1)[0];
        apple.eaten = path.length - 1;
        apple.grew = grow;
      }
    }
  }

  function scatter(spawnTick) {
    const taken = new Set(body.map((p) => key(p.c, p.r)));
    const placed = [];
    for (let attempt = 0; placed.length < PER_LEVEL && attempt < 4000; attempt++) {
      const c = ri(COLS), r = ri(ROWS);
      if (taken.has(key(c, r))) continue;
      const spacing = attempt < 2000 ? MIN_SPACING : 1;
      if (placed.some((a) => Math.abs(a.c - c) + Math.abs(a.r - r) < spacing)) continue;
      taken.add(key(c, r));
      placed.push({ c, r, color: pick(PALETTE), spawn: spawnTick, eaten: -1, grew: false });
    }
    if (placed.length < PER_LEVEL) throw new Error("could not place apples");
    return placed;
  }

  let levelStart = 0;
  for (let level = 0; level < LEVELS; level++) {
    remaining = scatter(levelStart);
    apples.push(...remaining);
    while (remaining.length) {
      const s = search();
      const reachable = remaining
        .filter((a) => s.depth.has(key(a.c, a.r)))
        .sort((a, b) => s.depth.get(key(a.c, a.r)) - s.depth.get(key(b.c, b.r)));
      if (!reachable.length) throw new Error("apples are out of reach");
      const target = pick(reachable.slice(0, 3));
      advance(randomRoute(target, s));
    }
    levels.push({ start: levelStart, end: path.length - 1 });
    levelStart = path.length - 1;
  }

  // Leave through the right edge so the loop restarts off-screen.
  const s = search();
  const exits = [];
  for (const [kk] of s.depth) {
    const [c, r] = kk.split(",").map(Number);
    if (c === COLS - 1 && !s.occ.has(kk)) exits.push({ c, r });
  }
  if (!exits.length) throw new Error("no exit reachable");
  advance(randomRoute(pick(exits), s));
  const last = path.at(-1);
  const length = body.length;
  for (let c = last.c + 1; c <= COLS + 2; c++) path.push({ c, r: last.r });

  // Re-play the path and make sure the snake never runs into itself.
  const grewAt = new Set(apples.filter((a) => a.grew).map((a) => a.eaten));
  const replay = path.slice(0, START_LEN).map((p) => ({ ...p }));
  for (let i = START_LEN; i < path.length; i++) {
    const p = path[i], prev = path[i - 1];
    if (Math.abs(p.c - prev.c) + Math.abs(p.r - prev.r) !== 1) throw new Error(`teleport at ${i}`);
    const grow = grewAt.has(i);
    if ((grow ? replay : replay.slice(1)).some((b) => b.c === p.c && b.r === p.r))
      throw new Error(`collision at ${i}`);
    replay.push({ ...p });
    if (!grow) replay.shift();
  }

  return { path, apples, levels, length };
}

let game = null;
for (let attempt = 0; attempt < 300 && !game; attempt++) {
  try {
    game = simulate(baseSeed + attempt);
  } catch {
    /* retry with the next seed */
  }
}
if (!game) throw new Error("could not simulate a game");

/* ------------------------------------------------------------ rendering */
const { path, apples, levels } = game;
const TOTAL = apples.length;
const HOLD = game.length + 2;
const END = path.length - 1 + HOLD; // total ticks in one loop
const DUR = END * TICK;
const pct = (tick) => Math.min(Math.max((tick / END) * 100, 0), 100).toFixed(3);
const px = (c) => c * PITCH;
const pad = (n) => String(n).padStart(2, "0");

// Head path keyframes, only where the direction changes.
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
const growTicks = apples.filter((a) => a.grew).map((a) => a.eaten).sort((a, b) => a - b);
const lerp = (a, b, t) => Math.round(a + (b - a) * t);
const hex = (n) => n.toString(16).padStart(2, "0");
const bodyColor = (j) => {
  const t = Math.min(j / (MAX_LEN - 1), 1);
  return `#${hex(lerp(0x67, 0x0e, t))}${hex(lerp(0xe8, 0x74, t))}${hex(lerp(0xf9, 0x90, t))}`;
};

let segCss = "";
let segSvg = "";
for (let j = MAX_LEN - 1; j >= 0; j--) {
  const w = j === 0 ? 14.4 : Math.max(8, 13.2 - j * 0.3);
  const off = (16 - w) / 2;
  if (j < START_LEN) {
    segCss += `.s${j}{animation:mv ${DUR}ms linear infinite both;animation-delay:${j * TICK}ms}`;
  } else {
    const grown = growTicks[j - START_LEN];
    segCss +=
      `@keyframes g${j}{0%,${pct(grown)}%{opacity:0}${pct(grown + 0.01)}%,100%{opacity:1}}` +
      `.s${j}{opacity:0;animation:mv ${DUR}ms linear infinite both,g${j} ${DUR}ms linear infinite;animation-delay:${j * TICK}ms,0ms}`;
  }
  segSvg += `<rect class="s s${j}${j === 0 ? " hf" : ""}" x="${off.toFixed(2)}" y="${off.toFixed(2)}" width="${w.toFixed(2)}" height="${w.toFixed(2)}" rx="${(w / 2.4).toFixed(2)}" fill="${j === 0 ? "#22d3ee" : bodyColor(j)}"/>`;
}

// Apples: all of a level's apples appear together and vanish as they are eaten.
let appleCss = "";
let appleSvg = "";
let fxSvg = "";
let delayCss = ""; // must come after the shared animation shorthands
apples.forEach((a, i) => {
  appleCss +=
    `@keyframes a${i}{0%,${pct(a.spawn)}%{opacity:0}${pct(a.spawn + 0.8)}%,${pct(a.eaten)}%{opacity:1}${pct(a.eaten + 2)}%,100%{opacity:0}}` +
    `.a${i}{opacity:0;animation:a${i} ${DUR}ms linear infinite}`;
  delayCss += `.e${i}>*,.k${i}{animation-delay:${Math.round(a.eaten * TICK)}ms}`;
  appleSvg +=
    `<g class="ap a${i}" transform="translate(${px(a.c)},${px(a.r)})"><g class="pop k${i}">` +
    `<circle class="pl" cx="8" cy="8.6" r="6.2" fill="${a.color}"/>` +
    `<circle cx="6" cy="6.8" r="1.5" fill="#fff" opacity="0.55"/>` +
    `<path d="M8 2.9 q2.6 -2.8 4.8 -0.9 q-2.4 2.6 -4.8 0.9z" fill="#4ade80"/></g></g>`;
  // Eat effect: shockwave ring, a burst of sparks and a "+1" that floats up.
  // It sits above the snake and plays once the head reaches the apple.
  fxSvg +=
    `<g class="e${i}" transform="translate(${px(a.c)},${px(a.r)})" pointer-events="none">` +
    `<circle class="rg" cx="8" cy="8" r="5" fill="none" stroke="${a.color}"/>` +
    [0, 1, 2, 3, 4, 5, 6, 7]
      .map((k) => `<circle class="pt q${k}" cx="8" cy="8" r="${k % 2 ? 1.5 : 2}" fill="${k % 3 === 2 ? "#fff" : a.color}"/>`)
      .join("") +
    `<text class="pp" x="8" y="3" text-anchor="middle" font-size="10" fill="${a.color}" stroke="#070b16" stroke-width="3" paint-order="stroke">+1</text></g>`;
});

// HUD: score and level counters, one <text> per value, shown between two times.
const HUD = 44;
const TOP = -32 - HUD;
const BOTTOM = ROWS * PITCH + 16;
const H = BOTTOM - TOP, W = 880, X0 = -16;
const ty = TOP + 27;

const counter = (name, times, x, fill, fmt) => {
  let css = "";
  let svgText = "";
  for (let i = 0; i <= times.length; i++) {
    const a = i === 0 ? 0 : times[i - 1];
    const b = i === times.length ? END : times[i];
    let f;
    if (b - a <= 0.02) f = "0%,100%{opacity:0}";
    else if (i === 0) f = `0%,${pct(b)}%{opacity:1}${pct(b + 0.01)}%,100%{opacity:0}`;
    else if (i === times.length) f = `0%,${pct(a)}%{opacity:0}${pct(a + 0.01)}%,100%{opacity:1}`;
    else f = `0%,${pct(a)}%{opacity:0}${pct(a + 0.01)}%,${pct(b)}%{opacity:1}${pct(b + 0.01)}%,100%{opacity:0}`;
    // every value but the first pops in with a quick bump
    const anim = i === 0
      ? `animation:${name}${i} ${DUR}ms linear infinite`
      : `animation:${name}${i} ${DUR}ms linear infinite,bump ${DUR}ms linear infinite;animation-delay:0ms,${Math.round(a * TICK)}ms`;
    css += `@keyframes ${name}${i}{${f}}.${name}${i}{opacity:0;transform-box:fill-box;transform-origin:center;${anim}}`;
    svgText += `<text class="${name}${i}" x="${x}" y="${ty}" fill="${fill}" font-size="15" letter-spacing="2">${fmt(i)}</text>`;
  }
  return { css, svg: svgText };
};

const eatTicks = apples.map((a) => a.eaten).sort((a, b) => a - b);
const score = counter("h", eatTicks, X0 + 262, "#fde047", pad);
const levelTimes = levels.slice(0, -1).map((l) => l.end);
const level = counter("lv", levelTimes, X0 + 556, "#c084fc", (i) => String(i + 1));

let cells = "";
for (let c = 0; c < COLS; c++)
  for (let r = 0; r < ROWS; r++) cells += `<rect class="c" x="${2 + c * PITCH}" y="${2 + r * PITCH}"/>`;

// Head flash: the head glows white for a moment each time it eats.
const eats = apples.map((a) => a.eaten).sort((a, b) => a - b);
let hf = "0%{fill:#22d3ee}";
eats.forEach((t, i) => {
  const next = eats[i + 1] ?? Infinity;
  hf += `${pct(t)}%{fill:#22d3ee}${pct(t + 0.3)}%{fill:#ecfeff}`;
  if (next - t > 1.6) hf += `${pct(t + 1.5)}%{fill:#22d3ee}`;
});
hf += "100%{fill:#22d3ee}";

// Shared keyframes for the eat effects (each apple only sets its animation-delay).
const w = (ms) => ((ms / DUR) * 100).toFixed(4);
const EASE = "cubic-bezier(.12,.8,.3,1)";
const sparks = [0, 1, 2, 3, 4, 5, 6, 7]
  .map((k) => {
    const ang = (k * 45 + 22.5) * (Math.PI / 180), dist = k % 2 ? 22 : 14;
    const dx = (Math.cos(ang) * dist).toFixed(1), dy = (Math.sin(ang) * dist).toFixed(1);
    return `@keyframes q${k}{0%{transform:translate(0,0) scale(1);opacity:1;animation-timing-function:${EASE}}${w(560)}%{transform:translate(${dx}px,${dy}px) scale(.15);opacity:0}100%{opacity:0}}.q${k}{animation-name:q${k}}`;
  })
  .join("");
const fx =
  `.pop{transform-box:fill-box;transform-origin:center;animation:popk ${DUR}ms linear infinite}` +
  `@keyframes popk{0%{transform:scale(1);animation-timing-function:ease-out}${w(60)}%{transform:scale(1.5);animation-timing-function:ease-in}${w(170)}%{transform:scale(0)}${w(171)}%,100%{transform:scale(1)}}` +
  `.rg{opacity:0;transform-box:fill-box;transform-origin:center;stroke-width:2;animation:rgk ${DUR}ms linear infinite}` +
  `@keyframes rgk{0%{transform:scale(.4);opacity:.95;stroke-width:2.4;animation-timing-function:${EASE}}${w(620)}%{transform:scale(3.2);opacity:0;stroke-width:.3}100%{opacity:0}}` +
  `.pt{opacity:0;transform-box:fill-box;transform-origin:center;animation-duration:${DUR}ms;animation-iteration-count:infinite;animation-timing-function:linear}` +
  sparks +
  `.pp{opacity:0;transform-box:fill-box;transform-origin:center;font-weight:700;animation:ppk ${DUR}ms linear infinite}` +
  `@keyframes ppk{0%{transform:translateY(6px) scale(.5);opacity:0;animation-timing-function:ease-out}${w(110)}%{transform:translateY(-1px) scale(1.35);opacity:1;animation-timing-function:ease-out}${w(240)}%{transform:translateY(-5px) scale(1);opacity:1;animation-timing-function:ease-in}${w(900)}%{transform:translateY(-17px) scale(.9);opacity:0}100%{opacity:0}}` +
  `@keyframes bump{0%{transform:scale(1.9);animation-timing-function:ease-out}${w(300)}%{transform:scale(1)}100%{transform:scale(1)}}` +
  `.hf{animation:mv ${DUR}ms linear infinite both,hf ${DUR}ms linear infinite}@keyframes hf{${hf}}` +
  `.lc{opacity:0;transform-box:fill-box;transform-origin:center;animation:lck ${DUR}ms linear infinite}` +
  `@keyframes lck{0%{opacity:0;transform:scale(.6);animation-timing-function:${EASE}}${w(220)}%{opacity:1;transform:scale(1)}${w(1100)}%{opacity:1;transform:scale(1.04)}${w(1400)}%{opacity:0;transform:scale(1.2)}100%{opacity:0}}`;

// "LEVEL CLEAR" banner at the end of each round
let banners = "";
levels.forEach((l, i) => {
  const label = i === levels.length - 1 ? "BOARD CLEARED" : "LEVEL CLEAR";
  banners +=
    `<text class="lc" x="${(COLS * PITCH) / 2}" y="${(ROWS * PITCH) / 2 + 6}" text-anchor="middle" font-size="18" letter-spacing="6" fill="#fde047" stroke="#070b16" stroke-width="5" paint-order="stroke" style="animation-delay:${Math.round(l.end * TICK)}ms">${label}</text>`;
});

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
  score.css +
  level.css +
  fx +
  delayCss;

const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${X0} ${TOP} ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Arcade snake game: a snake eats a board of coloured apples, then a new board appears at random positions">` +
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
  score.svg +
  `<text x="${X0 + 330}" y="${ty}" fill="#94a3b8" letter-spacing="2">HI-SCORE</text>` +
  `<text x="${X0 + 410}" y="${ty}" fill="#22d3ee" font-size="15" letter-spacing="2">${pad(TOTAL)}</text>` +
  `<text x="${X0 + 486}" y="${ty}" fill="#94a3b8" letter-spacing="2">LEVEL</text>` +
  level.svg +
  `<text x="${X0 + W - 18}" y="${ty}" fill="#f472b6" text-anchor="end" font-size="15" letter-spacing="4">&#9829;&#9829;&#9829;</text>` +
  `</g>` +
  `<line x1="${X0 + 14}" y1="${TOP + 38}" x2="${X0 + W - 14}" y2="${TOP + 38}" stroke="#fff" stroke-opacity="0.1"/>` +
  cells +
  appleSvg +
  segSvg +
  fxSvg +
  banners +
  card(`fill="url(#scan)" pointer-events="none"`) +
  `</svg>`;

writeFileSync(OUT, svg);
console.log(
  `wrote ${OUT}: seed ${baseSeed}, ${LEVELS} levels x ${PER_LEVEL} apples, ${path.length - 1} moves, loop ${(DUR / 1000).toFixed(1)}s, ${(svg.length / 1024).toFixed(1)} KB`,
);
