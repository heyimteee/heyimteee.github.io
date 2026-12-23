(() => {
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FINE = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* sticky nav state */
  const nav = $(".nav");
  if (nav) { const f = () => nav.classList.toggle("stuck", scrollY > 6); addEventListener("scroll", f, { passive: true }); f(); }

  /* scroll reveals + count-ups */
  const countUp = (el) => {
    const end = +el.dataset.count; if (RM || !end) return;
    const dec = (el.dataset.count.split(".")[1] || "").length, k = 10 ** dec;
    const t0 = performance.now(), d = 1400, fmt = new Intl.NumberFormat("en", { minimumFractionDigits: dec, maximumFractionDigits: dec });
    const step = (t) => { const p = Math.min(1, (t - t0) / d); el.textContent = fmt.format(Math.round(end * k * (1 - Math.pow(1 - p, 4))) / k); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return; e.target.classList.add("in"); io.unobserve(e.target);
    $$("[data-count]", e.target).forEach(countUp);
  }), { rootMargin: "0px 0px -6% 0px", threshold: 0.1 });
  $$(".rv").forEach((el) => io.observe(el));

  /* article unit grids: point at a legend entry to see just that much */
  $$(".viz-scale").forEach((fig) => {
    const sq = $$(".grid i", fig), btns = $$(".scale-legend button", fig);
    new MutationObserver(() => fig.classList.contains("in") && setTimeout(() => fig.classList.add("done"), 1700)).observe(fig, { attributes: true, attributeFilter: ["class"] });
    let locked = -1;
    const show = (k) => { sq.forEach((i) => i.classList.toggle("off", k >= 0 && +i.dataset.t > k)); btns.forEach((b, j) => b.classList.toggle("on", j === k)); };
    btns.forEach((b, k) => {
      b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") show(k); });
      b.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") show(locked); });
      b.addEventListener("focus", () => show(k)); b.addEventListener("blur", () => show(locked));
      b.addEventListener("click", () => { locked = locked === k ? -1 : k; show(locked); });
    });
  });

  /* toast */
  let toastEl, toastT;
  const toast = (msg) => {
    if (!toastEl) { toastEl = document.createElement("div"); toastEl.className = "toast"; toastEl.setAttribute("role", "status"); document.body.appendChild(toastEl); }
    toastEl.innerHTML = `<svg viewBox="0 0 120 120" aria-hidden="true"><g fill="none" stroke-linecap="round" stroke-width="9"><path d="${MARK.rings.join(" ")}"/><path d="${MARK.bar}" stroke="#ff5a36"/></g></svg><span></span>`;
    toastEl.lastChild.textContent = msg;
    requestAnimationFrame(() => toastEl.classList.add("on"));
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove("on"), 2600);
  };

  /* the mark: rings follow the pointer like a dial, the beam points at you.
     click: says hey. drag (mouse): pick it up and fling it; it springs home. click a lot: it gets dizzy. */
  const marks = $$(".markbox").map((box) => {
    const svg = $("svg", box), g = $$("g.r", box), K = [0.5, 0.3, 0.16, 1];
    const cur = [0, 0, 0, 0], vel = [0, 0, 0, 0], extra = [0, 0, 0, 0];
    let target = 0, raf = 0, sayT = 0;
    const pos = { x: 0, y: 0, vx: 0, vy: 0, tilt: 0, held: false };
    const loop = () => {
      let moving = false;
      for (let i = 0; i < 4; i++) {
        const want = target * K[i] + extra[i];
        vel[i] += (want - cur[i]) * 0.09 - vel[i] * 0.28; cur[i] += vel[i];
        if (Math.abs(want - cur[i]) > 0.05 || Math.abs(vel[i]) > 0.05) moving = true;
        g[i].style.transform = `rotate(${cur[i].toFixed(2)}deg)`;
      }
      if (!pos.held) { pos.vx += -pos.x * 0.06 - pos.vx * 0.16; pos.vy += -pos.y * 0.06 - pos.vy * 0.16; pos.x += pos.vx; pos.y += pos.vy; }
      pos.tilt += ((pos.held ? pos.vx * 1.4 : pos.vx * 0.9) - pos.tilt) * 0.2;
      if (Math.abs(pos.x) > 0.3 || Math.abs(pos.y) > 0.3 || Math.abs(pos.vx) > 0.2 || pos.held) moving = true;
      svg.style.transform = (Math.abs(pos.x) + Math.abs(pos.y) > 0.3 || pos.held) ? `translate(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px) rotate(${Math.max(-25, Math.min(25, pos.tilt)).toFixed(2)}deg)` : "";
      raf = moving ? requestAnimationFrame(loop) : 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    const born = performance.now();
    if (FINE && !RM) addEventListener("pointermove", (e) => {
      if (performance.now() - born < 2100 || pos.held) return;
      const r = box.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
      let ang = Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width * 0.458)) * 180 / Math.PI;
      while (ang - target > 180) ang -= 360; while (ang - target < -180) ang += 360;
      target = ang; kick();
    }, { passive: true });
    const say = (text = "hey!") => { const b = $(".hey", box); b.textContent = text; box.classList.add("said"); clearTimeout(sayT); sayT = setTimeout(() => box.classList.remove("said"), 1600); };
    const spin = (turns = 1) => { if (RM) return; for (let i = 0; i < 3; i++) setTimeout(() => { extra[i] += (i % 2 ? -360 : 360) * turns; kick(); }, i * 90); };
    let clicks = [];
    const hey = (fromKeyboard) => {
      const now = performance.now(); clicks = clicks.filter((t) => now - t < 2500); clicks.push(now);
      if (clicks.length >= 7) { clicks = []; say("whoa…"); spin(4); extra[3] += 720; toast("Okay, okay. I'm dizzy now."); return; }
      say(fromKeyboard ? "hey yourself!" : "hey!"); spin(1);
    };
    // drag & fling (mouse and pen; touch keeps scrolling)
    let down = null;
    box.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "touch" || RM) return;
      down = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y, lx: e.clientX, ly: e.clientY, moved: false };
      box.setPointerCapture(e.pointerId);
    });
    box.addEventListener("pointermove", (e) => {
      if (!down) return;
      if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) { down.moved = true; pos.held = true; box.classList.add("grab"); }
      if (!down.moved) return;
      const nx = down.px + (e.clientX - down.x), ny = down.py + (e.clientY - down.y);
      pos.vx = nx - pos.x; pos.vy = ny - pos.y; pos.x = nx; pos.y = ny; kick();
    });
    const up = () => { if (!down) return; const moved = down.moved; down = null; pos.held = false; box.classList.remove("grab"); if (moved) { box._dragged = true; spin(Math.min(2, Math.hypot(pos.vx, pos.vy) / 25)); kick(); } };
    box.addEventListener("pointerup", up); box.addEventListener("pointercancel", up);
    box.addEventListener("click", () => { if (box._dragged) { box._dragged = false; return; } hey(); });
    box.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); hey(); } });
    return { hey, box };
  });

  /* letters that hop when the hero settles */
  const h1 = $(".hero h1");
  if (h1) setTimeout(() => { h1.classList.add("settled"); }, 1500);
  $$(".wv").forEach((w) => w.addEventListener("click", () => { w.classList.remove("go"); void w.offsetWidth; w.classList.add("go"); setTimeout(() => w.classList.remove("go"), 1100); }));

  /* portrait: tap to light it up on touch screens */
  const me = $(".me");
  if (me) {
    let n = 0;
    const lines = ["that's me!", "hi there", "yes, I'm always laughing", "okay, that's enough"];
    me.addEventListener("click", () => { me.classList.toggle("lit", !FINE ? !me.classList.contains("lit") : false); $(".hey", me).textContent = lines[Math.min(n++, lines.length - 1)]; });
    me.addEventListener("pointerleave", () => setTimeout(() => { if (n >= lines.length) n = 0; }, 3000));
  }

  /* type "hey" anywhere */
  let buf = "";
  const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
  let kseq = [];
  addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || /input|textarea|select/i.test(e.target.tagName) || e.target.isContentEditable) return;
    kseq = [...kseq, e.key.length === 1 ? e.key.toLowerCase() : e.key].slice(-10);
    if (kseq.join() === KONAMI.join()) { kseq = []; rain(); toast("Konami code. You get a shower of marks."); return; }
    if (e.key.length !== 1) return;
    buf = (buf + e.key.toLowerCase()).slice(-3);
    if (buf === "hey") {
      buf = "";
      const m = marks[0];
      if (m) { const r = m.box.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) m.hey(true); }
      toast("hey yourself. Nice to meet you.");
      $$(".wv").forEach((w) => { w.classList.remove("go"); void w.offsetWidth; w.classList.add("go"); });
    }
  });

  /* mark rain: a short physics shower of tiny marks */
  function rain() {
    if (RM || $(".rain")) return;
    const c = document.createElement("canvas"); c.className = "rain"; document.body.appendChild(c);
    const dpr = Math.min(2, devicePixelRatio || 1), ctx = c.getContext("2d");
    const size = () => { c.width = innerWidth * dpr; c.height = innerHeight * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }; size();
    const rings = new Path2D(MARK.rings.join(" ")), bar = new Path2D(MARK.bar);
    const P = Array.from({ length: 70 }, (_, i) => ({ x: Math.random() * innerWidth, y: -40 - Math.random() * innerHeight * 0.8, vx: (Math.random() - 0.5) * 3, vy: Math.random() * 2, a: Math.random() * 6.28, va: (Math.random() - 0.5) * 0.2, s: 0.16 + Math.random() * 0.24, b: 0 }));
    const t0 = performance.now();
    const frame = (t) => {
      const age = (t - t0) / 1000; ctx.clearRect(0, 0, innerWidth, innerHeight);
      const fade = age > 3.4 ? Math.max(0, 1 - (age - 3.4) / 0.8) : 1;
      for (const p of P) {
        p.vy += 0.32; p.x += p.vx; p.y += p.vy; p.a += p.va;
        const floor = innerHeight - 60 * p.s * 1.2;
        if (p.y > floor) { p.y = floor; p.vy *= -0.5; p.vx *= 0.8; p.va *= 0.7; }
        ctx.save(); ctx.globalAlpha = fade; ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.scale(p.s, p.s); ctx.translate(-60, -60);
        ctx.lineCap = "round"; ctx.lineWidth = 9; ctx.strokeStyle = "#f4f1ea"; ctx.stroke(rings); ctx.strokeStyle = "#ff5a36"; ctx.stroke(bar); ctx.restore();
      }
      if (fade > 0) requestAnimationFrame(frame); else c.remove();
    };
    requestAnimationFrame(frame);
  }

  /* cursor: an open ring (like the mark) that trails the native cursor.
     It closes into a target on links, shows a word on big targets, and steps aside over text. */
  if (FINE && !RM) {
    const el = document.createElement("div"); el.className = "cursor"; el.setAttribute("aria-hidden", "true");
    el.innerHTML = '<div class="c-in"><svg viewBox="0 0 38 38"><circle cx="19" cy="19" r="17" pathLength="100"/></svg></div><span class="lbl"></span>';
    document.body.appendChild(el);
    const lbl = $(".lbl", el);
    let x = -100, y = -100, tx = x, ty = y, a = 0, raf = 0, mode = "";
    const step = () => {
      const dx = tx - x, dy = ty - y; x += dx * 0.22; y += dy * 0.22;
      const sp = Math.hypot(dx, dy);
      if (sp > 1.5) { let want = Math.atan2(dy, dx) * 180 / Math.PI + 180 - 36; while (want - a > 180) want -= 360; while (want - a < -180) want += 360; a += (want - a) * 0.18; }
      el.style.setProperty("--x", x.toFixed(1) + "px"); el.style.setProperty("--y", y.toFixed(1) + "px"); el.style.setProperty("--a", a.toFixed(1) + "deg");
      raf = sp > 0.15 ? requestAnimationFrame(step) : 0;
    };
    const TEXT = ".prose, .article header h1, .article .sum, .sel";
    const set = (m, word = "") => { if (m === mode && lbl.textContent === word) return; el.classList.remove("link", "big", "text"); if (m) el.classList.add(m); mode = m; lbl.textContent = word; };
    addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      tx = e.clientX; ty = e.clientY; if (!el.classList.contains("on")) { x = tx; y = ty; el.classList.add("on"); }
      if (!raf) raf = requestAnimationFrame(step);
    }, { passive: true });
    addEventListener("pointerover", (e) => {
      const t = e.target;
      if (t.closest(".pill-link, .live, button, .icon-btn")) return set("link");
      const word = t.closest("[data-cursor]");
      if (word) return set("big", word.dataset.cursor);
      if (t.closest("a, button, [role=button], summary, label, .me")) return set("link");
      if (t.closest(TEXT)) return set("text");
      set("");
    }, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => el.classList.remove("on"));
    addEventListener("pointerdown", () => el.classList.add("down"), { passive: true });
    addEventListener("pointerup", () => el.classList.remove("down"), { passive: true });
    addEventListener("blur", () => el.classList.remove("on"));
  }

  /* for the curious */
  console.log("%c hey, I'm teee. %c\nYou opened the console, so you're my kind of person.\nTry typing \"hey\" on the page, dragging the logo, or the Konami code.\nSay hi: https://heyimteee.github.io/#contact", "font: 700 20px Inter, sans-serif; color: #ff5a36", "font: 13px ui-monospace, monospace; color: #b4aea4");

  /* project index: filters, show all, hover peek */
  const list = $(".index");
  if (list) {
    const rows = $$(".row", list), more = $("#more"), LIMIT = +list.dataset.limit || 14;
    let cat = "All", all = false;
    const apply = () => {
      let shown = 0;
      rows.forEach((r) => { const ok = cat === "All" || r.dataset.cat === cat; const vis = ok && (all || cat !== "All" || shown < LIMIT); r.hidden = !vis; if (ok) shown++; });
      if (more) { const total = rows.length; more.hidden = all || cat !== "All" || total <= LIMIT; }
    };
    const run = (fn) => (document.startViewTransition && !RM) ? document.startViewTransition(fn) : fn();
    $$(".filters button").forEach((b) => b.addEventListener("click", () => {
      if (b.getAttribute("aria-pressed") === "true") return;
      $$(".filters button").forEach((x) => x.setAttribute("aria-pressed", x === b));
      cat = b.dataset.cat; run(apply);
    }));
    if (more) more.querySelector("button").addEventListener("click", () => { all = true; run(apply); });
    apply();

    const peek = $(".peek");
    if (peek && FINE && !RM) {
      let x = 0, y = 0, tx = 0, ty = 0, r = 0, on = false, raf = 0, lastRow = null;
      const pv = $(".pv", peek), pm = $(".pm", peek);
      const frame = () => {
        const dx = tx - x; x += dx * 0.16; y += (ty - y) * 0.16; r += ((Math.max(-8, Math.min(8, dx * 0.15))) - r) * 0.12;
        peek.style.setProperty("--x", x.toFixed(1) + "px"); peek.style.setProperty("--y", y.toFixed(1) + "px"); peek.style.setProperty("--r", r.toFixed(2) + "deg");
        raf = (on || Math.abs(dx) > 0.5) ? requestAnimationFrame(frame) : 0;
      };
      list.addEventListener("pointermove", (e) => {
        const row = e.target.closest(".row");
        if (!row) return;
        if (row !== lastRow) { lastRow = row; const tpl = $("template", row); pv.innerHTML = tpl ? tpl.innerHTML : ""; pm.innerHTML = row.dataset.peek; }
        tx = e.clientX + 28; ty = e.clientY - 90;
        if (tx + 300 > innerWidth) tx = e.clientX - 308;
        if (!on) { on = true; if (!raf) { x = tx; y = ty; } peek.classList.add("on"); }
        if (!raf) raf = requestAnimationFrame(frame);
      });
      list.addEventListener("pointerleave", () => { on = false; lastRow = null; peek.classList.remove("on"); });
    }
  }

  /* contact: email assembled at runtime (keeps naive scrapers off), copy button */
  $$("[data-u]").forEach((el) => {
    const addr = el.dataset.u.split("").reverse().join("") + "@" + el.dataset.h;
    if (el.tagName === "A") { el.href = "mailto:" + addr; if (!el.dataset.keep) el.textContent = addr; }
  });
  $$(".copy").forEach((b) => b.addEventListener("click", () => {
    const src = $(b.dataset.from); const text = src.href ? src.href.replace("mailto:", "") : src.textContent;
    navigator.clipboard.writeText(text).then(() => { b.classList.add("done"); clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove("done"), 1800); });
  }));
  $$(".social").forEach((c) => c.addEventListener("pointermove", (e) => {
    const r = c.getBoundingClientRect(); c.style.setProperty("--mx", e.clientX - r.left + "px"); c.style.setProperty("--my", e.clientY - r.top + "px");
  }));

  /* reading progress fallback */
  const prog = $(".progress");
  if (prog && !CSS.supports("animation-timeline: scroll()")) {
    let t = 0; const f = () => { t = 0; const h = document.documentElement.scrollHeight - innerHeight; prog.style.setProperty("--p", h > 0 ? Math.min(1, scrollY / h) : 0); };
    addEventListener("scroll", () => { if (!t) t = requestAnimationFrame(f); }, { passive: true }); f();
  }
})();
