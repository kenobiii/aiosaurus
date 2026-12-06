// "The Impact" — opening sequence.
// A meteor crosses a night sky, strikes where the logo sits, and its
// shockwave wipes the dark away to reveal the page. The debris gathers
// into the coin, then the words arrive. Plays once per visit, any tap or
// key skips it, and it never runs for reduced-motion visitors (the <head>
// snippet only adds .intro when it should play).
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
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  let W, H, P, R; // size, impact point, coin radius

  function measure() {
    W = innerWidth; H = innerHeight;
    cv.width = W * DPR; cv.height = H * DPR;
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const r = logo.getBoundingClientRect();
    P = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    R = r.width / 2;
  }
  measure();

  const rnd = (a, b) => a + Math.random() * (b - a);
  const ease = t => t * t * t;                       // meteor accelerates
  const out = t => 1 - Math.pow(1 - t, 3);

  const stars = Array.from({ length: Math.round(W * H / 4000) }, () => ({
    x: rnd(0, W), y: rnd(0, H), r: rnd(.3, 1.3), a: rnd(.25, .9), tw: rnd(0, 6)
  }));
  const start = { x: W + 60, y: -H * .18 };
  const T_FALL = 950, T_WAVE = 700, T_GATHER = 850;
  const sparks = [], debris = [];
  let impacted = false, done = false, t0 = performance.now();

  function boom() {
    impacted = true;
    for (let i = 0; i < 260; i++) {
      const a = rnd(0, Math.PI * 2), s = rnd(2, 14);
      const home = rnd(0, Math.PI * 2);
      debris.push({
        x: P.x, y: P.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        hx: P.x + Math.cos(home) * R * rnd(.94, 1.04), hy: P.y + Math.sin(home) * R * rnd(.94, 1.04),
        r: rnd(.8, 2.4), hot: Math.random() < .55
      });
    }
    if (navigator.vibrate) { try { navigator.vibrate(18); } catch (e) {} }
  }

  function reveal() {
    root.classList.remove('intro');
    root.classList.add('intro-reveal');
    setTimeout(() => root.classList.remove('intro-reveal'), 2600);
  }

  function finish() {
    if (done) return;
    done = true;
    root.classList.remove('intro');       // skipped before the reveal: show it all at once
    cv.style.transition = 'opacity .35s'; cv.style.opacity = '0';
    setTimeout(() => { cv.remove(); embers(); }, 380);
  }

  function frame(now) {
    if (done) return;
    const t = now - t0;
    cx.clearRect(0, 0, W, H);

    // ── sky (dark until the shockwave clears it) ──
    const waveT = impacted ? Math.min(1, (t - T_FALL) / T_WAVE) : 0;
    const waveR = out(waveT) * Math.hypot(W, H) * 1.05;
    cx.save();
    cx.fillStyle = '#0A0A0A'; cx.fillRect(0, 0, W, H);
    for (const s of stars) {
      cx.globalAlpha = s.a * (.6 + .4 * Math.sin(t / 400 + s.tw));
      cx.fillStyle = '#EBE7DD'; cx.beginPath(); cx.arc(s.x, s.y, s.r, 0, 7); cx.fill();
    }
    cx.globalAlpha = 1;
    if (impacted) {                       // punch the revealed disc out of the sky
      cx.globalCompositeOperation = 'destination-out';
      const g = cx.createRadialGradient(P.x, P.y, waveR * .82, P.x, P.y, waveR);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      cx.fillStyle = g; cx.beginPath(); cx.arc(P.x, P.y, waveR, 0, 7); cx.fill();
      cx.globalCompositeOperation = 'source-over';
    }
    cx.restore();

    // ── meteor ──
    if (!impacted) {
      const k = Math.min(1, t / T_FALL), e = ease(k);
      const x = start.x + (P.x - start.x) * e, y = start.y + (P.y - start.y) * e;
      const dx = P.x - start.x, dy = P.y - start.y, len = Math.hypot(dx, dy);
      const ux = dx / len, uy = dy / len, tail = 60 + 260 * e;
      const tg = cx.createLinearGradient(x, y, x - ux * tail, y - uy * tail);
      tg.addColorStop(0, 'rgba(255,240,210,.95)'); tg.addColorStop(.25, 'rgba(255,140,50,.7)');
      tg.addColorStop(.7, 'rgba(187,33,33,.35)'); tg.addColorStop(1, 'rgba(187,33,33,0)');
      cx.strokeStyle = tg; cx.lineCap = 'round';
      cx.lineWidth = 7; cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x - ux * tail, y - uy * tail); cx.stroke();
      const hg = cx.createRadialGradient(x, y, 0, x, y, 26);
      hg.addColorStop(0, 'rgba(255,255,240,1)'); hg.addColorStop(.3, 'rgba(255,170,70,.8)'); hg.addColorStop(1, 'rgba(255,90,30,0)');
      cx.fillStyle = hg; cx.beginPath(); cx.arc(x, y, 26, 0, 7); cx.fill();
      if (Math.random() < .9) sparks.push({ x, y, vx: -ux * rnd(.5, 2) + rnd(-.6, .6), vy: -uy * rnd(.5, 2) + rnd(-.6, .6), life: 1 });
      if (k >= 1) boom();
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]; s.x += s.vx; s.y += s.vy; s.life -= .04;
      if (s.life <= 0) { sparks.splice(i, 1); continue; }
      cx.globalAlpha = s.life; cx.fillStyle = '#FFB060'; cx.fillRect(s.x, s.y, 2, 2);
    }
    cx.globalAlpha = 1;

    // ── impact: flash, shock ring, debris that gathers into the coin ──
    if (impacted) {
      const it = t - T_FALL;
      const flash = Math.max(0, 1 - it / 260);
      if (flash > 0) {
        const fg = cx.createRadialGradient(P.x, P.y, 0, P.x, P.y, Math.max(W, H) * .8);
        fg.addColorStop(0, `rgba(255,248,235,${flash})`); fg.addColorStop(1, `rgba(255,200,150,${flash * .25})`);
        cx.fillStyle = fg; cx.fillRect(0, 0, W, H);
      }
      if (waveT < 1) {
        cx.strokeStyle = `rgba(224,69,69,${.85 * (1 - waveT)})`; cx.lineWidth = 3 + 10 * (1 - waveT);
        cx.beginPath(); cx.arc(P.x, P.y, waveR * .9, 0, 7); cx.stroke();
        cx.strokeStyle = `rgba(255,210,160,${.6 * (1 - waveT)})`; cx.lineWidth = 2;
        cx.beginPath(); cx.arc(P.x, P.y, waveR * .97, 0, 7); cx.stroke();
      }
      const g = Math.max(0, Math.min(1, (it - 280) / T_GATHER));   // 0 = flying out, 1 = home
      const gather = out(g);
      for (const d of debris) {
        d.vx *= .9; d.vy *= .9; d.x += d.vx; d.y += d.vy;
        const x = d.x + (d.hx - d.x) * gather, y = d.y + (d.hy - d.y) * gather;
        if (gather > 0) { d.x = x; d.y = y; }
        cx.globalAlpha = Math.max(0, 1 - Math.max(0, g - .7) / .3);
        cx.fillStyle = d.hot ? (gather < .5 ? '#FF9A4A' : '#E04545') : '#3A3632';
        cx.beginPath(); cx.arc(d.x, d.y, d.r, 0, 7); cx.fill();
      }
      cx.globalAlpha = 1;
      if (it > 300 && root.classList.contains('intro')) reveal();
      if (it > 280 + T_GATHER + 150) { finish(); return; }
    }
    requestAnimationFrame(frame);
  }

  ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach(ev =>
    window.addEventListener(ev, finish, { once: true, passive: true }));
  addEventListener('resize', () => { if (!done) measure(); });
  requestAnimationFrame(frame);

  // ── Afterglow: a few embers drift up through the empty lower screen ──
  function embers() {
    const stage = document.getElementById('logo-stage');
    if (!stage) return;
    const ec = document.createElement('canvas');
    ec.id = 'embers'; ec.setAttribute('aria-hidden', 'true');
    stage.appendChild(ec);
    const c = ec.getContext('2d');
    let w, h;
    const size = () => { w = ec.clientWidth; h = ec.clientHeight; ec.width = w * DPR; ec.height = h * DPR; c.setTransform(DPR, 0, 0, DPR, 0, 0); };
    size(); addEventListener('resize', size);
    const E = Array.from({ length: 26 }, () => ({ x: rnd(0, w), y: rnd(0, h), v: rnd(.12, .45), r: rnd(.6, 1.8), ph: rnd(0, 6), red: Math.random() < .6 }));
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
