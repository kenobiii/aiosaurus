// "The Impact" — opening sequence, realistic pass.
// A distant spark grows into a burning meteor whose plume is made of
// soft, cooling fire puffs. It strikes where the logo sits: a bloom of
// light, a photographic fireball (generated offline, blended as light),
// volumetric fire and smoke built from noise sprites, and embers at
// different depths. Once the fire has bloomed against the night, the
// shock tears the sky open to reveal the page; smoke drifts over it as
// dust while the coin cools. Plays once per visit; any tap,
// key or scroll skips; never for reduced motion or deep links (the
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
  let W, H, P, R, D, S; // size, impact point, coin radius, diagonal, scale

  function measure() {
    W = innerWidth; H = innerHeight; D = Math.hypot(W, H);
    S = Math.min(1.8, Math.max(1, W / 520));
    cv.width = W * DPR; cv.height = H * DPR;
    const r = logo.getBoundingClientRect();
    P = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    R = r.width / 2;
  }
  measure();

  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const out3 = t => 1 - Math.pow(1 - t, 3);
  const out5 = t => 1 - Math.pow(1 - t, 5);

  // ── Sprites: soft cloudy puffs from value noise, tinted once up front ──
  function puff(size, seed) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'), img = g.createImageData(size, size);
    const N = 8, grid = [];
    let s = seed * 9301 + 49297;
    const rand = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < (N + 1) * (N + 1) * 3; i++) grid.push(rand());
    const val = (x, y, o) => {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
      const at = (a, b) => grid[(((b % N) * (N + 1) + (a % N)) + o * (N + 1) * (N + 1))];
      const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      return (at(xi, yi) * (1 - u) + at(xi + 1, yi) * u) * (1 - v) + (at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u) * v;
    };
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const nx = x / size, ny = y / size;
      const n = val(nx * 3, ny * 3, 0) * .55 + val(nx * 6, ny * 6, 1) * .3 + val(nx * 12, ny * 12, 2) * .15;
      const d = Math.hypot(nx - .5, ny - .5) * 2;
      const a = clamp01((1 - d) * 1.6) * clamp01(n * 1.7 - .35);
      const i = (y * size + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = a * 255;
    }
    g.putImageData(img, 0, 0);
    return c;
  }
  function tint(src, color) {
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const g = c.getContext('2d'); g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
    return c;
  }
  function emberSprite(core, mid) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, core); gr.addColorStop(.22, core); gr.addColorStop(.45, mid); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c;
  }
  const BASE = [puff(96, 1), puff(96, 2), puff(96, 3)];
  const FIRE = ['#FFF1CF', '#FFC25A', '#FF7A2A', '#B8331A'].map(c => BASE.map(b => tint(b, c)));
  const SMOKE = BASE.map(b => tint(b, '#2C2622'));
  const EMBER = [emberSprite('#FFC066', 'rgba(255,120,40,.35)'), emberSprite('#D8402A', 'rgba(190,40,25,.3)')];
  const fireball = new Image(); fireball.src = '/intro/fireball.webp';
  // Earth below: the meteor is falling toward it (wide or tall photo to suit the screen)
  const earth = new Image(); earth.src = W >= H ? '/intro/earth-wide.webp' : '/intro/earth-tall.webp';

  const stars = Array.from({ length: Math.round(W * H / 3200) }, () => ({
    x: rnd(0, W), y: rnd(0, H), r: rnd(.3, 1.4), a: rnd(.2, .95), tw: rnd(0, 6)
  }));
  const start = { x: W * .94, y: -H * .04 };
  const T_FALL = 1150;   // meteor in flight
  const T_HOLD = 650;    // fire blooms against the night before the sky tears
  const T_TEAR = 760;    // the sky is torn away
  const T_SETTLE = 900;  // fire and smoke settle before the canvas fades
  const fire = [], smoke = [], embers = [];
  let impacted = false, done = false, revealed = false, t0 = performance.now();

  function spawnFire(x, y, vx, vy, size, life) { fire.push({ x, y, vx, vy, size, life, max: life, v: (Math.random() * 3) | 0, rot: rnd(0, 6), vr: rnd(-.02, .02) }); }
  function spawnSmoke(x, y, vx, vy, size, life, a) { smoke.push({ x, y, vx, vy, size, life, max: life, v: (Math.random() * 3) | 0, rot: rnd(0, 6), vr: rnd(-.01, .01), a }); }

  function boom() {
    impacted = true;
    for (let i = 0; i < 70; i++) {                         // fire mass bursting outward
      const a = rnd(0, Math.PI * 2), sp = rnd(1.5, 7) * S;
      spawnFire(P.x, P.y, Math.cos(a) * sp, Math.sin(a) * sp, rnd(26, 70) * S, rnd(.6, 1.15));
    }
    for (let i = 0; i < 46; i++) {                         // smoke shell
      const a = rnd(0, Math.PI * 2), sp = rnd(1, 4.5) * S;
      spawnSmoke(P.x + Math.cos(a) * 20, P.y + Math.sin(a) * 20, Math.cos(a) * sp, Math.sin(a) * sp - .3, rnd(40, 90) * S, rnd(1.4, 2.4), rnd(.35, .6));
    }
    for (let i = 0; i < 150; i++) {                        // embers at different depths
      const z = rnd(.35, 1.7), a = rnd(0, Math.PI * 2), sp = rnd(3, 16) * z * S;
      embers.push({ x: P.x, y: P.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rnd(0, 3), z, life: rnd(.8, 1.6), max: 0, red: Math.random() < .45 });
    }
    embers.forEach(e => e.max = e.life);
    if (navigator.vibrate) { try { navigator.vibrate([35, 40, 90]); } catch (e) {} }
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
    cv.style.transition = 'opacity .45s'; cv.style.opacity = '0';
    setTimeout(() => { cv.remove(); afterglow(); }, 480);
  }

  const stage = c => c < .25 ? 0 : c < .5 ? 1 : c < .75 ? 2 : 3;  // fire colour by age

  function frame(now) {
    if (done) return;
    const t = now - t0, it = t - T_FALL;
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    cx.clearRect(0, 0, W, H);

    if (impacted && it < 700) {                            // camera shake
      const a = Math.pow(1 - it / 700, 2) * 11, sx = rnd(-a, a), sy = rnd(-a, a);
      cx.translate(sx, sy);
      if (shakeEl) shakeEl.style.transform = `translate(${(sx * .5).toFixed(1)}px, ${(sy * .5).toFixed(1)}px)`;
    } else if (shakeEl && shakeEl.style.transform) shakeEl.style.transform = '';

    const k = clamp01(t / T_FALL), e = Math.pow(k, 2.3);
    const mx = start.x + (P.x - start.x) * e, my = start.y + (P.y - start.y) * e;

    // ── night sky, lit by the approaching fire, torn away after the bloom ──
    const tt = impacted ? clamp01((it - T_HOLD) / T_TEAR) : 0;
    const tear = out5(tt) * D * 1.15;
    const glow = impacted ? Math.max(0, 1 - it / 900) : Math.pow(k, 4);
    cx.save();
    cx.fillStyle = '#07070A'; cx.fillRect(-20, -20, W + 40, H + 40);
    if (glow > 0) {
      const gx = impacted ? P.x : mx, gy = impacted ? P.y : my;
      const lg = cx.createRadialGradient(gx, gy, 0, gx, gy, D * .8);
      lg.addColorStop(0, `rgba(255,120,45,${.42 * glow})`); lg.addColorStop(1, 'rgba(90,15,8,0)');
      cx.fillStyle = lg; cx.fillRect(-20, -20, W + 40, H + 40);
    }
    for (const s of stars) {
      cx.globalAlpha = s.a * (.55 + .45 * Math.sin(t / 380 + s.tw)) * (1 - glow * .7);
      cx.fillStyle = '#EBE7DD'; cx.beginPath(); cx.arc(s.x, s.y, s.r, 0, 7); cx.fill();
    }
    cx.globalAlpha = 1;
    if (earth.complete && earth.naturalWidth) {
      // cover-fit, anchored to the bottom; it creeps a little closer as the meteor falls
      const zoom = 1 + .05 * (impacted ? 1 : e);
      const sc = Math.max(W / earth.naturalWidth, H / earth.naturalHeight) * zoom;
      const ew = earth.naturalWidth * sc, eh = earth.naturalHeight * sc;
      cx.globalCompositeOperation = 'lighter';         // black space adds nothing: stars stay visible
      cx.globalAlpha = Math.min(1, t / 400);
      cx.drawImage(earth, (W - ew) / 2, H - eh, ew, eh);
      cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over';
    }
    if (tt > 0) {
      cx.globalCompositeOperation = 'destination-out';
      const g = cx.createRadialGradient(P.x, P.y, tear * .84, P.x, P.y, tear);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      cx.fillStyle = g; cx.beginPath(); cx.arc(P.x, P.y, tear, 0, 7); cx.fill();
      cx.globalCompositeOperation = 'source-over';
      if (tt < 1) {                                        // faint refraction band, not a drawn ring
        const b = cx.createRadialGradient(P.x, P.y, tear * .8, P.x, P.y, tear * .9);
        b.addColorStop(0, 'rgba(255,236,210,0)'); b.addColorStop(.5, `rgba(255,236,210,${.22 * (1 - tt)})`); b.addColorStop(1, 'rgba(255,236,210,0)');
        cx.fillStyle = b; cx.beginPath(); cx.arc(P.x, P.y, tear * .9, 0, 7); cx.fill();
      }
    }
    cx.restore();

    // ── meteor: a plume of cooling fire and trailing smoke ──
    if (!impacted) {
      const size = (3 + 26 * e) * S;
      const dx = P.x - start.x, dy = P.y - start.y, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
      for (let i = 0; i < 3; i++) spawnFire(mx + rnd(-2, 2), my + rnd(-2, 2), -ux * rnd(.6, 2.4) * S + rnd(-.4, .4), -uy * rnd(.6, 2.4) * S + rnd(-.4, .4), size * rnd(1.4, 2.4), rnd(.28, .5));
      if (Math.random() < .7) spawnSmoke(mx - ux * size, my - uy * size, -ux * .6 + rnd(-.3, .3), -uy * .6 - .2, size * rnd(1.6, 2.6), rnd(.9, 1.5), .4);
      if (k >= 1) boom();
    }

    // ── smoke (normal blend, under the fire) ──
    for (let i = smoke.length - 1; i >= 0; i--) {
      const p = smoke[i]; p.life -= 1 / 60;
      if (p.life <= 0) { smoke.splice(i, 1); continue; }
      p.vx *= .965; p.vy = p.vy * .965 - .012; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.size *= 1.012;
      const age = 1 - p.life / p.max;
      cx.save(); cx.globalAlpha = p.a * Math.sin(Math.PI * Math.min(1, age * 1.2 + .08));
      cx.translate(p.x, p.y); cx.rotate(p.rot); cx.drawImage(SMOKE[p.v], -p.size / 2, -p.size / 2, p.size, p.size); cx.restore();
    }

    // ── light: fire puffs, fireball, flash, embers (additive) ──
    cx.globalCompositeOperation = 'lighter';
    for (let i = fire.length - 1; i >= 0; i--) {
      const p = fire[i]; p.life -= 1 / 60;
      if (p.life <= 0) { fire.splice(i, 1); continue; }
      p.vx *= .93; p.vy = p.vy * .93 - .03; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.size *= 1.018;
      const age = 1 - p.life / p.max;
      cx.save(); cx.globalAlpha = (1 - age) * .85;
      cx.translate(p.x, p.y); cx.rotate(p.rot);
      cx.drawImage(FIRE[stage(age)][p.v], -p.size / 2, -p.size / 2, p.size, p.size); cx.restore();
    }
    if (!impacted) {                                       // meteor head
      const size = (3 + 26 * e) * S;
      const hg = cx.createRadialGradient(mx, my, 0, mx, my, size * 2.6);
      hg.addColorStop(0, 'rgba(255,255,245,1)'); hg.addColorStop(.25, 'rgba(255,205,120,.8)'); hg.addColorStop(1, 'rgba(255,90,30,0)');
      cx.fillStyle = hg; cx.beginPath(); cx.arc(mx, my, size * 2.6, 0, 7); cx.fill();
    }
    if (impacted) {
      if (fireball.complete && fireball.naturalWidth && it < 1200) {   // photographic fireball
        const f = clamp01(it / 1200), sz = R * (1.1 + 5.2 * out3(f)) * Math.max(1, S * .8);
        cx.save(); cx.globalAlpha = f < .12 ? f / .12 : Math.pow(1 - (f - .12) / .88, 1.6);
        cx.translate(P.x, P.y); cx.rotate(f * .25); cx.drawImage(fireball, -sz / 2, -sz / 2, sz, sz); cx.restore();
      }
      const fl = Math.max(0, 1 - it / 320);                // bloom of light, not a white card
      if (fl > 0) {
        const fg = cx.createRadialGradient(P.x, P.y, 0, P.x, P.y, D * (.25 + .45 * (1 - fl)));
        fg.addColorStop(0, `rgba(255,250,235,${fl})`); fg.addColorStop(.4, `rgba(255,190,120,${fl * .6})`); fg.addColorStop(1, 'rgba(255,120,60,0)');
        cx.fillStyle = fg; cx.fillRect(-20, -20, W + 40, H + 40);
      }
      cx.globalCompositeOperation = 'source-over';   // embers: solid cores, readable on night and on cream
      for (let i = embers.length - 1; i >= 0; i--) {
        const p = embers[i]; p.life -= 1 / 60;
        if (p.life <= 0) { embers.splice(i, 1); continue; }
        p.vx *= .955; p.vy = p.vy * .955 + .07 * p.z; p.x += p.vx; p.y += p.vy;
        const s = (2.5 + 9 * p.z * p.z) * (p.life / p.max * .6 + .4);
        cx.globalAlpha = Math.min(1, p.life / p.max * 1.5) * (p.z > 1.2 ? .55 : .95);
        cx.drawImage(EMBER[p.red ? 1 : 0], p.x - s / 2, p.y - s / 2, s, s);
      }
      cx.globalAlpha = 1;
      if (it > T_HOLD + 260 && !revealed) reveal();
      if (it > 420 + T_SETTLE + 450) { cx.globalCompositeOperation = 'source-over'; finish(); return; }
    }
    cx.globalCompositeOperation = 'source-over';
    requestAnimationFrame(frame);
  }

  ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach(ev =>
    window.addEventListener(ev, finish, { once: true, passive: true }));
  addEventListener('resize', () => { if (!done) measure(); });
  requestAnimationFrame(frame);

  // ── Afterglow: smoke keeps rising from the impact behind the logo, with
  //    embers drifting through it, until the visitor starts to scroll ──
  function afterglow() {
    const stageEl = document.getElementById('logo-stage');
    if (!stageEl) return;
    const ec = document.createElement('canvas');
    ec.id = 'embers'; ec.setAttribute('aria-hidden', 'true');
    stageEl.insertBefore(ec, stageEl.firstChild);          // behind the logo and the words
    const c = ec.getContext('2d');
    let w, h;
    const size = () => { w = ec.clientWidth; h = ec.clientHeight; ec.width = w * DPR; ec.height = h * DPR; c.setTransform(DPR, 0, 0, DPR, 0, 0); };
    size(); addEventListener('resize', size);
    const HAZE = BASE.map(b => tint(b, '#4A3F37'));
    // The aftermath: Earth stays at the bottom, faded, with the fresh impact site; the smoke rises from it
    const scar = new Image(); scar.src = w >= h ? '/intro/earth-impact-wide.webp' : '/intro/earth-impact-tall.webp';
    const scarStart = performance.now();
    let digi = null;
    function makeLayers() {                       // offscreen layers: planet (+pixels) and grid, and a pixelated copy
      const mk = () => { const cv = document.createElement('canvas'); cv.width = ec.width; cv.height = ec.height; return cv; };
      const cv = mk(), gcv = mk();
      const pix = document.createElement('canvas');
      pix.width = Math.max(8, Math.round(scar.naturalWidth / 13)); pix.height = Math.max(8, Math.round(scar.naturalHeight / 13));
      pix.getContext('2d').drawImage(scar, 0, 0, pix.width, pix.height);
      const blips = Array.from({ length: 40 }, () => ({ u: Math.random(), v: .1 + Math.random() * .9, period: 1600 + Math.random() * 2600, ph: Math.random() * 4000, red: Math.random() < .3 }));
      return { cv, ctx: cv.getContext('2d'), gcv, gctx: gcv.getContext('2d'), pix, blips };
    }
    addEventListener('resize', () => { digi = null; });
    // One continuous haze: soft puffs rise from below the screen, drift up past the
    // logo and thin out toward the top. Many large, faint, overlapping puffs blend
    // into a single seamless veil (no separate clumps).
    function wisp(seedAnywhere) {
      const life = rnd(18, 26);
      const y = seedAnywhere ? rnd(-.05, 1.1) * h : h * rnd(1.02, 1.2);
      return { x: rnd(-.2, 1.2) * w, y, vx: rnd(-.08, .08), vy: -rnd(.38, .7),
               size: rnd(200, 360) * S, grow: rnd(.08, .18) * S, rot: rnd(0, 6), vr: rnd(-.0015, .0015),
               v: (Math.random() * 3) | 0, life: seedAnywhere ? life * rnd(.25, .85) : life, max: life,
               peak: rnd(.1, .15), ph: rnd(0, 6) };
    }
    // fade by height: densest low on the screen, thinning to nothing near the top
    const heightFade = y => Math.max(0, Math.min(1, (y / h - .02) / .55));
    const W_ = Array.from({ length: 42 }, () => wisp(true));
    const E = Array.from({ length: 30 }, () => ({ x: rnd(0, w), y: rnd(h * .45, h), v: rnd(.12, .45), r: rnd(.6, 1.9), ph: rnd(0, 6), red: Math.random() < .6 }));
    let last = performance.now();
    (function step(now) {
      if (getComputedStyle(stageEl).display === 'none' || window.scrollY > innerHeight) { ec.remove(); return; }
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      ec.style.opacity = String(Math.max(0, 1 - window.scrollY / (innerHeight * .22)));   // clears as soon as the scroll starts
      c.clearRect(0, 0, w, h);
      if (scar.complete && scar.naturalWidth) {
        // keep the planet low: its horizon sits about two-thirds of the way down, below the button
        const hz = w >= h ? .37 : .40;
        const sc = Math.max(w / scar.naturalWidth, h / scar.naturalHeight) * (w >= h ? 1 : 1.05);
        const ew = scar.naturalWidth * sc, eh = scar.naturalHeight * sc, ex = (w - ew) / 2;
        const ey = h * (w >= h ? .7 : .64) - hz * eh;
        const fadeIn = Math.min(1, (now - scarStart) / 1400);
        const cxp = ex + ew * (w >= h ? .542 : .55), cyp = ey + eh * (w >= h ? .575 : .645);
        const horizonY = ey + hz * eh;
        const age = now - scarStart;
        // ── the world turns digital: a wave spreads from the crash site; behind it the planet
        //    becomes pixels under a perspective grid ──
        if (!digi) digi = makeLayers();
        const R = Math.max(0, Math.min(1, (age - 700) / 4200));
        const wave = (1 - Math.pow(1 - R, 3)) * w * 1.35;
        const L = digi, o = L.ctx;
        o.setTransform(DPR, 0, 0, DPR, 0, 0); o.clearRect(0, 0, w, h);
        o.globalCompositeOperation = 'source-over'; o.globalAlpha = 1;
        o.drawImage(scar, ex, ey, ew, eh);
        if (wave > 0) {
          o.save(); o.beginPath(); o.ellipse(cxp, cyp, wave, wave * .42, 0, 0, 7); o.clip();
          o.globalCompositeOperation = 'source-atop'; o.imageSmoothingEnabled = false;
          o.drawImage(L.pix, ex, ey, ew, eh);                                  // pixelated planet
          o.imageSmoothingEnabled = true; o.restore();
        }
        c.globalAlpha = .46 * fadeIn; c.drawImage(L.cv, 0, 0, w, h); c.globalAlpha = 1;
        // grid layer, masked to the planet
        const gctx = L.gctx; gctx.setTransform(DPR, 0, 0, DPR, 0, 0); gctx.clearRect(0, 0, w, h);
        if (wave > 0) {
          gctx.save(); gctx.beginPath(); gctx.ellipse(cxp, cyp, wave, wave * .42, 0, 0, 7); gctx.clip();
          gctx.strokeStyle = 'rgba(235,246,255,.9)'; gctx.lineWidth = 1;
          const vpY = horizonY - (h - horizonY) * .9, rows = 11, drift = (age / 2600) % 1;
          for (let i = 0; i <= rows; i++) {                                    // receding rows (denser near the horizon)
            const f = Math.pow((i + drift) / rows, 2.1), y = horizonY + (h - horizonY) * f;
            gctx.globalAlpha = .25 + .55 * f; gctx.beginPath(); gctx.moveTo(0, y); gctx.lineTo(w, y); gctx.stroke();
          }
          for (let k = -14; k <= 14; k++) {                                    // columns converging on a far vanishing point
            gctx.globalAlpha = .55; gctx.beginPath();
            gctx.moveTo(cxp + k * w * .015, horizonY); gctx.lineTo(cxp + (k * w * .16), h + (h - horizonY));
            gctx.stroke();
          }
          for (const b of L.blips) {                                           // cells of data lighting up
            const life = ((now + b.ph) % b.period) / b.period;
            if (life > .35) continue;
            const x = cxp + (b.u - .5) * w * 1.6, y = horizonY + (h - horizonY) * b.v * b.v;
            if (((x - cxp) / wave) ** 2 + ((y - cyp) / (wave * .42)) ** 2 > 1) continue;
            const sz = 3 + 9 * b.v;
            gctx.globalAlpha = .9 * Math.sin(Math.PI * life / .35); gctx.fillStyle = b.red ? '#E04545' : '#EAF6FF';
            gctx.fillRect(x - sz / 2, y - sz / 4, sz, sz / 2);
          }
          gctx.restore();
          // the leading edge of the wave
          if (R < 1) {
            gctx.globalAlpha = (1 - R) * .95; gctx.strokeStyle = '#E04545'; gctx.lineWidth = 2.5;
            gctx.beginPath(); gctx.ellipse(cxp, cyp, wave, wave * .42, 0, 0, 7); gctx.stroke();
            gctx.globalAlpha = (1 - R) * .35; gctx.lineWidth = 9;
            gctx.beginPath(); gctx.ellipse(cxp, cyp, wave, wave * .42, 0, 0, 7); gctx.stroke();
          }
          gctx.globalAlpha = 1;
          gctx.globalCompositeOperation = 'destination-in';                   // keep it on the planet only
          gctx.drawImage(scar, ex, ey, ew, eh);
          gctx.globalCompositeOperation = 'source-over';
          c.globalAlpha = .75 * fadeIn; c.drawImage(L.gcv, 0, 0, w, h); c.globalAlpha = 1;
        }
        // ground zero still burns: a slow, gentle warm glow on the crater
        const cr = ew * (w >= h ? .16 : .3), pulse = .5 + .5 * Math.sin(now / 1400);
        const gl = c.createRadialGradient(cxp, cyp, 0, cxp, cyp, cr);
        gl.addColorStop(0, `rgba(255,140,60,${(.12 + .06 * pulse) * fadeIn})`); gl.addColorStop(1, 'rgba(255,120,50,0)');
        c.fillStyle = gl; c.beginPath(); c.ellipse(cxp, cyp, cr, cr * .45, 0, 0, 7); c.fill();
      }
      for (let i = 0; i < W_.length; i++) {
        const p = W_[i]; p.life -= dt;
        if (p.life <= 0 || p.y < -p.size / 2) { W_[i] = wisp(false); continue; }
        p.x += p.vx + Math.sin(now / 3000 + p.ph) * .15; p.y += p.vy; p.size += p.grow; p.rot += p.vr;
        const age = 1 - p.life / p.max;
        const env = Math.min(1, age * 4) * Math.min(1, (1 - age) * 3);      // soft in, soft out
        c.save(); c.globalAlpha = p.peak * env * heightFade(p.y);
        c.translate(p.x, p.y); c.rotate(p.rot); c.drawImage(HAZE[p.v], -p.size / 2, -p.size / 2, p.size, p.size); c.restore();
      }
      for (const e of E) {
        e.y -= e.v; e.x += Math.sin(now / 1500 + e.ph) * .25;
        if (e.y < 0) { e.y = h; e.x = rnd(0, w); }
        c.globalAlpha = .35 + .35 * Math.sin(now / 600 + e.ph);
        c.fillStyle = e.red ? '#E04545' : '#C9A27A';
        c.beginPath(); c.arc(e.x, e.y, e.r, 0, 7); c.fill();
      }
      c.globalAlpha = 1;
      requestAnimationFrame(step);
    })(performance.now());
  }
})();
