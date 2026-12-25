// The moving backdrop (stars, constellations, shooting stars) and the arrival animations.
const Scene = (() => {
  const canvas = document.getElementById("sky"), ctx = canvas.getContext("2d");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pointer = { x: -999, y: -999 };
  let stars = [], shot = null, running = false, on = false, W = 0, H = 0, colors = [], seen = "";

  function size() {
    W = canvas.width = innerWidth; H = canvas.height = innerHeight;
    stars = Array.from({ length: Math.min(140, Math.round((W * H) / 9000)) }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - 0.5) * 0.18, vy: (Math.random() - 0.5) * 0.18, r: Math.random() * 1.6 + 0.5 }));
  }
  function draw() {
    ctx.clearRect(0, 0, W, H);
    const [ink, lift] = colors;
    for (const s of stars) {
      if (!calm) { s.x = (s.x + s.vx + W) % W; s.y = (s.y + s.vy + H) % H; }
      ctx.globalAlpha = 0.75; ctx.fillStyle = ink;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
    }
    // stars near the pointer join up into a constellation
    const near = stars.filter((s) => Math.hypot(s.x - pointer.x, s.y - pointer.y) < 170);
    ctx.strokeStyle = lift; ctx.lineWidth = 1;
    for (const a of near) for (const b of near) {
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (a !== b && d < 120) { ctx.globalAlpha = (1 - d / 120) * 0.6; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    }
    if (calm) return;
    if (!shot && Math.random() < 0.006) shot = { x: Math.random() * W, y: Math.random() * H * 0.4, t: 0 };
    if (shot) {
      shot.t += 1; shot.x += 11; shot.y += 4.5;
      const tail = ctx.createLinearGradient(shot.x - 110, shot.y - 45, shot.x, shot.y);
      tail.addColorStop(0, "transparent"); tail.addColorStop(1, ink);
      ctx.globalAlpha = 1 - shot.t / 60; ctx.strokeStyle = tail; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(shot.x - 110, shot.y - 45); ctx.lineTo(shot.x, shot.y); ctx.stroke();
      if (shot.t >= 60) shot = null;
    }
  }
  function loop() {
    if (!on || calm) { running = false; return; }
    draw(); requestAnimationFrame(loop);
  }
  function countUp(el) {
    const end = +el.dataset.count, start = performance.now();
    const step = (t) => {
      const k = Math.max(0, Math.min(1, (t - start) / 900));
      el.textContent = Math.round(end * (1 - (1 - k) ** 3)).toLocaleString();
      if (k < 1 && el.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  addEventListener("resize", () => { size(); if (on) draw(); });
  addEventListener("pointermove", (e) => Object.assign(pointer, { x: e.clientX, y: e.clientY }));
  size();
  return {
    // Called after each redraw. Entrance animations play only when you arrive on a different screen.
    show(screen, main) {
      on = !!screen;
      document.body.classList.toggle("scenic", on);
      const style = getComputedStyle(document.documentElement);
      colors = [style.getPropertyValue("--ink"), style.getPropertyValue("--lift")];
      if (on) { draw(); if (!running && !calm) { running = true; requestAnimationFrame(loop); } }
      main.classList.toggle("enter", on && screen !== seen && !calm);
      if (main.classList.contains("enter")) main.querySelectorAll("[data-count]").forEach(countUp);
      seen = screen;
    },
  };
})();
