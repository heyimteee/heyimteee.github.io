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
    const t0 = performance.now(), d = 1400, fmt = new Intl.NumberFormat("en");
    const step = (t) => { const p = Math.min(1, (t - t0) / d); el.textContent = fmt.format(Math.round(end * (1 - Math.pow(1 - p, 4)))); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return; e.target.classList.add("in"); io.unobserve(e.target);
    $$("[data-count]", e.target).forEach(countUp);
  }), { rootMargin: "0px 0px -6% 0px", threshold: 0.1 });
  $$(".rv").forEach((el) => io.observe(el));

  /* the mark: rings follow the pointer like a dial, the beam points at you; click says hey */
  const box = $(".markbox");
  if (box) {
    const g = $$("g.r", box), K = [0.5, 0.3, 0.16, 1];
    const cur = [0, 0, 0, 0], vel = [0, 0, 0, 0]; let target = 0, raf = 0, idle = 0;
    const loop = () => {
      let moving = false;
      for (let i = 0; i < 4; i++) {
        const want = target * K[i] + (cur[4 + i] || 0);
        const a = (want - cur[i]) * 0.09 - vel[i] * 0.28; vel[i] += a; cur[i] += vel[i];
        if (Math.abs(want - cur[i]) > 0.05 || Math.abs(vel[i]) > 0.05) moving = true;
        g[i].style.transform = `rotate(${cur[i].toFixed(2)}deg)`;
      }
      raf = moving ? requestAnimationFrame(loop) : 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    const ready = () => performance.now() > 2100;
    if (FINE && !RM) addEventListener("pointermove", (e) => {
      if (!ready()) return;
      const r = box.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
      const cx = r.left + r.width * (55 / 120), cy = r.top + r.height * 0.5;
      let ang = Math.atan2(e.clientY - cy, e.clientX - cx) * 180 / Math.PI;
      let prev = target; while (ang - prev > 180) ang -= 360; while (ang - prev < -180) ang += 360;
      target = ang; kick();
    }, { passive: true });
    let spins = 0;
    const hey = () => {
      box.classList.add("said"); clearTimeout(idle); idle = setTimeout(() => box.classList.remove("said"), 1600);
      if (RM) return; spins++;
      for (let i = 0; i < 3; i++) setTimeout(() => { cur[4 + i] = (cur[4 + i] || 0) + (i % 2 ? -360 : 360); kick(); }, i * 90);
    };
    box.addEventListener("click", hey);
    box.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); hey(); } });
  }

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
