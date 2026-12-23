// Deterministic generative cover in the style of the mark: nested open rings and a beam.
// Shared by the build (featured art) and the browser (hover previews).
export function cover(seed, color, w, h, bg) {
  let s = 2166136261;
  for (const ch of seed) { s ^= ch.charCodeAt(0); s = Math.imul(s, 16777619); }
  const rnd = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const cx = w * (0.3 + rnd() * 0.4), cy = h * (0.35 + rnd() * 0.3), n = 3 + Math.floor(rnd() * 3);
  const base = Math.min(w, h) * (0.11 + rnd() * 0.05), step = base * (0.95 + rnd() * 0.35), sw = Math.max(2, step * 0.36);
  const rot = rnd() * 360;
  let out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">`;
  out += `<rect width="${w}" height="${h}" fill="${bg || "#121214"}"/>`;
  out += `<g fill="none" stroke-linecap="round" stroke-width="${sw.toFixed(1)}" transform="rotate(${rot.toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)})">`;
  for (let i = 0; i < n; i++) {
    const r = base + i * step, gap = 40 + rnd() * 110, a0 = gap, a1 = 360;
    const p = (a) => [cx + r * Math.cos((a * Math.PI) / 180), cy + r * Math.sin((a * Math.PI) / 180)].map((v) => v.toFixed(1));
    const [x0, y0] = p(a0), [x1, y1] = p(a1 - 0.01);
    const op = (0.95 - i * (0.6 / n)).toFixed(2);
    out += `<path d="M${x0} ${y0}A${r.toFixed(1)} ${r.toFixed(1)} 0 1 1 ${x1} ${y1}" stroke="${color}" stroke-opacity="${op}"/>`;
  }
  const len = base + (n + 0.6) * step;
  out += `<path d="M${cx.toFixed(1)} ${cy.toFixed(1)}h${len.toFixed(1)}" stroke="#ff5a36"/>`;
  out += `</g></svg>`;
  return out;
}
