// "The Impact" — opening sequence.
// A distant spark grows into a burning meteor that lights the sky as it
// falls, strikes where the logo sits, and hits hard: white flash, shake,
// a fast shock ring that tears the night open and a slower dust wave over
// the page. Sparks streak, rocks tumble, embers gather into the coin, which
// arrives red-hot and cools. Plays once per visit; any tap, key or scroll
// skips it; never runs for reduced-motion visitors or deep links (the
// <head> snippet only adds .intro when it should play).
(function () {
  const root = document.documentElement;
  const cv = document.getElementById('impact');
  if (!cv || !root.classList.contains('intro')) { if (cv) cv.remove(); return; }
  root.dataset.introStarted = '1';
  cv.classList.add('on');
  cv.style.background = 'transparent'; // the canvas paints its own sky from here on
  try { sessionStorage.setItem('introSeen', '1'); } catch (e) {}

  const cx = cv.getContext('2d');
  const logo = document.getElementById('stage-logo');
  const shakeEl = document.getElementById('stage-inner');
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  let W, H, P, R, D; // size, impact point, coin radius, diagonal

  function measure() {
    W = innerWidth; H = innerHeight; D = Math.hypot(W, H);
    cv.width = W * DPR; cv.height = H * DPR;
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const r = logo.getBoundingClientRect();
    P = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    R = r.width / 2;
  }
  measure();

  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const out3 = t => 1 - Math.pow(1 - t, 3);
  const out5 = t => 1 - Math.pow(1 - t, 5);

  const stars = Array.from({ length: Math.round(W * H / 3200) }, () => ({
    x: rnd(0, W), y: rnd(0, H), r: rnd(.3, 1.4), a: rnd(.2, .95), tw: rnd(0, 6)
  }));
  const start = { x: W * .94, y: -H * .04 };
  const T_FALL = 1150;               // meteor in flight
  const T_TEAR = 560;                // fast ring: tears the sky open
  const T_DUST = 1100;               // slow dust wave rolling over the page
  const T_GATHER = 850;              // embers settle into the coin
  const smoke = [], trailSparks = [], sparks = [], rocks = [], embers = [];
  let impacted = false, done = false, revealed = false, t0 = performance.now();

  function boom() {
    impacted = true;
    for (let i = 0; i < 140; i++) {                       // streaking sparks
      const a = rnd(0, Math.PI * 2), s = rnd(8, 26);
      sparks.push({ x: P.x, y: P.y, px: P.x, py: P.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, w: rnd(1, 2.6) });
    }
    for (let i = 0; i < 46; i++) {                        // tumbling rock chunks
      const a = rnd(0, Math.PI * 2), s = rnd(3, 11);
      rocks.push({ x: P.x, y: P.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: rnd(2, 5.5), rot: rnd(0, 6), vr: rnd(-.3, .3), life: 1 });
    }
    for (let i = 0; i < 230; i++) {                       // embers that become the coin's rim
      const a = rnd(0, Math.PI * 2), s = rnd(2, 12), home = rnd(0, Math.PI * 2);
      embers.push({
        x: P.x, y: P.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        hx: P.x + Math.cos(home) * R * rnd(.95, 1.05), hy: P.y + Math.sin(home) * R * rnd(.95, 1.05),
        r: rnd(.8, 2.3)
      });
    }
    if (navigator.vibrate) { try { navigator.vibrate([35, 40, 80]); } catch (e) {} }
  }

  function reveal() {
    revealed = true;
    root.classList.remove('intro');
    root.classList.add('intro-reveal');
    setTimeout(() => root.classList.remove('intro-reveal'), 3200);
  }

  function finish() {
    if (done) return;
    done = true;
    root.classList.remove('intro');        // skipped before the reveal: show it all at once
    if (shakeEl) shakeEl.style.transform = '';
    cv.style.transition = 'opacity .35s'; cv.style.opacity = '0';
    setTimeout(() => { cv.remove(); afterglow(); }, 380);
  }

  function frame(now) {
    if (done) return;
    const t = now - t0;
    const it = t - T_FALL;                                   // time since impact
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    cx.clearRect(0, 0, W, H);

    // ── screen shake ──
    if (impacted && it < 650) {
      const a = Math.pow(1 - it / 650, 2) * 16, sx = rnd(-a, a), sy = rnd(-a, a);
      cx.translate(sx, sy);
      if (shakeEl) shakeEl.style.transform = `translate(${(sx * .6).toFixed(1)}px, ${(sy * .6).toFixed(1)}px)`;
    } else if (shakeEl && shakeEl.style.transform) shakeEl.style.transform = '';

    const k = clamp01(t / T_FALL), e = Math.pow(k, 2.3);   // meteor progress (accelerating)
    const mx = start.x + (P.x - start.x) * e, my = start.y + (P.y - start.y) * e;

    // ── sky, lit orange by the approaching fire, torn open by the shock ring ──
    const tear = impacted ? out5(clamp01(it / T_TEAR)) * D * 1.08 : 0;
    cx.save();
    cx.fillStyle = '#08080A'; cx.fillRect(-20, -20, W + 40, H + 40);
    const glow = impacted ? 0 : Math.pow(k, 4);
    if (glow > 0) {
      const lg = cx.createRadialGradient(mx, my, 0, mx, my, D * .75);
      lg.addColorStop(0, `rgba(255,120,40,${.45 * glow})`); lg.addColorStop(1, 'rgba(120,20,10,0)');
      cx.fillStyle = lg; cx.fillRect(-20, -20, W + 40, H + 40);
    }
    for (const s of stars) {
      cx.globalAlpha = s.a * (.55 + .45 * Math.sin(t / 380 + s.tw)) * (1 - glow * .6);
      cx.fillStyle = '#EBE7DD'; cx.beginPath(); cx.arc(s.x, s.y, s.r, 0, 7); cx.fill();
    }
    cx.globalAlpha = 1;
    if (impacted) {
      cx.globalCompositeOperation = 'destination-out';
      const g = cx.createRadialGradient(P.x, P.y, tear * .86, P.x, P.y, tear);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      cx.fillStyle = g; cx.beginPath(); cx.arc(P.x, P.y, tear, 0, 7); cx.fill();
      cx.globalCompositeOperation = 'source-over';
    }
    cx.restore();

    // ── meteor: grows from a far spark, sheds smoke and embers ──
    if (!impacted) {
      const dx = P.x - start.x, dy = P.y - start.y, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
      const scale = Math.min(1.8, Math.max(1, W / 520));   // bigger screens get a bigger rock
      const size = (2.5 + 30 * e) * scale;
      if (Math.random() < .8) smoke.push({ x: mx - ux * size * .6, y: my - uy * size * .6, r: size * rnd(.5, .9), life: 1 });
      for (let i = 0; i < 2; i++) trailSparks.push({ x: mx, y: my, vx: -ux * rnd(1, 4) + rnd(-1.2, 1.2), vy: -uy * rnd(1, 4) + rnd(-1.2, 1.2), life: 1 });
      for (let i = smoke.length - 1; i >= 0; i--) {            // smoke (under the fire)
        const s = smoke[i]; s.life -= .018; s.r += .35;
        if (s.life <= 0) { smoke.splice(i, 1); continue; }
        cx.globalAlpha = s.life * .22; cx.fillStyle = '#6E655C';
        cx.beginPath(); cx.arc(s.x, s.y, s.r, 0, 7); cx.fill();
      }
      cx.globalAlpha = 1;
      const tail = (40 + 520 * e) * scale;
      const tg = cx.createLinearGradient(mx, my, mx - ux * tail, my - uy * tail);
      tg.addColorStop(0, 'rgba(255,250,230,1)'); tg.addColorStop(.18, 'rgba(255,170,70,.85)');
      tg.addColorStop(.55, 'rgba(210,50,30,.45)'); tg.addColorStop(1, 'rgba(120,20,10,0)');
      cx.strokeStyle = tg; cx.lineCap = 'round';
      cx.lineWidth = size * 1.1; cx.beginPath(); cx.moveTo(mx, my); cx.lineTo(mx - ux * tail, my - uy * tail); cx.stroke();
      cx.lineWidth = size * .35; cx.strokeStyle = 'rgba(255,245,220,.9)';
      cx.beginPath(); cx.moveTo(mx, my); cx.lineTo(mx - ux * tail * .35, my - uy * tail * .35); cx.stroke();
      const hg = cx.createRadialGradient(mx, my, 0, mx, my, size * 3.2);
      hg.addColorStop(0, 'rgba(255,255,245,1)'); hg.addColorStop(.22, 'rgba(255,200,110,.9)');
      hg.addColorStop(.55, 'rgba(255,100,40,.35)'); hg.addColorStop(1, 'rgba(255,60,20,0)');
      cx.fillStyle = hg; cx.beginPath(); cx.arc(mx, my, size * 3.2, 0, 7); cx.fill();
      if (k >= 1) boom();
    }
    for (let i = trailSparks.length - 1; i >= 0; i--) {
      const s = trailSparks[i]; s.x += s.vx; s.y += s.vy; s.vy += .04; s.life -= .035;
      if (s.life <= 0) { trailSparks.splice(i, 1); continue; }
      cx.globalAlpha = s.life; cx.fillStyle = s.life > .5 ? '#FFD08A' : '#E0602F';
      cx.fillRect(s.x, s.y, 2, 2);
    }
    cx.globalAlpha = 1;

    if (impacted) {
      // ── flash: white-hot hold, then a warm bloom ──
      const flash = it < 90 ? 1 : Math.max(0, 1 - (it - 90) / 380);
      if (flash > 0) {
        const fg = cx.createRadialGradient(P.x, P.y, 0, P.x, P.y, D * .9);
        fg.addColorStop(0, `rgba(255,255,250,${flash})`);
        fg.addColorStop(.35, `rgba(255,225,190,${flash * .85})`);
        fg.addColorStop(1, `rgba(255,170,110,${flash * .45})`);
        cx.fillStyle = fg; cx.fillRect(-20, -20, W + 40, H + 40);
      }
      // ── crater glow under the coin ──
      const cg = Math.max(0, 1 - it / 1300);
      if (cg > 0) {
        cx.globalCompositeOperation = 'lighter';
        const g = cx.createRadialGradient(P.x, P.y, R * .2, P.x, P.y, R * 2.4);
        g.addColorStop(0, `rgba(255,140,60,${.5 * cg})`); g.addColorStop(1, 'rgba(255,60,20,0)');
        cx.fillStyle = g; cx.beginPath(); cx.arc(P.x, P.y, R * 2.4, 0, 7); cx.fill();
        cx.globalCompositeOperation = 'source-over';
      }
      // ── fast tear ring ──
      const tt = clamp01(it / T_TEAR);
      if (tt < 1) {
        cx.strokeStyle = `rgba(255,245,225,${.9 * (1 - tt)})`; cx.lineWidth = 2.5 + 6 * (1 - tt);
        cx.beginPath(); cx.arc(P.x, P.y, tear * .93, 0, 7); cx.stroke();
        cx.strokeStyle = `rgba(224,69,69,${.8 * (1 - tt)})`; cx.lineWidth = 10 * (1 - tt) + 2;
        cx.beginPath(); cx.arc(P.x, P.y, tear * .86, 0, 7); cx.stroke();
      }
      // ── slow dust wave over the revealed page ──
      const dt = clamp01((it - 60) / T_DUST);
      if (dt > 0 && dt < 1) {
        const dr = out3(dt) * D * .95, band = 60 + 120 * dt;
        const g = cx.createRadialGradient(P.x, P.y, Math.max(0, dr - band), P.x, P.y, dr);
        g.addColorStop(0, 'rgba(120,90,60,0)'); g.addColorStop(.7, `rgba(120,90,60,${.28 * (1 - dt)})`);
        g.addColorStop(1, 'rgba(120,90,60,0)');
        cx.fillStyle = g; cx.beginPath(); cx.arc(P.x, P.y, dr, 0, 7); cx.fill();
      }
      // ── streaking sparks ──
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]; s.px = s.x; s.py = s.y;
        s.vx *= .93; s.vy = s.vy * .93 + .12; s.x += s.vx; s.y += s.vy; s.life -= .022;
        if (s.life <= 0) { sparks.splice(i, 1); continue; }
        cx.globalAlpha = s.life; cx.strokeStyle = s.life > .6 ? '#FFE2B0' : (s.life > .3 ? '#FF8A3D' : '#B8321F');
        cx.lineWidth = s.w; cx.beginPath(); cx.moveTo(s.px - s.vx * 1.6, s.py - s.vy * 1.6); cx.lineTo(s.x, s.y); cx.stroke();
      }
      // ── tumbling rocks ──
      for (let i = rocks.length - 1; i >= 0; i--) {
        const r = rocks[i]; r.vx *= .955; r.vy = r.vy * .955 + .18; r.x += r.vx; r.y += r.vy; r.rot += r.vr; r.life -= .012;
        if (r.life <= 0) { rocks.splice(i, 1); continue; }
        cx.save(); cx.translate(r.x, r.y); cx.rotate(r.rot); cx.globalAlpha = Math.min(1, r.life * 1.4);
        cx.fillStyle = '#2E2925'; cx.beginPath();
        cx.moveTo(-r.r, -r.r * .6); cx.lineTo(r.r * .7, -r.r); cx.lineTo(r.r, r.r * .5); cx.lineTo(-r.r * .4, r.r); cx.closePath(); cx.fill();
        cx.fillStyle = 'rgba(255,120,50,.5)'; cx.fillRect(-r.r * .3, -r.r * .3, r.r * .5, r.r * .5);
        cx.restore();
      }
      // ── embers gather into the coin's rim ──
      const g = clamp01((it - 320) / T_GATHER), gather = out3(g);
      for (const d of embers) {
        d.vx *= .9; d.vy *= .9; d.x += d.vx; d.y += d.vy;
        if (gather > 0) { d.x += (d.hx - d.x) * gather * .35; d.y += (d.hy - d.y) * gather * .35; }
        cx.globalAlpha = Math.max(0, 1 - Math.max(0, g - .75) / .25);
        cx.fillStyle = gather < .4 ? '#FFB060' : '#E04545';
        cx.beginPath(); cx.arc(d.x, d.y, d.r, 0, 7); cx.fill();
      }
      cx.globalAlpha = 1;
      if (it > 260 && !revealed) reveal();
      if (it > 320 + T_GATHER + 200) { finish(); return; }
    }
    requestAnimationFrame(frame);
  }

  ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach(ev =>
    window.addEventListener(ev, finish, { once: true, passive: true }));
  addEventListener('resize', () => { if (!done) measure(); });
  requestAnimationFrame(frame);

  // ── Afterglow: a few embers drift up through the empty lower screen ──
  function afterglow() {
    const stage = document.getElementById('logo-stage');
    if (!stage) return;
    const ec = document.createElement('canvas');
    ec.id = 'embers'; ec.setAttribute('aria-hidden', 'true');
    stage.appendChild(ec);
    const c = ec.getContext('2d');
    let w, h;
    const size = () => { w = ec.clientWidth; h = ec.clientHeight; ec.width = w * DPR; ec.height = h * DPR; c.setTransform(DPR, 0, 0, DPR, 0, 0); };
    size(); addEventListener('resize', size);
    const E = Array.from({ length: 30 }, () => ({ x: rnd(0, w), y: rnd(0, h), v: rnd(.12, .45), r: rnd(.6, 1.9), ph: rnd(0, 6), red: Math.random() < .6 }));
    (function step(now) {
      if (getComputedStyle(stage).display === 'none' || window.scrollY > innerHeight) { ec.remove(); return; }
      c.clearRect(0, 0, w, h);
      for (const e of E) {
        e.y -= e.v; e.x += Math.sin(now / 1500 + e.ph) * .25;
        if (e.y < 0) { e.y = h; e.x = rnd(0, w); }
        c.globalAlpha = .35 + .35 * Math.sin(now / 600 + e.ph);
        c.fillStyle = e.red ? '#E04545' : '#C9A27A';
        c.beginPath(); c.arc(e.x, e.y, e.r, 0, 7); c.fill();
      }
      requestAnimationFrame(step);
    })(performance.now());
  }
})();
