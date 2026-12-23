// Figure blocks for articles. In Markdown, write a fenced block whose language is one of
// chart | scale | steps | flow. Lines that look like "key: value" set options; lines with " | " are rows.
// See writing/README.md for the syntax. Everything renders to plain HTML at build time; site.js animates it.

const esc = (s = "") => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const KEYS = new Set(["title", "caption", "unit", "legend", "max", "highlight", "loop", "note", "frame", "cols"]);

function parse(src) {
  const opt = {}, rows = [];
  for (const raw of src.split("\n")) {
    const line = raw.trim(); if (!line || line.startsWith("#")) continue;
    const m = line.match(/^([a-z]+):\s*(.*)$/);
    if (m && KEYS.has(m[1]) && !line.includes(" | ")) { opt[m[1]] = m[2]; continue; }
    rows.push(line.split("|").map((c) => c.trim()));
  }
  return { opt, rows };
}
const num = (s) => parseFloat(String(s).replace(/[^\d.]/g, "")) || 0;
const fmt = (v) => (Math.round(v * 10) / 10).toFixed(1);
const fmtR = (v) => String(Math.round(v * 10) / 10);
const niceStep = (max) => { const raw = max / 4, p = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw); };

export function createViz(inline) {
  let n = 0;
  const shell = (kind, opt, body, extra = "") => {
    n++;
    return `<figure class="viz viz-${kind} rv"${extra}>
${opt.title ? `<figcaption class="viz-head"><span class="viz-n">Fig. ${n}</span><b>${inline(opt.title)}</b></figcaption>` : ""}
${body}
${opt.caption ? `<p class="viz-cap">${inline(opt.caption)}</p>` : ""}
</figure>\n`;
  };

  /* stacked horizontal bars. row: label | a + b (+ c…; "a~b" draws a range) | badge | detail */
  function chart({ opt, rows }) {
    const legend = (opt.legend || "").split(",").map((s) => s.trim()).filter(Boolean);
    const data = rows.map(([label, vals0 = "0", badge = "", detail = ""]) => {
      const [vals, shown] = vals0.split("=").map((v) => v.trim());
      const parts = vals.split("+").map((v) => v.trim());
      const segs = []; let total = 0, totalText = "";
      parts.forEach((p, i) => {
        if (p.includes("~")) { const [lo, hi] = p.split("~").map(num); segs.push({ v: lo, i }); segs.push({ v: hi - lo, i, range: true }); total += hi; totalText = `${fmtR(total - (hi - lo))}–${fmtR(total)}`; }
        else { segs.push({ v: num(p), i }); total += num(p); }
      });
      if (shown) totalText = shown;
      return { label, segs, total, totalText, badge, detail };
    });
    const ints = data.every((d) => d.segs.every((s) => Number.isInteger(s.v)));
    data.forEach((d) => { d.totalText ||= ints ? String(d.total) : fmt(d.total); });
    const max = num(opt.max) || Math.max(...data.map((d) => d.total));
    const step = niceStep(max), top = Math.ceil(max / step) * step;
    const hi = opt.highlight === "none" ? -1 : opt.highlight ? data.findIndex((d) => d.label === opt.highlight) : 0;
    const unit = opt.unit ? ` ${esc(opt.unit)}` : "";
    const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
    const body = `${legend.length > 1 ? `<div class="viz-legend">${legend.map((l, i) => `<span><i class="sw s${i}"></i>${inline(l)}</span>`).join("")}</div>` : ""}
<div class="bars" role="list">
${data.map((d, r) => `<div class="bar${r === hi ? " hi" : ""}" role="listitem" style="--r:${r}">
  <div class="bl"><b>${inline(d.label)}</b>${d.detail ? `<small>${inline(d.detail)}</small>` : ""}</div>
  <div class="bt"><div class="bf">${d.segs.filter((s) => s.v > 0).map((s) => `<span class="sg s${s.i}${s.range ? " rg" : ""}" style="width:${(s.v / top * 100).toFixed(3)}%"></span>`).join("")}</div>
    <span class="bv" style="--at:${(d.total / top * 100).toFixed(3)}%"><b data-count="${/^[\d.]+$/.test(d.totalText) ? d.totalText : ""}">${d.totalText}</b>${unit}${d.badge ? `<em>${inline(d.badge)}</em>` : ""}</span></div>
</div>`).join("\n")}
<div class="axis" aria-hidden="true"><div class="bl"></div><div class="bt">${ticks.map((t) => `<span style="left:${(t / top * 100).toFixed(3)}%">${t}</span>`).join("")}</div></div>
</div>`;
    return shell("chart", opt, body, ` style="--ticks:${ticks.length - 1}"`);
  }

  /* unit grid: one square per unit. row: label | value */
  function scale({ opt, rows }) {
    const data = rows.map(([label, v, note = ""]) => ({ label, v: num(v), note })).sort((a, b) => a.v - b.v);
    const total = Math.ceil(Math.max(...data.map((d) => d.v)));
    const sq = Array.from({ length: total }, (_, i) => { const t = data.findIndex((d) => i < Math.round(d.v)); return `<i data-t="${t < 0 ? data.length - 1 : t}" style="--i:${i}"></i>`; }).join("");
    const body = `<div class="viz-legend scale-legend">${data.map((d, t) => `<button type="button" data-t="${t}"><i class="sw t${t}"></i><b>${inline(d.label)}</b><span>${fmt(d.v)}${opt.unit ? ` ${esc(opt.unit)}` : ""}</span></button>`).join("")}</div>
<div class="grid" style="--cols:${total <= 40 ? 10 : total <= 200 ? 22 : 30}" aria-label="${esc(data.map((d) => `${d.label}: ${fmt(d.v)} ${opt.unit || ""}`).join("; "))}" role="img">${sq}</div>
${opt.note ? `<p class="viz-note">${inline(opt.note)}</p>` : ""}`;
    return shell("scale", opt, body);
  }

  /* numbered process. row: title | detail */
  function steps({ opt, rows }) {
    const body = `<ol class="steps" style="--n:${rows.length}">${rows.map(([t, d = ""], i) => `<li style="--r:${i}"><span class="dot">${i + 1}</span><b>${inline(t)}</b>${d ? `<small>${inline(d)}</small>` : ""}</li>`).join("")}</ol>`;
    return shell("steps", opt, body);
  }

  /* states joined by arrows, with an optional loop back. row: title | value | detail */
  function flow({ opt, rows }) {
    const body = `<div class="flow" style="--n:${rows.length}">${rows.map(([t, v = "", d = ""], i) => `${i ? '<span class="fa" aria-hidden="true"><svg viewBox="0 0 24 12"><path d="M0 6h21M16 1l5 5-5 5"/></svg></span>' : ""}<div class="fs${i === 0 ? " hi" : ""}" style="--r:${i}"><small>${inline(t)}</small>${v ? `<b>${inline(v)}</b>` : ""}${d ? `<p>${inline(d)}</p>` : ""}</div>`).join("")}</div>
${opt.loop ? `<div class="loop" style="--n:${rows.length}"><span>${inline(opt.loop)}</span></div>` : ""}`;
    return shell("flow", opt, body);
  }

  /* screenshots, one or two side by side. row: image path | alt text | small label. frame: window | paper | none */
  function screens({ opt, rows }) {
    const frame = opt.frame || "window";
    const cols = /^[\d.]+fr( [\d.]+fr)*$/.test(opt.cols || "") ? ` style="--cols:${opt.cols}"` : "";
    const body = `<div class="shots n${Math.min(rows.length, 2)} f-${esc(frame)}"${cols}>${rows.map(([src, alt = "", label = ""], i) => `<a class="shot-a" href="${esc(src)}" style="--r:${i}" aria-label="Open full size: ${esc(alt)}">${frame === "window" ? '<span class="sbar"><i></i><i></i><i></i></span>' : ""}<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async">${label ? `<span class="slabel">${inline(label)}</span>` : ""}</a>`).join("")}</div>`;
    return shell("screens", opt, body);
  }

  const kinds = { chart, scale, steps, flow, screens };
  return {
    reset() { n = 0; },
    has: (lang) => Object.hasOwn(kinds, lang),
    render: (lang, src) => kinds[lang](parse(src)),
  };
}
