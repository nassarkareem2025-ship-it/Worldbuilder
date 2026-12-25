// The signature backdrop: one cloud of particles that reshapes itself for each front page chapter and each screen.
const Intro = (() => {
  // Each shape is n points [x, y, z], roughly inside a sphere of radius 1.5.
  function shapes(n) {
    const rand = (a) => (Math.random() - 0.5) * a, TAU = Math.PI * 2;
    const ball = (i, count, r) => { const y = 1 - (2 * (i + 0.5)) / count, s = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * s * r, y * r, Math.sin(a) * s * r]; };
    const make = (f) => Array.from({ length: n }, (_, i) => f(i));
    const body = Math.floor(n * 0.68), hubs = Array.from({ length: 14 }, (_, i) => ball(i, 14, 1.15));
    return [
      // ringed planet
      make((i) => { if (i < body) return ball(i, body, 0.82); const a = Math.random() * TAU, r = 1.12 + Math.random() * 0.42; return [Math.cos(a) * r, Math.cos(a) * r * 0.22 + rand(0.03), Math.sin(a) * r]; }),
      // web of connections: clumps at the hubs, threads between them
      make((i) => { const h = hubs[i % 14]; if (i % 5 < 2) return h.map((v) => v + rand(0.17)); const to = hubs[(i % 14 + (i % 2 ? 3 : 5)) % 14], t = Math.random(); return h.map((v, k) => v + (to[k] - v) * t + rand(0.012)); }),
      // spiral galaxy
      make((i) => { const t = Math.random() ** 0.7, a = (i % 3) * (TAU / 3) + t * 5 + rand(0.5), r = t * 1.6; return [Math.cos(a) * r, rand(0.22 * (1 - t)), Math.sin(a) * r]; }),
      // gateway
      make((i) => { const a = Math.random() * TAU; if (i % 6 === 0) { const r = Math.random() * 0.9; return [Math.cos(a + r * 4) * r, Math.sin(a + r * 4) * r, rand(0.1)]; } const b = Math.random() * TAU, r = 1.15 + Math.cos(b) * 0.2; return [Math.cos(a) * r, Math.sin(a) * r, Math.sin(b) * 0.2]; }),
    ];
  }
  if (typeof module !== "undefined") module.exports = { shapes };
  if (typeof document === "undefined") return { shapes };

  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const SHAPE = [0, 1, 2, 3, 0], SIDE = [0.5, 0.72, 0.28, 0.72, 0.5];
  // behind every other screen: [shape, across, down]
  const BEHIND = { worlds: [0, 0.5, 0.55], library: [2, 0.5, 0.55], graph: [3, 0.5, 0.56], timeline: [2, 0.66, 0.5], maps: [0, 0.68, 0.52], writing: [3, 0.68, 0.5], assets: [2, 0.5, 0.6] };

  function html(art, totals, kinds) {
    const letters = [..."Worldbuilder"].map((c, i) => `<span style="--i:${i}">${c}</span>`).join("");
    const chapter = (side, title, text, extra = "") => `<section class="chapter ${side}"><div class="story"><h2>${title}</h2><p>${text}</p>${extra}</div></section>`;
    return `<div class="landing"><i id="progress" aria-hidden="true"></i>
      <section class="hero"><h1 aria-label="Worldbuilder"><span aria-hidden="true">${letters}</span></h1>
        <p>A private home for the worlds you invent: the people, places and powers in them, and every thread between them.</p>
        <button class="main big magnet" data-act="start">Create your own world</button>
        <p class="hint">Scroll to explore. Drag the planet to spin it, click to scatter it.</p></section>
      ${chapter("left", "Every name finds its thread", "Write a card's name between double brackets and the two are linked. Follow the threads in a graph you can pull around.", `<div class="counts">${totals.map(([v, l]) => `<div><b data-count="${v}">${v.toLocaleString()}</b><span>${l}</span></div>`).join("")}</div>`)}
      ${chapter("right", "A galaxy of things to invent", "Planets, peoples, empires and legends. Every kind of card comes with its own starting template.", `<div class="kindcloud">${kinds.map((k, i) => `<span style="--i:${i}">${k}</span>`).join("")}</div>`)}
      ${chapter("left", "Step through the gate", "Pin places on your maps, set ages on a timeline, lay out plots on a canvas and write the stories down.")}
      <section class="finale"><div class="story"><h2>Your worlds are waiting</h2></div>
        ${art.length ? `<div class="orbit" aria-hidden="true"><div>${art.map((u, i) => `<img src="${u}" alt="" style="--a:${(360 / art.length) * i}deg">`).join("")}</div></div>` : ""}
        <button class="main big magnet" data-act="start">Enter your worlds</button></section></div>`;
  }

  let pts = [], forms = null, frame = 0, main, seen, screen = "landing";
  const canvas = document.getElementById("figure"), ctx = canvas.getContext("2d");
  const view = { p: 0, cx: 0.5, cy: 0.3, yaw: 0, spin: 0, pitch: 0.35 };
  const mouse = { x: -999, y: -999, down: false, moved: 0 };

  function build() {
    const n = innerWidth < 700 ? 1100 : 2600;
    forms = shapes(n);
    // particles start far out and fly in
    pts = Array.from({ length: n }, () => ({ x: (Math.random() - 0.5) * 9, y: (Math.random() - 0.5) * 9, z: (Math.random() - 0.5) * 9, c: Math.floor(Math.random() * 3), s: Math.random() * 2.2 + 1.3 }));
  }

  // World home: the widgets need focus, so small figures sit in the margins beside them.
  const SIDES = [[0, 2, 1], [3, 1, 0]];
  function drawSides(time) {
    const W = (canvas.width = innerWidth), H = (canvas.height = innerHeight);
    const column = main.querySelector(".homepage");
    if (!column) return;
    const free = column.getBoundingClientRect().left + parseFloat(getComputedStyle(column).paddingLeft);
    if (free < 80) return; // no margin to put them in on a narrow window
    const R = Math.min(70, free * 0.28), style = getComputedStyle(document.documentElement);
    const colors = [style.getPropertyValue("--lift"), style.getPropertyValue("--second"), "#ec4899"];
    ctx.globalCompositeOperation = document.documentElement.dataset.mode === "light" ? "source-over" : "lighter";
    SIDES.forEach((column, side) => column.forEach((shape, row) => {
      const cx = side ? W - free / 2 : free / 2, cy = H * (0.22 + row * 0.27 + side * 0.04);
      const yaw = (calm ? 0 : time / 3500) + row * 2 + side, cosY = Math.cos(yaw), sinY = Math.sin(yaw), cosX = Math.cos(0.45), sinX = Math.sin(0.45);
      for (let k = 0; k < forms[shape].length; k += 7) {
        const [px, py, pz] = forms[shape][k], x = px * cosY + pz * sinY, z0 = pz * cosY - px * sinY, y = py * cosX - z0 * sinX, z = py * sinX + z0 * cosX;
        const f = 3.4 / (3.4 + z), size = 2.2 * f;
        ctx.globalAlpha = Math.max(0.2, Math.min(1, 0.85 - z * 0.3));
        ctx.fillStyle = colors[k % 3];
        ctx.fillRect(cx + x * R * f - size / 2, cy + y * R * f - size / 2, size, size);
      }
    }));
  }

  function draw(time) {
    if (screen === "home") return drawSides(time);
    const W = (canvas.width = innerWidth), H = (canvas.height = innerHeight);
    let i, j, mix, cx, cy, R;
    const wide = W > 800, ease = calm ? 1 : 0.075, front = screen === "landing";
    if (front) {
      const last = main.querySelectorAll(".landing > section").length - 1, at = Math.max(0, Math.min(last, view.p));
      const n = Math.floor(at), m = Math.min(last, n + 1), t = Math.max(0, Math.min(1, (at - n - 0.15) / 0.7));
      mix = t * t * (3 - 2 * t); i = SHAPE[n]; j = SHAPE[m];
      cx = wide ? SIDE[n] + (SIDE[m] - SIDE[n]) * mix : 0.5;
      cy = at < 0.5 || at > 3.5 ? 0.3 : wide ? 0.52 : 0.28;
      R = Math.min(W * 0.28, H * (at < 0.5 ? 0.2 : 0.27));
    } else {
      const [shape, x, y] = BEHIND[screen] || BEHIND.library;
      i = j = shape; mix = 0; cx = wide ? x : 0.5; cy = y;
      R = Math.min(W * 0.38, H * 0.36);
    }
    view.cx += (cx - view.cx) * ease;
    view.cy += (cy - view.cy) * ease;
    if (!calm && !mouse.down) view.yaw += 0.0025 + view.spin;
    view.spin *= 0.95;
    // behind a page the gateway sways while facing you, so it stays a ring around the content
    if (!front && i === 3) view.yaw += (Math.round(view.yaw / (Math.PI * 2)) * Math.PI * 2 + (calm ? 0 : Math.sin(time / 4000) * 0.45) - view.yaw) * (calm ? 1 : 0.04);
    const cosY = Math.cos(view.yaw), sinY = Math.sin(view.yaw), cosX = Math.cos(view.pitch), sinX = Math.sin(view.pitch);
    const style = getComputedStyle(document.documentElement);
    const colors = [style.getPropertyValue("--lift"), style.getPropertyValue("--second"), "#ec4899"];
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = document.documentElement.dataset.mode === "light" ? "source-over" : "lighter";
    const from = forms[i], to = forms[j], box = canvas.getBoundingClientRect();
    for (let k = 0; k < pts.length; k++) {
      const q = pts[k], a = from[k], b = to[k];
      q.x += (a[0] + (b[0] - a[0]) * mix - q.x) * ease;
      q.y += (a[1] + (b[1] - a[1]) * mix - q.y) * ease;
      q.z += (a[2] + (b[2] - a[2]) * mix - q.z) * ease;
      const x = q.x * cosY + q.z * sinY, z0 = q.z * cosY - q.x * sinY, y = q.y * cosX - z0 * sinX, z = q.y * sinX + z0 * cosX;
      const f = 3.4 / Math.max(1, 3.4 + z);
      let sx = view.cx * W + x * R * f, sy = view.cy * H + y * R * f;
      // the pointer pushes particles aside
      const dx = sx - (mouse.x - box.left), dy = sy - (mouse.y - box.top), d = Math.hypot(dx, dy);
      if (d < 90 && d > 0) { sx += (dx / d) * (90 - d) * 0.6; sy += (dy / d) * (90 - d) * 0.6; }
      const size = q.s * f * (calm ? 1 : 1 + 0.35 * Math.sin(time / 500 + k));
      ctx.globalAlpha = Math.max(0.15, Math.min(1, 0.9 - z * 0.3));
      ctx.fillStyle = colors[q.c];
      ctx.fillRect(sx - size / 2, sy - size / 2, size, size);
    }
  }
  function loop(time) {
    draw(time);
    frame = requestAnimationFrame(loop);
  }

  function onScroll() {
    view.p = main.scrollTop / main.clientHeight;
    const bar = main.querySelector("#progress");
    if (bar) bar.style.transform = `scaleX(${main.scrollTop / Math.max(1, main.scrollHeight - main.clientHeight)})`;
    if (calm) draw(0);
  }

  function stop() {
    cancelAnimationFrame(frame);
    seen?.disconnect();
    view.p = 0;
    if (main) main.onscroll = main.onpointerdown = main.onpointermove = main.onpointerup = null;
  }
  function start() { if (calm) draw(0); else frame = requestAnimationFrame(loop); }
  function mount(el, name) {
    stop();
    main = el; screen = name;
    if (!forms) build();
    canvas.classList.toggle("behind", name !== "landing" && name !== "home");
    // open cards and the canvas keep only the dots and lines, for focus
    canvas.hidden = name === "cards" || name === "canvas";
    if (canvas.hidden) return;
    if (name !== "landing") return start();
    seen = new IntersectionObserver((list) => list.forEach((e) => { if (e.isIntersecting) e.target.classList.add("in"); }), { root: main, threshold: 0.3 });
    main.querySelectorAll(".landing > section").forEach((s) => seen.observe(s));
    main.onscroll = onScroll;
    main.onpointerdown = (e) => Object.assign(mouse, { down: e.pointerType === "mouse", moved: 0, x: e.clientX, y: e.clientY });
    main.onpointermove = (e) => {
      if (mouse.down) { const dx = e.clientX - mouse.x; view.yaw += dx * 0.008; view.spin = dx * 0.0015; view.pitch = Math.max(-1, Math.min(1, view.pitch + (e.clientY - mouse.y) * 0.004)); mouse.moved += Math.abs(dx); }
      // buttons lean toward the pointer, story cards tilt
      if (calm) return;
      for (const b of main.querySelectorAll(".magnet")) {
        const r = b.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2;
        b.style.translate = Math.hypot(dx, dy) < 180 ? `${dx * 0.18}px ${dy * 0.25}px` : "";
      }
      const card = e.target.closest?.(".chapter .story");
      if (card) { const r = card.getBoundingClientRect(); card.style.transform = `perspective(900px) rotateY(${((e.clientX - r.left) / r.width - 0.5) * 7}deg) rotateX(${(0.5 - (e.clientY - r.top) / r.height) * 7}deg)`; }
    };
    main.onpointerup = (e) => {
      if (mouse.down && mouse.moved < 5 && !e.target.closest("button, .story")) for (const q of pts) { q.x *= 1.6 + Math.random(); q.y *= 1.6 + Math.random(); q.z *= 1.6 + Math.random(); }
      mouse.down = false;
    };
    onScroll();
    start();
  }
  addEventListener("pointermove", (e) => Object.assign(mouse, { x: e.clientX, y: e.clientY }));
  addEventListener("resize", () => { if (calm && main) draw(0); });
  return { html, mount, shapes };
})();
