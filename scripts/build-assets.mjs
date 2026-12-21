// Generates assets/header.svg, assets/tagline.svg and assets/skills.svg.
// Skill levels live in scripts/skills.json. Run: node scripts/build-assets.mjs
import { readFileSync, writeFileSync } from "node:fs";

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const FONT = "Segoe UI, Helvetica, Arial, sans-serif";
const MONO = "Fira Code, Consolas, Menlo, monospace";

const makeParticles = (areaH, startY, travel = 190) => {
  const glyphs = ["</>", "{ }", "$", "::", "=>", "PHP", "SQL", "API", "[ ]", "&&", "<?php", "git"];
  return glyphs.map((g, i) => {
    let x = 40 + ((i * 83) % 920);
    if (x > 270 && x < 730) x = x < 500 ? x - 240 : x + 240; // keep the centre clear for the text
    const y0 = startY - (i % 3) * 20;
    const dur = 7 + (i % 5) * 1.6;
    const begin = -(i * 0.9);
    const size = 14 + (i % 3) * 3;
    return `<text x="${x}" y="${y0}" font-family="${MONO}" font-size="${size}" fill="#9fd8e8" opacity="0">${esc(g)}
      <animate attributeName="y" values="${y0};${y0 - travel}" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/>
      <animate attributeName="opacity" values="0;0.35;0.35;0" keyTimes="0;0.2;0.8;1" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/>
    </text>`;
  }).join("\n");
};

/* ---------------------------------------------------------------- header */
function header() {
  const W = 1000, H = 280;
  const particles = makeParticles(260, 250);
  const wave = (base, amp, dur, op, fill) => {
    const p = (a) => `M0,${base} C150,${base + a} 350,${base - a} 500,${base} C650,${base + a} 850,${base - a} 1000,${base} L1000,${H} L0,${H} Z`;
    return `<path fill="${fill}" fill-opacity="${op}"><animate attributeName="d" dur="${dur}s" repeatCount="indefinite" values="${p(amp)};${p(-amp)};${p(amp)}"/></path>`;
  };

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Abhinand P P - Software Engineer">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#0F2027"/><stop offset="0.5" stop-color="#203A43"/><stop offset="1" stop-color="#2C5364"/>
  </linearGradient>
  <linearGradient id="shine" gradientUnits="userSpaceOnUse" x1="300" y1="0" x2="700" y2="0" spreadMethod="repeat">
    <stop offset="0" stop-color="#ffffff"/><stop offset="0.5" stop-color="#7fe0ff"/><stop offset="1" stop-color="#ffffff"/>
    <animateTransform attributeName="gradientTransform" type="translate" from="-400 0" to="400 0" dur="5s" repeatCount="indefinite"/>
  </linearGradient>
  <filter id="glow" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <clipPath id="round"><rect width="${W}" height="${H}" rx="18"/></clipPath>
</defs>
<g clip-path="url(#round)">
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <circle cx="860" cy="60" r="150" fill="#7fe0ff" opacity="0.07"><animate attributeName="r" values="140;170;140" dur="8s" repeatCount="indefinite"/></circle>
  <circle cx="120" cy="220" r="120" fill="#9fd8e8" opacity="0.06"><animate attributeName="r" values="110;140;110" dur="9s" repeatCount="indefinite"/></circle>
  ${particles}
  ${wave(215, 22, 7, 0.55, "#2C5364")}
  ${wave(232, 18, 5, 0.65, "#203A43")}
  ${wave(248, 14, 4, 0.9, "#0F2027")}
  <g opacity="0">
    <animate attributeName="opacity" from="0" to="1" dur="1s" begin="0.1s" fill="freeze"/>
    <text x="500" y="108" text-anchor="middle" font-family="${FONT}" font-size="58" font-weight="800" fill="url(#shine)" filter="url(#glow)" letter-spacing="1">Abhinand P P</text>
    <text x="500" y="146" text-anchor="middle" font-family="${FONT}" font-size="20" fill="#bfeaf7">Software Engineer</text>
    <text x="500" y="172" text-anchor="middle" font-family="${FONT}" font-size="15" fill="#8fc7d8" letter-spacing="2">PHP  ·  LARAVEL  ·  VUE  ·  TYPESCRIPT</text>
  </g>
  <g transform="translate(500,206)">
    <rect x="-118" y="-15" width="236" height="30" rx="15" fill="#0b1a20" fill-opacity="0.75" stroke="#34d399" stroke-opacity="0.6"/>
    <circle cx="-92" cy="0" r="5" fill="#34d399"><animate attributeName="opacity" values="1;0.25;1" dur="1.6s" repeatCount="indefinite"/></circle>
    <circle cx="-92" cy="0" r="5" fill="none" stroke="#34d399"><animate attributeName="r" values="5;14" dur="1.6s" repeatCount="indefinite"/><animate attributeName="opacity" values="0.8;0" dur="1.6s" repeatCount="indefinite"/></circle>
    <text x="8" y="5" text-anchor="middle" font-family="${FONT}" font-size="13" fill="#d1fae5">Open to remote &amp; UAE roles</text>
  </g>
</g>
</svg>`;
}

/* --------------------------------------------------------------- tagline */
function tagline() {
  const phrases = [
    "Laravel + PHP backend engineer",
    "Repository + service + policy architecture",
    "Building enterprise GRC & SaaS systems",
    "Shipping small, correct, well-tested code",
  ];
  const CW = 12.4, W = 760, H = 44, n = phrases.length, T = 5; // seconds per phrase
  const dur = n * T;
  const groups = phrases.map((p, i) => {
    const w = p.length * CW, x0 = (W - w) / 2;
    const a = i / n, b = (i + 1) / n, span = b - a;
    const kt = [0, a, a + span * 0.32, a + span * 0.84, b, 1].map((v) => Math.min(1, v));
    const keyTimes = kt.join(";");
    const widths = [0, 0, w, w, 0, 0].join(";");
    const xs = [0, 0, w, w, 0, 0].map((v) => (x0 + v).toFixed(1)).join(";");
    return `<clipPath id="c${i}"><rect x="${x0.toFixed(1)}" y="0" height="${H}" width="0">
      <animate attributeName="width" values="${widths}" keyTimes="${keyTimes}" dur="${dur}s" repeatCount="indefinite"/></rect></clipPath>
    <text x="${x0.toFixed(1)}" y="29" font-family="${MONO}" font-size="20" fill="#7fe0ff" textLength="${w.toFixed(1)}" lengthAdjust="spacing" clip-path="url(#c${i})">${esc(p)}</text>
    <g opacity="0"><animate attributeName="opacity" calcMode="discrete" values="0;1;0" keyTimes="0;${a.toFixed(4)};${b.toFixed(4)}" dur="${dur}s" repeatCount="indefinite"/>
      <rect y="9" width="2.5" height="24" fill="#34d399"><animate attributeName="x" values="${xs}" keyTimes="${keyTimes}" dur="${dur}s" repeatCount="indefinite"/>
      <animate attributeName="opacity" values="1;0;1" dur="0.9s" repeatCount="indefinite"/></rect></g>`;
  }).join("\n");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(phrases.join(". "))}">
${groups}
</svg>`;
}

/* ---------------------------------------------------------------- skills */
const label = (v) => (v >= 85 ? "Expert" : v >= 70 ? "Advanced" : v >= 60 ? "Proficient" : v >= 30 ? "Growing" : "Just starting");
function skills() {
  const cfg = JSON.parse(readFileSync("scripts/skills.json", "utf8"));
  const all = cfg.categories.flatMap((c) => c.skills);
  const rated = cfg.categories.filter((c) => !c.learning).flatMap((c) => c.skills);
  const overall = Math.round(rated.reduce((a, s) => a + s.level, 0) / rated.length);
  const W = 1000, CARD_W = 304, GAP = 20, X0 = 24, ROW = 46, HEAD = 58;
  const COLS = 3, TOP = 78, ROW_GAP = 20;
  const bandRows = [];
  cfg.categories.forEach((c, i) => { const b = Math.floor(i / COLS); bandRows[b] = Math.max(bandRows[b] || 0, c.skills.length); });
  const bandH = bandRows.map((r) => HEAD + r * ROW + 14);
  const bandY = bandH.map((_, b) => TOP + bandH.slice(0, b).reduce((a, h) => a + h + ROW_GAP, 0));
  const H = bandY[bandY.length - 1] + bandH[bandH.length - 1] + 24;
  const BAR_W = CARD_W - 40, R = 24, CIRC = 2 * Math.PI * R;

  const cards = cfg.categories.map((cat, ci) => {
    const band = Math.floor(ci / COLS), x = X0 + (ci % COLS) * (CARD_W + GAP), CARD_H = bandH[band];
    const rowsSvg = cat.skills.map((s, si) => {
      const y = HEAD + si * ROW, begin = (0.3 + ci * 0.25 + si * 0.12).toFixed(2);
      const fillW = (BAR_W * s.level) / 100;
      return `<g transform="translate(20,${y})">
        <text y="12" font-family="${FONT}" font-size="14" font-weight="600" fill="#e6f4f9">${esc(s.name)}</text>
        <text x="${BAR_W}" y="12" text-anchor="end" font-family="${FONT}" font-size="12" fill="#8fc7d8">${s.level}% · <tspan fill="${s.color}" font-weight="700">${label(s.level)}</tspan></text>
        <rect y="20" width="${BAR_W}" height="8" rx="4" fill="#ffffff" fill-opacity="0.08"/>
        <rect y="20" width="0" height="8" rx="4" fill="${s.color}">
          <animate attributeName="width" from="0" to="${fillW.toFixed(1)}" dur="1.1s" begin="${begin}s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines="0.2 0.8 0.2 1"/>
        </rect>
        <circle cy="24" r="6" fill="${s.color}" opacity="0"><animate attributeName="cx" from="0" to="${fillW.toFixed(1)}" dur="1.1s" begin="${begin}s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines="0.2 0.8 0.2 1"/>
          <animate attributeName="opacity" values="0;0.9;0" dur="1.6s" begin="${begin}s" fill="freeze"/></circle>
      </g>`;
    }).join("\n");
    return `<g transform="translate(${x},${bandY[band]})">
      <rect width="${CARD_W}" height="${CARD_H}" rx="14" fill="#ffffff" fill-opacity="0.05" stroke="${cat.learning ? "#F59E0B" : "#9fd8e8"}" stroke-opacity="${cat.learning ? 0.5 : 0.22}" ${cat.learning ? 'stroke-dasharray="6 5"' : ""}/>
      <text x="20" y="36" font-family="${MONO}" font-size="16" fill="#7fe0ff">${esc(cat.icon)}</text>
      <text x="62" y="36" font-family="${FONT}" font-size="18" font-weight="700" fill="#ffffff">${esc(cat.title)}</text>
      <line x1="20" y1="46" x2="${CARD_W - 20}" y2="46" stroke="#9fd8e8" stroke-opacity="0.15"/>
      ${rowsSvg}
    </g>`;
  }).join("\n");

  const offset = (CIRC * (1 - overall / 100)).toFixed(1);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`Skill ratings. Overall ${overall} out of 100. ${all.map((s) => `${s.name} ${s.level}%`).join(", ")}`)}">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0F2027"/><stop offset="0.5" stop-color="#203A43"/><stop offset="1" stop-color="#2C5364"/></linearGradient></defs>
<rect width="${W}" height="${H}" rx="18" fill="url(#bg)"/>
<text x="${X0}" y="40" font-family="${FONT}" font-size="22" font-weight="800" fill="#ffffff">Languages &amp; Skills</text>
<text x="${X0}" y="62" font-family="${FONT}" font-size="13" fill="#8fc7d8">${esc(cfg.overall)} · self-rated, updated with the work</text>
<g transform="translate(${W - X0 - R - 120},38)">
  <circle r="${R}" fill="none" stroke="#ffffff" stroke-opacity="0.1" stroke-width="6"/>
  <circle r="${R}" fill="none" stroke="#34d399" stroke-width="6" stroke-linecap="round" transform="rotate(-90)" stroke-dasharray="${CIRC.toFixed(1)}" stroke-dashoffset="${CIRC.toFixed(1)}">
    <animate attributeName="stroke-dashoffset" from="${CIRC.toFixed(1)}" to="${offset}" dur="1.6s" begin="0.2s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines="0.2 0.8 0.2 1"/></circle>
  <text y="6" text-anchor="middle" font-family="${FONT}" font-size="16" font-weight="800" fill="#ffffff">${overall}</text>
  <text x="${R + 14}" y="-2" font-family="${FONT}" font-size="12" fill="#8fc7d8">OVERALL</text>
  <text x="${R + 14}" y="16" font-family="${FONT}" font-size="14" font-weight="700" fill="#d1fae5">${overall} / 100</text>
</g>
${cards}
</svg>`;
}

/* ---------------------------------------------------------------- footer */
function footer() {
  const W = 1000, H = 150;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Let's build something solid. Contact abhinand.codes@gmail.com">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0F2027"/><stop offset="0.5" stop-color="#203A43"/><stop offset="1" stop-color="#2C5364"/></linearGradient>
  <linearGradient id="shine" gradientUnits="userSpaceOnUse" x1="300" y1="0" x2="700" y2="0" spreadMethod="repeat">
    <stop offset="0" stop-color="#ffffff"/><stop offset="0.5" stop-color="#7fe0ff"/><stop offset="1" stop-color="#ffffff"/>
    <animateTransform attributeName="gradientTransform" type="translate" from="-400 0" to="400 0" dur="5s" repeatCount="indefinite"/>
  </linearGradient>
  <linearGradient id="sweep" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7fe0ff" stop-opacity="0"/><stop offset="0.5" stop-color="#7fe0ff"/><stop offset="1" stop-color="#7fe0ff" stop-opacity="0"/></linearGradient>
  <filter id="glow" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <clipPath id="round"><rect width="${W}" height="${H}" rx="18"/></clipPath>
</defs>
<g clip-path="url(#round)">
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <circle cx="880" cy="40" r="110" fill="#7fe0ff" opacity="0.07"><animate attributeName="r" values="100;130;100" dur="8s" repeatCount="indefinite"/></circle>
  <circle cx="110" cy="130" r="100" fill="#9fd8e8" opacity="0.06"><animate attributeName="r" values="90;115;90" dur="9s" repeatCount="indefinite"/></circle>
  ${makeParticles(H, 140, 130)}
  <text x="500" y="70" text-anchor="middle" font-family="${FONT}" font-size="34" font-weight="800" fill="url(#shine)" filter="url(#glow)" letter-spacing="0.5">Let's build something solid.</text>
  <rect x="380" y="86" width="240" height="2" rx="1" fill="url(#sweep)" opacity="0.8"><animate attributeName="x" values="140;620;140" dur="6s" repeatCount="indefinite"/></rect>
  <text x="500" y="116" text-anchor="middle" font-family="${MONO}" font-size="14" fill="#9fd8e8">abhinand.codes@gmail.com  ·  Kannur, India  ·  Open to remote &amp; UAE roles</text>
</g>
</svg>`;
}

writeFileSync("assets/footer.svg", footer());
writeFileSync("assets/header.svg", header());
writeFileSync("assets/tagline.svg", tagline());
writeFileSync("assets/skills.svg", skills());
console.log("assets written");
