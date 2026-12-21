// Generates assets/stats.svg from the GitHub GraphQL API (run by .github/workflows/stats.yml)
import { writeFileSync } from "node:fs";

const login = "abhinand-codes";
const query = `query($login:String!){user(login:$login){
  followers{totalCount}
  repositories(ownerAffiliations:OWNER,isFork:false,first:100,privacy:PUBLIC){totalCount nodes{stargazerCount languages(first:5,orderBy:{field:SIZE,direction:DESC}){edges{size node{name color}}}}}
  contributionsCollection{totalCommitContributions restrictedContributionsCount contributionCalendar{totalContributions}}
}}`;
const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { Authorization: `bearer ${process.env.GITHUB_TOKEN}`, "Content-Type": "application/json" },
  body: JSON.stringify({ query, variables: { login } }),
});
const { data, errors } = await res.json();
if (errors) throw new Error(JSON.stringify(errors));
const u = data.user;

const stars = u.repositories.nodes.reduce((a, r) => a + r.stargazerCount, 0);
const langs = {};
for (const r of u.repositories.nodes)
  for (const e of r.languages.edges)
    (langs[e.node.name] ??= { size: 0, color: e.node.color || "#9fd8e8" }).size += e.size;
const total = Object.values(langs).reduce((a, l) => a + l.size, 0) || 1;
const top = Object.entries(langs).sort((a, b) => b[1].size - a[1].size).slice(0, 5);

const stats = [
  ["Public repos", u.repositories.totalCount],
  ["Contributions (12 mo)", u.contributionsCollection.contributionCalendar.totalContributions],
  ["Commits (12 mo)", u.contributionsCollection.totalCommitContributions + u.contributionsCollection.restrictedContributionsCount],
  ["Stars earned", stars],
];

let x = 0;
const bar = top.map(([, l]) => { const w = (l.size / total) * 880; const s = `<rect x="${x}" y="0" width="${w.toFixed(1)}" height="10" fill="${l.color}"/>`; x += w; return s; }).join("");
const legend = top.map(([n, l], i) =>
  `<g transform="translate(${i * 176},34)"><circle cx="5" cy="-4" r="5" fill="${l.color}"/><text x="16" y="0" class="s">${n} ${(l.size / total * 100).toFixed(1)}%</text></g>`).join("");
const tiles = stats.map(([k, v], i) =>
  `<g transform="translate(${i * 220},0)"><rect width="200" height="74" rx="10" fill="#ffffff" fill-opacity="0.06" stroke="#9fd8e8" stroke-opacity="0.25"/><text x="100" y="38" text-anchor="middle" class="n">${v}</text><text x="100" y="58" text-anchor="middle" class="s">${k}</text></g>`).join("");

writeFileSync("assets/stats.svg", `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="230" viewBox="0 0 1000 230" font-family="Segoe UI, Helvetica, Arial, sans-serif">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0F2027"/><stop offset="0.5" stop-color="#203A43"/><stop offset="1" stop-color="#2C5364"/></linearGradient>
<style>.n{font-size:26px;font-weight:700;fill:#fff}.s{font-size:13px;fill:#9fd8e8}.t{font-size:15px;font-weight:600;fill:#fff}</style></defs>
<rect width="1000" height="230" rx="16" fill="url(#bg)"/>
<text x="40" y="38" class="t">GitHub at a glance</text>
<g transform="translate(40,56)">${tiles}</g>
<text x="40" y="170" class="t">Top languages</text>
<g transform="translate(60,184)"><clipPath id="c"><rect width="880" height="10" rx="5"/></clipPath><g clip-path="url(#c)">${bar}</g>${legend}</g>
</svg>`);
