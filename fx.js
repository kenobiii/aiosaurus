// Small motion layer: Record figures count up, buttons lean toward the
// mouse. Everything here is decoration on top of content that is already
// correct without it; with reduced motion it does nothing.
(function () {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Lets :active styles fire on iOS taps.
  document.addEventListener('touchstart', () => {}, { passive: true });
  if (calm) return;

  // ── Count-up for measured figures in The Record ──
  // Only figures that start with a number; dates and words stay as written.
  const figs = [...document.querySelectorAll('.rec-fig')].map(el => {
    const text = el.textContent;
    const m = text.match(/^(\d[\d,]*(?:\.\d+)?)(.*)$/s);
    if (!m) return null;
    const raw = m[1], value = parseFloat(raw.replace(/,/g, ''));
    if (value < 2) return null;                 // 0 and 1 have nothing to count
    return {
      el, text, value, suffix: m[2],
      decimals: (raw.split('.')[1] || '').length,
      commas: raw.includes(',')
    };
  }).filter(Boolean);

  function fmt(f, v) {
    let s = v.toFixed(f.decimals);
    if (f.commas) s = Number(s).toLocaleString('en-US', { minimumFractionDigits: f.decimals, maximumFractionDigits: f.decimals });
    return s + f.suffix;
  }
  function run(f) {
    const dur = 1500, t0 = performance.now();
    f.el.setAttribute('aria-label', f.text);
    (function step(now) {
      const p = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      f.el.textContent = p < 1 ? fmt(f, f.value * e) : f.text;
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  }
  if (figs.length) {
    figs.forEach(f => { f.el.textContent = fmt(f, 0); });
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      const f = figs.find(x => x.el === e.target);
      io.unobserve(e.target);
      if (f) setTimeout(() => run(f), 120);
    }), { threshold: .6 });
    figs.forEach(f => io.observe(f.el));
  }

  // ── Buttons lean toward the mouse (desktop only) ──
  if (window.matchMedia('(hover:hover) and (pointer:fine)').matches) {
    document.querySelectorAll('.btn, #cta-strip a').forEach(btn => {
      btn.addEventListener('pointermove', e => {
        const r = btn.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) / r.width;
        const dy = (e.clientY - (r.top + r.height / 2)) / r.height;
        btn.style.translate = `${(dx * 8).toFixed(1)}px ${(dy * 6).toFixed(1)}px`;
      });
      btn.addEventListener('pointerleave', () => { btn.style.translate = ''; });
    });
  }
})();
