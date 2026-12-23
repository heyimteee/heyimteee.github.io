// Static site build: node build.mjs  ->  dist/
// Inputs: site.config.json, data/repos.json (from scripts/fetch.mjs), writing/*.md, assets/.
import { readFile, writeFile, mkdir, readdir, cp, rm } from "node:fs/promises";
import { marked } from "marked";
import { cover } from "./assets/cover.mjs";
import { createViz } from "./assets/viz.mjs";

const root = new URL(".", import.meta.url);
const read = async (p) => readFile(new URL(p, root), "utf8");
const cfg = JSON.parse(await read("site.config.json"));
const data = JSON.parse(await read("data/repos.json"));
const mark = JSON.parse(await read("data/mark.json"));
const css = await read("assets/site.css");
const js = await read("assets/site.js");
const coverSrc = (await read("assets/cover.mjs")).replace(/^export /m, "");
const DRAFTS = process.env.BUILD_DRAFTS === "1";
const NOW = new Date();
const SITE = cfg.site.url;

/* ---------------- helpers ---------------- */
const esc = (s = "") => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const LANG = { TypeScript: "#3178c6", JavaScript: "#f1e05a", Rust: "#dea584", Go: "#00add8", Dart: "#00b4ab", Kotlin: "#a97bff", Python: "#4b8bbe", HTML: "#e34c26", CSS: "#8f5bd6", PHP: "#7a86b8", "C++": "#f34b7d", C: "#9aa0a6", Java: "#b07219", Shell: "#89e051", Ruby: "#cc342d", Assembly: "#a07b54", Makefile: "#5fa04e", Blade: "#f7523f", Lua: "#5b6cff", Swift: "#f05138" };
const lc = (l) => LANG[l] || "#8a8a8a";
const fmtDate = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const iso = (d) => new Date(d).toISOString().slice(0, 10);
function ago(d) {
  const days = Math.floor((NOW - new Date(d)) / 864e5);
  if (days < 1) return "today"; if (days < 2) return "yesterday"; if (days < 30) return `${days} days ago`;
  const m = Math.floor(days / 30.4); if (m < 12) return `${m} month${m > 1 ? "s" : ""} ago`;
  const y = Math.floor(days / 365); return `${y} year${y > 1 ? "s" : ""} ago`;
}
const I = {
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14m0 0-6-6m6 6 6-6"/></svg>',
  right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14m0 0-6-6m6 6-6 6"/></svg>',
  left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5m0 0 6-6m-6 6 6 6"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.77L17.75 3Zm-1.08 16.17h1.7L7.4 4.74H5.58l11.09 14.43Z"/></svg>',
  linkedin: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.75h4V21H3V9.75Zm6.5 0h3.8v1.6h.06c.53-1 1.83-2.05 3.77-2.05 4.03 0 4.77 2.65 4.77 6.1V21h-4v-4.98c0-1.19-.02-2.72-1.66-2.72-1.66 0-1.91 1.3-1.91 2.63V21h-4V9.75Z"/></svg>',
  github: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.9 1.52 2.34 1.08 2.91.83.09-.65.35-1.08.63-1.33-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02A9.56 9.56 0 0 1 12 6.84c.85 0 1.71.11 2.51.34 1.91-1.3 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2Z"/></svg>',
  mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/></svg>',
  pulse: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h4l3-8 4 16 3-8h4"/></svg>',
  rss: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 11a8 8 0 0 1 8 8M5 5a14 14 0 0 1 14 14"/><circle cx="6" cy="18" r="1.5" fill="currentColor"/></svg>',
};
const wave = (t) => `<span class="wv" aria-label="${esc(t)}">${[...t].map((c, i) => `<span aria-hidden="true" style="--i:${i}">${esc(c)}</span>`).join("")}</span>`;
const markSvg = (size = 30, cls = "") => `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 120 120" aria-hidden="true"><g fill="none" stroke-linecap="round" stroke-width="8.5"><path d="${mark.rings.join(" ")}" stroke="#f4f1ea"/><path d="${mark.bar}" stroke="#ff5a36"/></g></svg>`;
const bigMark = () => `<svg viewBox="-6 -6 132 132" role="img" aria-label="The heyimteee mark: three nested open rings with a beam">
  <circle class="orbit" cx="55" cy="60" r="50"/>
  ${mark.rings.map((d, i) => `<g class="r"><path class="ring" pathLength="1" style="--d:${i}" stroke-width="8.5" d="${d}"/></g>`).join("")}
  <g class="r"><path class="beam" pathLength="1" stroke-width="8.5" d="${mark.bar}"/></g>
</svg>`;

/* ---------------- projects ---------------- */
const CATW = { Apps: 1.2, AI: 1.2, Tools: 1.0, Systems: 1.1, Data: 0.8, Web: 0.6, Mobile: 0.5 };
const projects = data.repos
  .filter((r) => !cfg.hide.includes(r.name))
  .map((r) => {
    const c = cfg.projects[r.name] || {};
    const days = (NOW - new Date(r.pushed)) / 864e5;
    let score = 4 * Math.log2(1 + r.stars) + 3 * Math.log2(1 + r.forks) + 3 * Math.exp(-days / 240)
      + Math.min(2, Math.log10(1 + r.size) / 2.5) + (r.homepage ? 1 : 0) + (r.description || c.blurb ? 0.3 : 0)
      + (CATW[c.category] ?? 0.6) - (c.coursework ? 2.5 : 0);
    const pin = cfg.pinned.indexOf(r.name);
    return { ...r, ...c, release: r.release, title: c.title || r.name, blurb: c.blurb || r.description || "", category: c.category || "Tools", score, pin };
  })
  .sort((a, b) => (a.pin >= 0 || b.pin >= 0) ? ((a.pin < 0 ? 1e9 : a.pin) - (b.pin < 0 ? 1e9 : b.pin)) : (b.score - a.score) || (new Date(b.pushed) - new Date(a.pushed)));
projects.forEach((p, i) => (p.rank = i + 1));
const featured = projects.slice(0, cfg.featured);
const langs = new Set(projects.map((p) => p.language).filter(Boolean));
const since = Math.min(...projects.map((p) => new Date(p.created).getFullYear()));
const npmMonthly = Object.entries(data.npm || {}).filter(([k]) => !k.includes("@")).reduce((a, [, v]) => a + v, 0);
const pad2 = (n) => String(n).padStart(2, "0");

/* ---------------- writing ---------------- */
function frontMatter(src) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n?/); if (!m) return [{}, src];
  const meta = {};
  for (const line of m[1].split("\n")) {
    const k = line.match(/^(\w+):\s*(.*)$/); if (!k) continue;
    let v = k[2].trim();
    if (/^\[.*\]$/.test(v)) v = v.slice(1, -1).split(",").map((x) => x.trim().replace(/^["']|["']$/g, "")).filter(Boolean);
    else if (v === "true" || v === "false") v = v === "true";
    else v = v.replace(/^["']|["']$/g, "");
    meta[k[1]] = v;
  }
  return [meta, src.slice(m[0].length)];
}
const slugify = (s) => s.toLowerCase().replace(/<[^>]+>/g, "").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-");
const viz = createViz((t) => marked.parseInline(t));
marked.use({ gfm: true, renderer: {
  code({ text, lang }) { if (viz.has(lang)) return viz.render(lang, text); return `<pre><code${lang ? ` class="language-${esc(lang)}"` : ""}>${esc(text)}</code></pre>\n`; },
  heading({ tokens, depth }) { const text = this.parser.parseInline(tokens); const id = slugify(text); return depth === 1 ? `<h2 id="${id}">${text}</h2>` : `<h${depth} id="${id}">${text}<a class="anchor" href="#${id}" aria-label="Link to this section">#</a></h${depth}>`; },
  link({ href, title, tokens }) { const text = this.parser.parseInline(tokens); const ext = /^https?:/.test(href) && !href.startsWith(SITE); return `<a href="${esc(href)}"${title ? ` title="${esc(title)}"` : ""}${ext ? ' rel="noopener"' : ""}>${text}</a>`; },
  image({ href, title, text }) { return `<img src="${esc(href)}" alt="${esc(text)}" loading="lazy" decoding="async"${title ? ` title="${esc(title)}"` : ""}>`; },
} });
const posts = [];
for (const f of (await readdir(new URL("writing/", root))).filter((f) => f.endsWith(".md") && f.toLowerCase() !== "readme.md")) {
  const [meta, body] = frontMatter(await read("writing/" + f));
  if (meta.draft && !DRAFTS) continue;
  const date = meta.date || f.slice(0, 10);
  const slug = meta.slug || f.replace(/\.md$/, "").replace(/^\d{4}-\d{2}-\d{2}-/, "");
  const words = body.replace(/```[\s\S]*?```/g, "").split(/\s+/).filter(Boolean).length;
  posts.push({ ...meta, date, slug, html: (viz.reset(), marked.parse(body)), minutes: Math.max(1, Math.round(words / 220)), url: `/writing/${slug}/` });
}
posts.sort((a, b) => new Date(b.date) - new Date(a.date));

/* ---------------- layout ---------------- */
function layout({ title, description, path, body, jsonld, nav = "", ogType = "website", extraHead = "", script = true, image = "/assets/img/og.png" }) {
  const url = SITE + path;
  return `<!doctype html>
<html lang="${cfg.site.locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#0b0b0c">
${cfg.site.googleVerification && path === "/" ? `<meta name="google-site-verification" content="${esc(cfg.site.googleVerification)}">\n` : ""}
<meta name="author" content="${esc(cfg.profile.name)}">
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="${esc(cfg.site.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}${image}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@${esc(cfg.profile.handle)}">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/assets/img/icon-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="alternate" type="application/rss+xml" title="${esc(cfg.site.name)} writing" href="/feed.xml">
<link rel="preload" href="/assets/fonts/InterVariable.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/InterDisplay-Bold.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/InstrumentSerif-Italic.woff2" as="font" type="font/woff2" crossorigin>
${extraHead}<script>document.documentElement.classList.add("js")</script>
<style>${css}</style>
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld)}</script>` : ""}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="nav"><div class="wrap">
  <a class="brand" href="/" aria-label="${esc(cfg.site.name)} home">${markSvg(30)}<span>${esc(cfg.site.name)}</span></a>
  <ul>
    <li><a href="/#work"${nav === "work" ? ' aria-current="page"' : ""}>Work</a></li>
    <li><a href="/writing/"${nav === "writing" ? ' aria-current="page"' : ""}>Writing</a></li>
    <li><a href="/#contact">Contact</a></li>
  </ul>
</div></header>
<main id="main">
${body}
</main>
<footer><div class="wrap">
  <a class="brand" href="/">${markSvg(22)}<span>${esc(cfg.site.name)}</span></a>
  <span>© ${NOW.getFullYear()} ${esc(cfg.profile.name)}. Hand-built with HTML, CSS and a little JavaScript. No trackers.</span>
  <span class="psst" aria-hidden="true">psst, type <kbd>h</kbd><kbd>e</kbd><kbd>y</kbd></span>
  <nav aria-label="Footer"><a href="/writing/">Writing</a><a href="/feed.xml">RSS</a><a href="https://github.com/${esc(cfg.profile.github)}">GitHub</a></nav>
</div></footer>
${script ? `<script>const MARK=${JSON.stringify({ rings: mark.rings, bar: mark.bar })};
${js}</script>` : ""}
</body>
</html>
`;
}

/* ---------------- illustrations ---------------- */
const illusClark = `<svg class="illus" viewBox="0 0 460 300" aria-hidden="true" font-family="Inter, sans-serif">
<defs><style>.fl{stroke-dasharray:4 8;animation:flow 1.6s linear infinite}@keyframes flow{to{stroke-dashoffset:-24}}@media (prefers-reduced-motion:reduce){.fl{animation:none}}</style></defs>
<g font-size="13" fill="#f4f1ea">
${[["WhatsApp", 70, "#25d366"], ["iMessage", 150, "#34aadc"], ["Web chat", 230, "#b4aea4"]].map(([t, y, c]) => `<rect x="10" y="${y - 20}" width="118" height="40" rx="12" fill="#1b1b1e" stroke="rgba(244,241,234,.12)"/><circle cx="32" cy="${y}" r="5" fill="${c}"/><text x="46" y="${y + 4.5}">${t}</text><path class="fl" d="M128 ${y}C170 ${y} 170 150 205 150" fill="none" stroke="${c}" stroke-opacity=".7" stroke-width="2"/>`).join("")}
<rect x="205" y="112" width="112" height="76" rx="18" fill="#232326" stroke="rgba(255,90,54,.5)"/>
<circle cx="232" cy="150" r="11" fill="none" stroke="#ff5a36" stroke-width="3"/><path d="M232 150h16" stroke="#ff5a36" stroke-width="3" stroke-linecap="round"/>
<text x="254" y="146" font-weight="700" font-size="15">Clark</text><text x="254" y="164" font-size="11.5" fill="#7f7a71">butler</text>
<path class="fl" d="M317 150H352" stroke="#f4f1ea" stroke-opacity=".5" stroke-width="2"/>
<rect x="352" y="128" width="98" height="44" rx="12" fill="#1b1b1e" stroke="rgba(244,241,234,.12)"/><text x="372" y="155">Ollama</text>
<rect x="262" y="34" width="188" height="48" rx="16" fill="#f4f1ea"/><text x="278" y="55" fill="#0b0b0c" font-size="12.5" font-weight="600">Dinner moved to 7.</text><text x="278" y="71" fill="#0b0b0c" font-size="12.5">I'll remind you at 6:30.</text>
<rect x="250" y="226" width="200" height="40" rx="12" fill="none" stroke="rgba(244,241,234,.12)" stroke-dasharray="3 5"/><text x="266" y="250" fill="#7f7a71" font-size="12">SQLite history, on your hardware</text>
</g></svg>`;
const illusStage = `<svg class="illus" viewBox="0 0 460 300" aria-hidden="true" font-family="Inter, sans-serif">
${[["Bare", 0, "#7f7a71"], ["Twin", 1, "#b4aea4"], ["Shadow", 2, "#ff5a36"]].map(([t, i, c]) => { const x = 20 + i * 36, y = 20 + i * 30; return `<g><rect x="${x}" y="${y}" width="300" height="180" rx="14" fill="#1a1a1d" stroke="rgba(244,241,234,${0.1 + i * 0.05})"/><circle cx="${x + 18}" cy="${y + 17}" r="4" fill="#ff5f57" opacity=".8"/><circle cx="${x + 32}" cy="${y + 17}" r="4" fill="#febc2e" opacity=".8"/><circle cx="${x + 46}" cy="${y + 17}" r="4" fill="#28c840" opacity=".8"/><text x="${x + 278}" y="${y + 21}" text-anchor="end" font-size="12" font-weight="600" fill="${c}">${t} session</text><path d="M${x} ${y + 34}h300" stroke="rgba(244,241,234,.08)"/></g>`; }).join("")}
<g font-family="ui-monospace, Menlo, monospace" font-size="12.5"><text x="110" y="122" fill="#7f7a71">$ stage run checkout.stage</text><text x="110" y="146" fill="#f4f1ea">▸ launch app in Shadow</text><text x="110" y="168" fill="#f4f1ea">▸ click "Pay", expect receipt</text><text x="110" y="190" fill="#8fd19e">✓ 12 steps · evidence saved</text></g>
<rect x="290" y="226" width="160" height="44" rx="14" fill="#f4f1ea"/><text x="370" y="253" text-anchor="middle" font-size="13" font-weight="700" fill="#0b0b0c">Desktop untouched</text>
</svg>`;

const illusVera = (() => {
  // fictional quote; the real app holds a company's data
  const qr = [];
  const cell = 5, ox = 38, oy = 226;
  for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) {
    const finder = (x < 3 && y < 3) || (x > 5 && y < 3) || (x < 3 && y > 5);
    const on = finder ? !(x % 6 === 1 && y % 6 === 1) : ((x * 7 + y * 13 + x * y) % 5) < 2;
    if (on) qr.push(`<rect x="${ox + x * cell}" y="${oy + y * cell}" width="${cell - 0.6}" height="${cell - 0.6}" rx="0.8"/>`);
  }
  const items = [["Steel bracket ×40", "18,400,000"], ["Installation, 2 days", "9,600,000"], ["Freight and handling", "2,250,000"]];
  const bars = [44, 58, 51, 66, 72, 61, 78, 70], gh = [6, 7];
  return `<svg class="illus" viewBox="0 0 460 300" aria-hidden="true" font-family="Inter, sans-serif">
<rect x="20" y="16" width="262" height="268" rx="14" fill="#f4f1ea"/>
<g fill="#0b0b0c">
<text x="38" y="44" font-size="10" letter-spacing="1.6" fill="#7f7a71" font-weight="600">QUOTATION</text>
<text x="38" y="63" font-size="16" font-weight="700">Q-2026-0142</text>
<rect x="246" y="34" width="18" height="18" rx="5" fill="#ff5a36"/>
<text x="38" y="84" font-size="11" fill="#7f7a71">To Northwind Supplies · valid 30 days</text>
<path d="M38 96H264" stroke="#0b0b0c" stroke-opacity=".12"/>
${items.map(([t, v], i) => `<text x="38" y="${116 + i * 22}" font-size="12">${t}</text><text x="264" y="${116 + i * 22}" font-size="12" text-anchor="end" font-variant-numeric="tabular-nums">${v}</text>`).join("")}
<path d="M38 172H264" stroke="#0b0b0c" stroke-opacity=".12"/>
<text x="38" y="190" font-size="11.5" fill="#7f7a71">Tax 11%</text><text x="264" y="190" font-size="11.5" text-anchor="end" fill="#7f7a71">3,327,500</text>
<text x="38" y="211" font-size="13" font-weight="700">Total</text><text x="264" y="211" font-size="13" font-weight="700" text-anchor="end">IDR 33,577,500</text>
<g fill="#0b0b0c">${qr.join("")}</g>
<text x="90" y="244" font-size="11" font-weight="700">Signed</text>
<text x="90" y="259" font-size="10.5" fill="#7f7a71">Ed25519 · scan to verify</text>
</g>
<rect x="300" y="38" width="146" height="160" rx="14" fill="#1a1a1d" stroke="rgba(244,241,234,.1)"/>
<text x="316" y="62" font-size="11.5" font-weight="600" fill="#f4f1ea">Margin by month</text>
<text x="316" y="78" font-size="10" fill="#7f7a71">projected, never counted</text>
${bars.map((h, i) => { const x = 316 + i * 15, y = 182 - h; return gh.includes(i) ? `<rect x="${x}" y="${y}" width="10" height="${h}" rx="3" fill="none" stroke="#ff5a36" stroke-opacity=".75" stroke-dasharray="3 3"/>` : `<rect x="${x}" y="${y}" width="10" height="${h}" rx="3" fill="#b4aea4"/>`; }).join("")}
<rect x="300" y="214" width="146" height="40" rx="13" fill="none" stroke="rgba(143,209,158,.45)"/>
<text x="373" y="238" text-anchor="middle" font-size="12" font-weight="600" fill="#8fd19e">✓ Signature valid</text>
</svg>`;
})();

/* ---------------- home ---------------- */
function featuredCard(p, i) {
  const href = p.homepage || p.url;
  const npm = p.metricNpm ? data.npm[p.metricNpm] : null;
  const metric = npm ? `${npm.toLocaleString("en")} npm downloads in the last month${data.npm[p.metricNpm + "@version"] ? ` · v${data.npm[p.metricNpm + "@version"]}` : ""}` : p.metric;
  const rel = p.release ? `<span class="chip">${esc(p.release.tag)}</span>` : "";
  const media = p.image
    ? `<img class="shot" src="/${p.image}" alt="${esc(p.title)} screenshot" loading="lazy" decoding="async" width="1400" height="${p.name === "glance" ? 411 : 800}">`
    : p.name === "clark" ? illusClark : p.name === "stage" ? illusStage : p.name === "vera-app" ? illusVera : "";
  return `<article class="proj rv" data-cursor="${p.homepage ? "visit" : "source"}">
  <div class="media"><div class="art">${cover(p.name, lc(p.language), 800, 520, "#101012")}</div>${media}</div>
  <div class="info">
    <div class="top"><span class="rank">${pad2(p.rank)}</span><span>${esc(p.kind || p.category)}</span></div>
    <h3><a href="${esc(href)}">${esc(p.title)}</a></h3>
    <p class="blurb">${esc(p.blurb)}</p>
    ${metric ? `<div class="metric">${I.pulse}<span>${esc(metric)}</span></div>` : ""}
    <div class="chips">${(p.stack || [p.language]).filter(Boolean).map((s) => `<span class="chip">${esc(s)}</span>`).join("")}${rel}</div>
    <div class="links">${p.homepage ? `<a class="pill-link hot" href="${esc(p.homepage)}">Visit site ${I.arrow}</a>` : ""}<a class="pill-link" href="${esc(p.url)}">Source ${I.arrow}</a></div>
  </div>
</article>`;
}
function indexRow(p) {
  const peek = `<b>${esc(p.title)}</b>${esc(p.language || "Mixed")} · updated ${esc(ago(p.pushed))}${p.stars ? ` · ★ ${p.stars}` : ""}${p.homepage ? " · live site" : ""}`;
  return `<li class="row" data-cat="${esc(p.category)}" data-seed="${esc(p.name)}" data-color="${lc(p.language)}" data-peek="${esc(peek)}" style="view-transition-name:r-${slugify(p.name)}">
  <span class="n">${pad2(p.rank)}</span>
  <div class="t"><a href="${esc(p.url)}">${esc(p.title)}</a>${p.homepage ? `<a class="live" href="${esc(p.homepage)}">Live ${I.arrow.replace("<svg", '<svg width="11" height="11"')}</a>` : ""}<p>${esc(p.blurb)}</p></div>
  <span class="lang"><i style="--c:${lc(p.language)}"></i>${esc(p.language || "Mixed")}</span>
  <span class="when">${new Date(p.pushed).getFullYear()}</span>
  <span class="go">${I.arrow}</span>
</li>`;
}
const emailParts = (() => { const [u, h] = cfg.email.split("@"); return { u: u.split("").reverse().join(""), h }; })();
const mailLink = (cls = "", id = "") => `<a ${id ? `id="${id}" ` : ""}class="${cls}" data-u="${esc(emailParts.u)}" data-h="${esc(emailParts.h)}" href="/#contact">${esc(emailParts.u.split("").reverse().join(""))} [at] ${esc(emailParts.h)}</a>`;
const postList = (list) => list.length ? `<ol class="posts">${list.map((p) => `<li class="post rv"><time datetime="${iso(p.date)}">${fmtDate(p.date)}</time><div><h3><a href="${p.url}">${esc(p.title)}</a></h3>${p.summary ? `<p>${esc(p.summary)}</p>` : ""}</div><span class="rt">${p.minutes} min read</span></li>`).join("")}</ol>`
  : `<div class="empty rv">${markSvg(56)}<div><h3>The first article is on its way.</h3><p>Notes on building Glance, native apps and tools. Follow along with <a href="/feed.xml" style="text-decoration:underline;text-underline-offset:3px">RSS</a>.</p></div></div>`;

const cats = ["All", ...cfg.categories.filter((c) => projects.some((p) => p.category === c))];
const count = (c) => c === "All" ? projects.length : projects.filter((p) => p.category === c).length;

const home = layout({
  title: `${cfg.site.name} · ${cfg.profile.name}, software engineer building native apps and developer tools`,
  description: cfg.site.description, path: "/", nav: "",
  jsonld: { "@context": "https://schema.org", "@graph": [
    { "@type": "WebSite", "@id": SITE + "/#website", url: SITE + "/", name: cfg.site.name, alternateName: [cfg.profile.name, "heyimteee.github.io"], publisher: { "@id": SITE + "/#person" } },
    { "@type": "Person", "@id": SITE + "/#person", name: cfg.profile.name, alternateName: cfg.profile.handle, url: SITE + "/", image: SITE + "/assets/img/icon-512.png", jobTitle: "Software engineer", sameAs: cfg.links.map((l) => l.href) },
    { "@type": "ItemList", name: "Selected work", itemListElement: featured.map((p, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "SoftwareSourceCode", name: p.title, description: p.blurb, codeRepository: p.url, programmingLanguage: p.language, ...(p.homepage ? { url: p.homepage } : {}) } })) },
  ] },
  body: `
<section class="hero">
  <div class="glow" aria-hidden="true"></div>
  <div class="wrap">
    <div>
      <h1><span class="ln"><span style="--d:0">Hey, I'm</span></span><span class="ln"><span style="--d:1" class="serif">${wave("teee.")}</span></span></h1>
      <p class="lede fade-in" style="--t:.55s">${esc(cfg.profile.tagline)}</p>
      <div class="actions fade-in" style="--t:.7s">
        <a class="btn solid" href="#work">See my work ${I.down}</a>
        <a class="btn line" href="#contact">Say hey ${I.arrow}</a>
        <span class="sep" aria-hidden="true"></span>
        ${cfg.links.map((l) => `<a class="icon-btn" href="${esc(l.href)}" aria-label="${esc(l.label)}" rel="me noopener">${I[l.id]}</a>`).join("")}
      </div>
    </div>
    <div class="markbox" role="button" tabindex="0" aria-label="Say hey" data-cursor="drag">${bigMark()}<span class="hey" aria-hidden="true">hey!</span></div>
  </div>
</section>

<div class="strip"><div class="wrap">
  <div class="stat rv"><b data-count="${projects.length}">${projects.length}</b><span>public projects</span></div>
  <div class="stat rv" style="--d:1"><b data-count="${langs.size}">${langs.size}</b><span>languages, from Rust to Kotlin</span></div>
  <div class="stat rv" style="--d:2"><b data-count="${npmMonthly}">${npmMonthly.toLocaleString("en")}</b><span>npm downloads last month</span></div>
  <div class="stat rv" style="--d:3"><b>${since}</b><span>shipping since</span></div>
</div></div>

<section class="sec" id="work">
  <div class="wrap">
    <p class="eyebrow rv">Selected work</p>
    <div class="sec-head"><h2 class="rv">Things I've <span class="serif">built</span>.</h2><p class="rv">The projects I'm proudest of, ranked. Everything else is below.</p></div>
    <div class="work">${featured.map(featuredCard).join("")}</div>
  </div>
</section>

<section class="sec" id="projects">
  <div class="wrap">
    <p class="eyebrow rv">Every project</p>
    <div class="sec-head"><h2 class="rv">All of it, <span class="serif">ranked</span>.</h2><p class="rv">From flagship to coursework, re-ranked every day from GitHub.</p></div>
    <div class="filters rv" role="group" aria-label="Filter projects">${cats.map((c, i) => `<button type="button" data-cat="${c}" aria-pressed="${i === 0}">${c}<small>${count(c)}</small></button>`).join("")}</div>
    <ol class="index" data-limit="14">${projects.map(indexRow).join("")}</ol>
    <div class="more" id="more"><button class="btn line" type="button">Show all ${projects.length} projects ${I.down}</button></div>
  </div>
</section>

<section class="sec" id="writing">
  <div class="wrap">
    <p class="eyebrow rv">Writing</p>
    <div class="sec-head"><h2 class="rv">Notes &amp; <span class="serif">essays</span>.</h2><p class="rv"><a class="pill-link" href="/writing/">All writing ${I.arrow}</a></p></div>
    ${postList(posts.slice(0, 3))}
  </div>
</section>

<section class="contact" id="contact">
  <div class="wrap">
    <div class="contact-grid">
      <div>
        <p class="eyebrow rv">Contact</p>
        <h2 class="rv">Say <span class="serif">${wave("hey.")}</span></h2>
        <p class="lede rv">Have a project, a question about something I built, or just want to talk shop? My inbox is open.</p>
        <div class="mail rv">${mailLink("", "email")}<button class="copy" type="button" data-from="#email" aria-label="Copy email address"><span class="lb">Copy</span><span class="ok">Copied</span></button></div>
      </div>
      <figure class="me rv" tabindex="0" data-cursor="hi!">
        <svg class="me-rings" viewBox="0 0 120 120" aria-hidden="true">
          ${[[37, 120], [46, 64]].map(([r, g], i) => { const p = (a) => [60 + r * Math.cos(a * Math.PI / 180), 60 + r * Math.sin(a * Math.PI / 180)].map((v) => v.toFixed(2)).join(" "); return `<g class="mr" style="--i:${i}"><path d="M${p(g)}A${r} ${r} 0 1 1 ${p(359.9)}" /></g>`; }).join("")}
          <g class="mr mb"><path d="M90 60H113"/></g>
        </svg>
        <div class="me-photo"><img src="/assets/img/teee.webp" width="760" height="760" alt="${esc(cfg.profile.name)}, laughing mid-conversation" loading="lazy" decoding="async"></div>
        <span class="hey" aria-hidden="true">that's me!</span>
        <figcaption class="sr">${esc(cfg.profile.name)}</figcaption>
      </figure>
    </div>
    <div class="socials">${cfg.links.map((l, i) => `<a class="social rv" style="--d:${i}" href="${esc(l.href)}" rel="me noopener"><span class="ic">${I[l.id]}</span><span><b>${esc(l.label)}</b><small>${esc(l.handle)}</small></span><span class="arr">${I.arrow}</span></a>`).join("")}</div>
  </div>
</section>
<div class="peek" aria-hidden="true"><div class="pv"></div><div class="pm"></div></div>
<script>${coverSrc}
document.querySelectorAll(".row").forEach((r) => { const t = document.createElement("template"); t.innerHTML = cover(r.dataset.seed, r.dataset.color, 560, 300); r.appendChild(t); });</script>`,
});

/* ---------------- writing pages ---------------- */
const writingIndex = layout({
  title: `Writing · ${cfg.site.name}`, description: `Notes and essays by ${cfg.profile.name} on native apps, developer tools and building software.`, path: "/writing/", nav: "writing",
  body: `<div class="wrap"><div class="page-head"><p class="eyebrow fade-in" style="--t:0s">Writing</p><h1 class="fade-in" style="--t:.05s">Notes &amp; <span class="serif">essays</span>.</h1><p class="fade-in" style="--t:.15s">On native apps, developer tools, and the details that make software feel right.</p></div>
  ${posts.length ? Object.entries(posts.reduce((a, p) => ((a[new Date(p.date).getFullYear()] ||= []).push(p), a), {})).sort((a, b) => b[0] - a[0]).map(([y, list]) => `<p class="year rv">${y}</p>${postList(list)}`).join("") : postList([])}
  <div style="height:100px"></div></div>`,
});
const articlePages = posts.map((p, i) => {
  const newer = posts[i - 1], older = posts[i + 1];
  return [p, layout({
    title: `${p.title} · ${cfg.site.name}`, description: p.summary || p.title, path: p.url, nav: "writing", ogType: "article", ...(p.image ? { image: p.image } : {}),
    jsonld: { "@context": "https://schema.org", "@type": "BlogPosting", headline: p.title, description: p.summary || "", ...(p.image ? { image: SITE + p.image } : {}), datePublished: iso(p.date), ...(p.updated ? { dateModified: iso(p.updated) } : {}), author: { "@type": "Person", name: cfg.profile.name, url: SITE + "/" }, mainEntityOfPage: SITE + p.url, publisher: { "@id": SITE + "/#person" } },
    body: `<div class="progress" aria-hidden="true"></div>
<article class="article">
  <a class="back" href="/writing/">${I.left} All writing</a>
  <header>
    <div class="meta"><time datetime="${iso(p.date)}">${fmtDate(p.date)}</time><span>${p.minutes} min read</span>${(p.tags || []).map((t) => `<span>#${esc(t)}</span>`).join("")}</div>
    <h1>${esc(p.title)}</h1>
    ${p.summary ? `<p class="sum">${esc(p.summary)}</p>` : ""}
  </header>
  <div class="prose">${p.html}</div>
  <nav class="pager" aria-label="More writing">${older ? `<a href="${older.url}"><small>Older</small><b>${esc(older.title)}</b></a>` : ""}${newer ? `<a class="next" href="${newer.url}"><small>Newer</small><b>${esc(newer.title)}</b></a>` : ""}</nav>
</article>`,
  })];
});
const notFound = layout({
  title: `Not found · ${cfg.site.name}`, description: "This page does not exist.", path: "/404.html",
  extraHead: '<meta name="robots" content="noindex">\n',
  body: `<div class="nf"><div><div class="markbox" role="button" tabindex="0" aria-label="Say hey">${bigMark()}<span class="hey" aria-hidden="true">hey!</span></div><h1>Nothing <span class="serif" style="color:var(--acc)">here</span>.</h1><p>The page you're looking for moved or never existed.</p><a class="btn solid" href="/">Back home ${I.right}</a></div></div>`,
});

/* ---------------- feeds & meta ---------------- */
const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${esc(cfg.site.name)} writing</title><link>${SITE}/writing/</link><description>Notes and essays by ${esc(cfg.profile.name)}</description><language>en</language>
<atom:link href="${SITE}/feed.xml" rel="self" type="application/rss+xml"/>
${posts.map((p) => `<item><title>${esc(p.title)}</title><link>${SITE}${p.url}</link><guid>${SITE}${p.url}</guid><pubDate>${new Date(p.date).toUTCString()}</pubDate><description>${esc(p.summary || "")}</description></item>`).join("\n")}
</channel></rss>
`;
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${SITE}/</loc><lastmod>${iso(NOW)}</lastmod></url>
<url><loc>${SITE}/writing/</loc>${posts[0] ? `<lastmod>${iso(posts[0].date)}</lastmod>` : ""}</url>
${posts.map((p) => `<url><loc>${SITE}${p.url}</loc><lastmod>${iso(p.updated || p.date)}</lastmod></url>`).join("\n")}
</urlset>
`;
const robots = `User-agent: *
Allow: /

Sitemap: ${SITE}/sitemap.xml
Sitemap: ${SITE}/glance/sitemap.xml
`;
const manifest = JSON.stringify({ name: cfg.site.name, short_name: cfg.site.name, start_url: "/", display: "standalone", background_color: "#0b0b0c", theme_color: "#0b0b0c", icons: [{ src: "/assets/img/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/assets/img/icon-512.png", sizes: "512x512", type: "image/png" }] });

/* ---------------- write ---------------- */
const dist = new URL("dist/", root);
await rm(dist, { recursive: true, force: true });
await mkdir(new URL("writing/", dist), { recursive: true });
await cp(new URL("assets/", root), new URL("assets/", dist), { recursive: true, filter: (s) => !/site\.(css|js)$|cover\.mjs$/.test(s) });
await cp(new URL("favicon.ico", root), new URL("favicon.ico", dist));
await cp(new URL("public/", root), dist, { recursive: true });
const files = { "index.html": home, "writing/index.html": writingIndex, "404.html": notFound, "feed.xml": feed, "sitemap.xml": sitemap, "robots.txt": robots, "site.webmanifest": manifest, ".nojekyll": "" };
for (const [p, html] of articlePages) files[`writing/${p.slug}/index.html`] = html;
for (const [name, content] of Object.entries(files)) {
  const u = new URL(name, dist); await mkdir(new URL(".", u), { recursive: true }); await writeFile(u, content);
}
console.log(`built ${Object.keys(files).length} files: ${projects.length} projects (${featured.length} featured), ${posts.length} posts${DRAFTS ? " (drafts on)" : ""}`);
