// Skull in 3D, from one photo.
// skull3d-depth.png is a depth map made from skull3d.png by an open
// (Apache-2.0) depth-estimation model, run offline. Here it lifts a grid
// of vertices into a relief, which tilts with the pointer, the phone's
// gyroscope, a drag, or the scroll. If WebGL is missing, the user prefers
// reduced motion, or anything fails, the flat <img> simply stays.
(function () {
  const stage = document.getElementById('skull-stage');
  const img = document.getElementById('skull3d');
  if (!stage || !img) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const canvas = document.createElement('canvas');
  canvas.id = 'skull-gl';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: true });
  if (!gl) return;

  const OVER = 1.24;      // canvas is this much bigger than the image box, room to tilt
  const DEPTH = 0.28;     // relief depth, in image widths
  let STEP = 2;           // grid spacing in source pixels (raised for big maps)

  function load(src) {
    return new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i); i.onerror = rej; i.src = src;
    });
  }

  const VS = `
    attribute vec2 aUV; attribute float aZ;
    uniform mat3 uRot; uniform float uScale, uAspect;
    varying vec2 vUV;
    void main(){
      vec3 p = vec3((aUV.x-.5)*uAspect, .5-aUV.y, (aZ-.5)*${DEPTH.toFixed(3)});
      p = uRot * p;
      float persp = 2.6 / (2.6 - p.z);
      gl_Position = vec4(p.x*persp*uScale/uAspect, p.y*persp*uScale, -p.z*.5, 1.);
      vUV = aUV;
    }`;
  const FS = `
    precision mediump float;
    uniform sampler2D uTex, uDepth; uniform mat3 uRotN; uniform vec3 uLight;
    uniform vec2 uTexel; uniform float uTime; uniform float uScan;
    varying vec2 vUV;
    void main(){
      vec4 c = texture2D(uTex, vUV);
      if (c.a < .04) discard;
      float l = texture2D(uDepth, vUV - vec2(uTexel.x,0.)).r, r = texture2D(uDepth, vUV + vec2(uTexel.x,0.)).r;
      float u = texture2D(uDepth, vUV - vec2(0.,uTexel.y)).r, d = texture2D(uDepth, vUV + vec2(0.,uTexel.y)).r;
      vec3 n = normalize(uRotN * vec3((l-r)*7., (d-u)*7., 1.));
      float diff = max(dot(n, uLight), 0.);
      float spec = pow(max(dot(reflect(-uLight, n), vec3(0.,0.,1.)), 0.), 18.);
      vec3 rgb = c.rgb / max(c.a, .001);
      // the mark in the eye socket is the only near-white area: let it breathe
      float lum = dot(rgb, vec3(.299,.587,.114));
      float mark = smoothstep(.78, .93, lum) * (1. - smoothstep(.06, .16, max(rgb.r,max(rgb.g,rgb.b)) - min(rgb.r,min(rgb.g,rgb.b))));
      vec3 lit = rgb * (.72 + .42*diff) + vec3(1., .93, .82) * spec * .22;
      lit = mix(lit, vec3(1.), mark * (.25 + .25*sin(uTime*1.6)));
      vec4 bronze = vec4(lit * c.a, c.a);
      // the scan: above the line the fossil is read into data (a grid and depth contours)
      float depth = texture2D(uDepth, vUV).r;
      vec2 g = abs(fract(vUV * 42.) - .5);
      float grid = smoothstep(.43, .5, max(g.x, g.y));
      // contour lines of even width: scale the band by the local depth slope so flat patches don't fill solid
      float slope = length(vec2(l - r, d - u)) * 15.;
      float fd = fract(depth * 15.); float dist = min(fd, 1. - fd);
      float iso = 1. - smoothstep(0., clamp(slope * .9, .015, .12), dist);
      // a dark glass fill so the scan reads on the black and the cream halves alike
      float line = max(grid * .55, iso);
      vec3 ink = mix(vec3(.05, .05, .07), vec3(1., .33, .27), line) + vec3(1., .88, .8) * iso * .25 * (.4 + diff);
      float wa = (.62 + .38 * line) * c.a;
      vec4 digital = vec4(ink * wa, wa);
      float inEye = 1. - smoothstep(.07, .11, distance(vUV, vec2(.63, .36)));   // only the asterisk in the eye socket
      float spark = inEye * smoothstep(.82, .95, lum) * (1. - smoothstep(.05, .12, max(rgb.r,max(rgb.g,rgb.b)) - min(rgb.r,min(rgb.g,rgb.b))));
      digital.rgb = mix(digital.rgb, vec3(1., .3, .26) * c.a, spark * (.75 + .25 * sin(uTime * 3.)));   // the spark in the eye
      float k = step(vUV.y, uScan);
      float band = exp(-pow((vUV.y - uScan) / .014, 2.)) * step(.001, uScan) * step(uScan, .999);
      vec4 col = mix(bronze, digital, k);
      col += vec4(vec3(1., .6, .5) * band, band * .7) * c.a;
      gl_FragColor = col;
    }`;

  function shader(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function texture(im) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  Promise.all([load(img.currentSrc || img.src), load('skull3d-depth.png')]).then(([colour, depth]) => {
    const W = depth.width, H = depth.height;
    STEP = Math.max(2, Math.ceil(Math.max(W, H) / 132)); // keep the grid under 65k vertices
    const c2 = document.createElement('canvas'); c2.width = W; c2.height = H;
    const x2 = c2.getContext('2d', { willReadFrequently: true }); x2.drawImage(depth, 0, 0);
    const px = x2.getImageData(0, 0, W, H).data;

    const cols = Math.floor((W - 1) / STEP) + 1, rows = Math.floor((H - 1) / STEP) + 1;
    const uv = new Float32Array(cols * rows * 2), zs = new Float32Array(cols * rows);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = Math.min(W - 1, i * STEP), y = Math.min(H - 1, j * STEP), k = j * cols + i;
      uv[k * 2] = (x + .5) / W; uv[k * 2 + 1] = (y + .5) / H;
      zs[k] = px[(y * W + x) * 4] / 255;
    }
    const idx = new Uint16Array((cols - 1) * (rows - 1) * 6); let n = 0;
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
      const a = j * cols + i, b = a + 1, c = a + cols, d = c + 1;
      idx[n++] = a; idx[n++] = c; idx[n++] = b; idx[n++] = b; idx[n++] = c; idx[n++] = d;
    }

    const prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);

    function attr(name, data, size) {
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, name);
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    }
    attr('aUV', uv, 2); attr('aZ', zs, 1);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);

    gl.activeTexture(gl.TEXTURE0); texture(colour);
    gl.activeTexture(gl.TEXTURE1); texture(depth);
    const U = name => gl.getUniformLocation(prog, name);
    gl.uniform1i(U('uTex'), 0); gl.uniform1i(U('uDepth'), 1);
    gl.uniform2f(U('uTexel'), 1.5 / W, 1.5 / H);
    gl.uniform1f(U('uScale'), 2 / OVER);
    gl.uniform1f(U('uAspect'), W / H);
    const uScan = U('uScan');
    const uRot = U('uRot'), uRotN = U('uRotN'), uLight = U('uLight'), uTime = U('uTime');

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);

    stage.appendChild(canvas);
    stage.classList.add('is-3d');

    // ── input ──
    let ptrX = 0, ptrY = 0;           // -1..1 pointer / gyro target
    let dragX = 0, dragY = 0, dragging = false, lastX = 0, lastY = 0;
    let yaw = 0, pitch = 0, scrollYaw = 0, scan = 0;
    // A mouse anywhere on the page steers the skull; touch uses gyro/drag.
    window.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      ptrX = e.clientX / innerWidth * 2 - 1; ptrY = e.clientY / innerHeight * 2 - 1; wake();
    }, { passive: true });
    window.addEventListener('deviceorientation', e => {
      if (e.gamma == null) return;
      ptrX = Math.max(-1, Math.min(1, e.gamma / 30));
      ptrY = Math.max(-1, Math.min(1, (e.beta - 45) / 30));
      wake();
    }, { passive: true });
    stage.addEventListener('pointerdown', e => {
      dragging = true; lastX = e.clientX; lastY = e.clientY;
      stage.setPointerCapture(e.pointerId); stage.classList.add('dragging'); wake();
    });
    stage.addEventListener('pointermove', e => {
      if (!dragging) return;
      dragX = Math.max(-1.1, Math.min(1.1, dragX + (e.clientX - lastX) / 140));
      dragY = Math.max(-.6, Math.min(.6, dragY + (e.clientY - lastY) / 220));
      lastX = e.clientX; lastY = e.clientY; wake();
    });
    const end = () => { dragging = false; stage.classList.remove('dragging'); wake(); };
    stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);

    function measureScroll() {
      const r = stage.getBoundingClientRect();
      const p = (r.top + r.height / 2) / innerHeight;  // 1 = bottom of screen, 0 = top
      scrollYaw = (p - .5) * -.45;
    }
    window.addEventListener('scroll', () => { measureScroll(); wake(); }, { passive: true });

    // ── render ──
    let visible = false, running = false, t0 = performance.now();
    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    }
    function frame(now) {
      if (!visible) { running = false; return; }
      resize();
      const t = (now - t0) / 1000;
      if (!dragging) { dragX *= .93; dragY *= .93; }
      const ty = ptrX * .3 + dragX + scrollYaw + Math.sin(t * .5) * .05;
      const tp = ptrY * .22 + dragY + Math.sin(t * .37) * .025;
      yaw += (ty - yaw) * .08; pitch += (tp - pitch) * .08;

      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      // rotation = pitch(x) * yaw(y), column-major
      const R = new Float32Array([
        cy, sp * sy, -cp * sy,
        0, cp, sp,
        sy, -sp * cy, cp * cy
      ]);
      gl.uniformMatrix3fv(uRot, false, R); gl.uniformMatrix3fv(uRotN, false, R);
      const lx = .35 - ptrX * .35, ly = .55 + ptrY * .2, lz = .75, ll = Math.hypot(lx, ly, lz);
      gl.uniform3f(uLight, lx / ll, ly / ll, lz / ll);
      gl.uniform1f(uTime, t);
      // scroll-driven scan: starts when the skull is low on screen, finishes as it passes the upper third
      { const rr = stage.getBoundingClientRect(); const p = (rr.top + rr.height / 2) / innerHeight;
        const target = Math.max(0, Math.min(1, (.78 - p) / .46));
        scan += (target - scan) * .12; gl.uniform1f(uScan, scan); }
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
      requestAnimationFrame(frame);
    }
    function wake() { if (visible && !running) { running = true; requestAnimationFrame(frame); } }
    new IntersectionObserver(es => {
      visible = es[0].isIntersecting;
      if (visible) { measureScroll(); wake(); }
    }, { rootMargin: '80px' }).observe(stage);

    canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault(); visible = false; stage.classList.remove('is-3d'); canvas.remove();
    });
  }).catch(err => {
    // Flat image remains — nothing for the visitor to see.
    if (window.console) console.warn('skull3d:', err);
  });
})();
