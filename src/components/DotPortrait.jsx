import { useEffect, useRef } from 'react';
import { gsap, ScrollTrigger } from '../lib/gsap';
import heroImg from '../assets/hero.png';

/**
 * Stippled particle portrait, rendered on the GPU (WebGL points).
 *  1. The photo is sampled to a fine grid, sharpened (unsharp mask) so eyes, brows and beard stay crisp,
 *     and the studio backdrop is removed by flood-fill from the borders.
 *  2. Floyd–Steinberg dithering of the tone map chooses where dots live (bright = dense, dark = empty).
 *  3. Every dot's motion — assembly from static, cursor repel, scan-line shimmer, scroll dispersal — is computed
 *     in the vertex shader, so ~50k particles cost almost nothing on the CPU and never block scrolling.
 */

const VS = `
attribute vec2 aHome; attribute vec2 aStart; attribute vec4 aMisc; // x delay, y size, z red, w random
uniform vec2 uRes; uniform float uAssemble; uniform float uDisperse; uniform float uTime;
uniform float uDpr; uniform float uCell; uniform float uMouseR; uniform vec3 uMouse; // xy px, z strength
varying float vRed; varying float vA;
void main() {
  float delay = aMisc.x; float sz = aMisc.y; float red = aMisc.z; float r = aMisc.w;
  float e = clamp(uAssemble * 1.55 - delay, 0.0, 1.0);
  float ee = 1.0 - pow(1.0 - e, 3.0);
  vec2 p = mix(aStart, aHome, ee) * uRes;
  vec2 d = p - uMouse.xy;
  float dist = length(d) + 0.001;
  float f = smoothstep(uMouseR, 0.0, dist) * uMouse.z;
  p += (d / dist) * f * f * 90.0 + vec2(sin(r * 60.0 + uTime * 4.0), cos(r * 47.0 + uTime * 3.0)) * f * 12.0;
  float ang = r * 6.2831;
  p += vec2(cos(ang), sin(ang) - 0.4) * uDisperse * (180.0 + r * 260.0);
  float scan = fract(uTime * 0.11) * 1.4 - 0.2;
  float ds = (p.y / uRes.y - scan) / 0.05;
  float boost = 1.0 + 0.9 * exp(-ds * ds);
  float shimmer = 1.0 + 0.12 * sin(uTime * 2.0 + r * 90.0);
  gl_PointSize = max(1.0, uCell * sz * boost * shimmer * (0.7 + 0.3 * ee)) * uDpr;
  gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
  vRed = red; vA = (1.0 - uDisperse * 0.9) * (0.35 + 0.65 * ee);
}`;
const FS = `
precision mediump float; varying float vRed; varying float vA;
void main() {
  vec3 c = mix(vec3(0.93), vec3(0.9, 0.03, 0.0), vRed);
  float a = vA;
  gl_FragColor = vec4(c * a, a);
}`;

const compile = (gl, type, src) => {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s;
};

/** Build particle attribute data from the photo. */
const sample = (img, COLS, ROWS) => {
  const off = document.createElement('canvas');
  off.width = COLS; off.height = ROWS;
  const o = off.getContext('2d', { willReadFrequently: true });
  o.drawImage(img, 0, 0, COLS, ROWS);
  const { data } = o.getImageData(0, 0, COLS, ROWS);
  const px = COLS * ROWS;
  const lum = new Float32Array(px);
  for (let i = 0; i < px; i++) lum[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];

  /* Backdrop removal: region-grow from border pixels that resemble the studio grey. */
  const bg = new Uint8Array(px);
  const col = (i) => [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
  const dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  const ref = col(Math.floor(COLS / 2) + 3 * COLS);
  const stack = [];
  const seed = (x, y) => { const i = y * COLS + x; if (!bg[i] && dist(col(i), ref) < 110) { bg[i] = 1; stack.push(i); } };
  for (let x = 0; x < COLS; x++) { seed(x, 0); seed(x, ROWS - 1); }
  for (let y = 0; y < ROWS; y++) { seed(0, y); seed(COLS - 1, y); }
  while (stack.length) {
    const i = stack.pop();
    const x = i % COLS; const y = (i / COLS) | 0;
    const c = col(i);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx; const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const j = ny * COLS + nx;
      if (bg[j]) continue;
      const cj = col(j);
      if (dist(c, cj) < 16 && dist(cj, ref) < 210) { bg[j] = 1; stack.push(j); }
    }
  }

  /* Unsharp mask: boosts local contrast so facial detail survives the stippling. */
  const blur = new Float32Array(px);
  const tmp = new Float32Array(px);
  const R = Math.max(3, Math.round(COLS / 60));
  for (let y = 0; y < ROWS; y++) {
    let sum = 0;
    for (let x = -R; x <= R; x++) sum += lum[y * COLS + Math.min(COLS - 1, Math.max(0, x))];
    for (let x = 0; x < COLS; x++) {
      tmp[y * COLS + x] = sum / (2 * R + 1);
      sum += lum[y * COLS + Math.min(COLS - 1, x + R + 1)] - lum[y * COLS + Math.max(0, x - R)];
    }
  }
  for (let x = 0; x < COLS; x++) {
    let sum = 0;
    for (let y = -R; y <= R; y++) sum += tmp[Math.min(ROWS - 1, Math.max(0, y)) * COLS + x];
    for (let y = 0; y < ROWS; y++) {
      blur[y * COLS + x] = sum / (2 * R + 1);
      sum += tmp[Math.min(ROWS - 1, y + R + 1) * COLS + x] - tmp[Math.max(0, y - R) * COLS + x];
    }
  }
  const tone = new Float32Array(px);
  for (let i = 0; i < px; i++) {
    if (bg[i]) continue;
    const v = lum[i] + 1.35 * (lum[i] - blur[i]);
    const t = Math.min(1, Math.max(0, (v - 18) / 185));
    tone[i] = Math.pow(t, 0.68);
  }

  /* Floyd–Steinberg (serpentine) → stipple points. */
  const err = Float32Array.from(tone);
  const pts = [];
  for (let y = 0; y < ROWS; y++) {
    const ltr = y % 2 === 0;
    for (let k = 0; k < COLS; k++) {
      const x = ltr ? k : COLS - 1 - k;
      const i = y * COLS + x;
      const old = err[i];
      const nv = old > 0.5 ? 1 : 0;
      const e = old - nv;
      const dir = ltr ? 1 : -1;
      if (x + dir >= 0 && x + dir < COLS) err[i + dir] += (e * 7) / 16;
      if (y + 1 < ROWS) {
        if (x - dir >= 0 && x - dir < COLS) err[i + COLS - dir] += (e * 3) / 16;
        err[i + COLS] += (e * 5) / 16;
        if (x + dir >= 0 && x + dir < COLS) err[i + COLS + dir] += (e * 1) / 16;
      }
      if (nv && !bg[i]) pts.push([x, y, tone[i]]);
    }
  }

  const N = pts.length;
  const home = new Float32Array(N * 2);
  const start = new Float32Array(N * 2);
  const misc = new Float32Array(N * 4);
  pts.forEach(([x, y, t], i) => {
    home[i * 2] = (x + 0.5 + (Math.random() - 0.5) * 0.3) / COLS;
    home[i * 2 + 1] = (y + 0.5 + (Math.random() - 0.5) * 0.3) / ROWS;
    start[i * 2] = Math.random(); start[i * 2 + 1] = Math.random();
    misc[i * 4] = Math.random() * 0.45;            // assemble delay
    misc[i * 4 + 1] = 0.8 + t * 0.55;              // size
    misc[i * 4 + 2] = Math.random() < 0.016 ? 1 : 0; // crimson ember
    misc[i * 4 + 3] = Math.random();               // random seed
  });
  return { N, home, start, misc };
};

const DotPortrait = ({ ready, className = '' }) => {
  const canvasRef = useRef(null);
  const api = useRef({ assemble: 0, disperse: 0 });

  /* Assemble from static once the loader has finished. */
  useEffect(() => {
    if (!ready) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { api.current.assemble = 1; return undefined; }
    const tween = gsap.to(api.current, { assemble: 1, duration: 3.2, ease: 'power2.inOut' });
    return () => tween.kill();
  }, [ready]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const state = api.current;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const small = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 700;
    const COLS = small ? 210 : 340;
    const ROWS = Math.round((COLS * 4) / 3);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) {
      canvas.style.background = `url(${heroImg}) center/cover`;
      canvas.style.filter = 'grayscale(1) contrast(1.3)';
      return undefined;
    }

    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const U = {};
    ['uRes', 'uAssemble', 'uDisperse', 'uTime', 'uDpr', 'uCell', 'uMouseR', 'uMouse'].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });
    const bindAttr = (name, data, size) => {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      return buf;
    };

    let N = 0; let raf = 0; let visible = true; let disposed = false; let W = 0; let H = 0;
    const mouse = { tx: -9999, ty: -9999, x: -9999, y: -9999, s: 0, ts: 0 };
    let st = null;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      W = r.width; H = r.height;
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const draw = (time) => {
      if (!N) return;
      mouse.x += (mouse.tx - mouse.x) * 0.2; mouse.y += (mouse.ty - mouse.y) * 0.2; mouse.s += (mouse.ts - mouse.s) * 0.12;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(U.uRes, W, H);
      gl.uniform1f(U.uAssemble, state.assemble);
      gl.uniform1f(U.uDisperse, state.disperse);
      gl.uniform1f(U.uTime, time * 0.001);
      gl.uniform1f(U.uDpr, dpr);
      gl.uniform1f(U.uCell, (W / COLS) * 0.95);
      gl.uniform1f(U.uMouseR, Math.max(70, W * 0.16));
      gl.uniform3f(U.uMouse, mouse.x, mouse.y, state.assemble > 0.9 ? mouse.s : 0);
      gl.drawArrays(gl.POINTS, 0, N);
    };

    const loop = (t) => {
      if (visible && !document.hidden && !disposed) draw(t);
      raf = requestAnimationFrame(loop);
    };

    const onMove = (e) => {
      const r = canvas.getBoundingClientRect();
      mouse.tx = e.clientX - r.left; mouse.ty = e.clientY - r.top;
      mouse.ts = mouse.ty > -80 && mouse.ty < r.height + 80 ? 1 : 0;
    };
    const onLeave = () => { mouse.ts = 0; };

    const img = new Image();
    img.onload = () => {
      if (disposed) return;
      const d = sample(img, COLS, ROWS);
      N = d.N;
      bindAttr('aHome', d.home, 2);
      bindAttr('aStart', d.start, 2);
      bindAttr('aMisc', d.misc, 4);
      resize();
      if (reduce) { state.assemble = 1; draw(0); return; }
      window.addEventListener('pointermove', onMove, { passive: true });
      document.addEventListener('pointerleave', onLeave);
      raf = requestAnimationFrame(loop);
    };
    img.src = heroImg;

    const onResize = () => { resize(); if (reduce) draw(0); };
    window.addEventListener('resize', onResize);
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; });
    io.observe(canvas);

    // The portrait dissolves into drifting dust as the hero scrolls away.
    if (!reduce) {
      st = ScrollTrigger.create({
        trigger: canvas.closest('.hero') || canvas, start: 'top top', end: 'bottom 20%', scrub: true,
        onUpdate: (self) => { state.disperse = self.progress; },
      });
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      st?.kill();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return <canvas ref={canvasRef} className={`dot-portrait ${className}`} role="img" aria-label="Stippled portrait of Sri Madhav" />;
};

export default DotPortrait;
