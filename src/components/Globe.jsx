import { useEffect, useRef } from 'react';
import { gsap } from '../lib/gsap';
import { landPoints } from '../lib/landMask';

/**
 * Interactive globe: ~34k land dots (0.75° grid), graticule, and great-circle arcs from the hub to every
 * connection with travelling pulses. Drag to rotate, click a city to focus it.
 *  - `zoom` frames a region (India view) or the whole planet (world view).
 *  - City labels are placed greedily so they never overlap each other.
 * Pure Canvas 2D with an orthographic projection — no 3D library.
 */
const rad = Math.PI / 180;
const vec = (lat, lon) => [Math.cos(lat * rad) * Math.cos(lon * rad), Math.cos(lat * rad) * Math.sin(lon * rad), Math.sin(lat * rad)];

const Globe = ({ cities, hubId, activeId, zoom, onSelect }) => {
  const canvasRef = useRef(null);
  const live = useRef({ activeId, onSelect });
  const view = useRef({ lon: 20, lat: 18, zoom: 1, auto: true, hover: null });

  useEffect(() => { live.current.activeId = activeId; live.current.onSelect = onSelect; }, [activeId, onSelect]);

  /* Rotate to the active city. */
  useEffect(() => {
    const c = cities.find((x) => x.id === activeId);
    if (!c) return undefined;
    const v = view.current;
    v.auto = false;
    const d = ((c.lon - v.lon + 540) % 360) - 180;
    const tween = gsap.to(v, { lon: v.lon + d, lat: Math.max(-55, Math.min(60, c.lat * 0.85)), duration: 1.5, ease: 'power3.inOut' });
    return () => tween.kill();
  }, [activeId, cities]);

  /* Zoom between region and world framing. */
  useEffect(() => {
    const tween = gsap.to(view.current, { zoom, duration: 1.4, ease: 'power3.inOut' });
    return () => tween.kill();
  }, [zoom]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const land = landPoints().map(([la, lo]) => vec(la, lo));
    const hub = cities.find((c) => c.id === hubId);
    const hubV = vec(hub.lat, hub.lon);
    const cityV = cities.map((c) => vec(c.lat, c.lon));
    const arcs = cities.filter((c) => c.id !== hubId).map((c) => {
      const b = vec(c.lat, c.lon);
      const dot = Math.min(1, Math.max(-1, hubV[0] * b[0] + hubV[1] * b[1] + hubV[2] * b[2]));
      return { id: c.id, b, ang: Math.acos(dot), phase: Math.random() };
    });

    let W = 0; let H = 0; let R0 = 0; let raf = 0; let visible = true; let dirty = true;
    const drag = { on: false, x: 0, y: 0, moved: 0 };
    const mouse = { x: -999, y: -999 };

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      W = r.width; H = r.height; R0 = Math.min(W, H) * 0.44;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dirty = true;
    };

    /* world vector → [screenX, screenY, depth] for the current view */
    const project = (w, r = 1) => {
      const { lon, lat, zoom: z } = view.current;
      const R = R0 * z;
      const l0 = lon * rad; const p0 = lat * rad;
      const x1 = w[0] * Math.cos(l0) + w[1] * Math.sin(l0);
      const y1 = -w[0] * Math.sin(l0) + w[1] * Math.cos(l0);
      const x2 = x1 * Math.cos(p0) + w[2] * Math.sin(p0);
      const z2 = -x1 * Math.sin(p0) + w[2] * Math.cos(p0);
      return [W / 2 + y1 * R * r, H / 2 - z2 * R * r, x2 * r];
    };

    const slerp = (a, b, ang, t) => {
      const s = Math.sin(ang) || 1e-6;
      const k1 = Math.sin((1 - t) * ang) / s; const k2 = Math.sin(t * ang) / s;
      return [a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2];
    };

    const draw = (time) => {
      const t = time * 0.001;
      const v = view.current;
      const R = R0 * v.zoom;
      if (v.auto && !drag.on && !reduce) v.lon += 0.12;
      ctx.clearRect(0, 0, W, H);

      /* atmosphere + body */
      if (v.zoom < 1.3) {
        const g = ctx.createRadialGradient(W / 2, H / 2, R * 0.97, W / 2, H / 2, R * 1.1);
        g.addColorStop(0, 'rgba(225,6,0,.16)'); g.addColorStop(1, 'rgba(225,6,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(W / 2, H / 2, R * 1.1, 0, 6.283); ctx.fill();
      }
      const body = ctx.createRadialGradient(W / 2 - R * 0.35, H / 2 - R * 0.4, R * 0.1, W / 2, H / 2, R);
      body.addColorStop(0, '#161616'); body.addColorStop(1, '#070707');
      ctx.fillStyle = body; ctx.beginPath(); ctx.arc(W / 2, H / 2, R, 0, 6.283); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1; ctx.stroke();

      /* graticule */
      ctx.strokeStyle = 'rgba(255,255,255,.07)';
      for (let lat = -60; lat <= 60; lat += 30) {
        ctx.beginPath(); let pen = false;
        for (let lon = -180; lon <= 180; lon += 4) {
          const p = project(vec(lat, lon));
          if (p[2] > 0) { pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; } else pen = false;
        }
        ctx.stroke();
      }
      for (let lon = -180; lon < 180; lon += 30) {
        ctx.beginPath(); let pen = false;
        for (let lat = -90; lat <= 90; lat += 4) {
          const p = project(vec(lat, lon));
          if (p[2] > 0) { pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; } else pen = false;
        }
        ctx.stroke();
      }

      /* land dots — culled to the visible hemisphere and the canvas */
      const base = 0.7 + Math.min(v.zoom, 3) * 0.28;
      for (let i = 0; i < land.length; i++) {
        const p = project(land[i]);
        if (p[2] <= 0 || p[0] < -4 || p[0] > W + 4 || p[1] < -4 || p[1] > H + 4) continue;
        const s = base + p[2] * 0.85;
        ctx.fillStyle = `rgba(236,236,236,${0.14 + p[2] * 0.58})`;
        ctx.fillRect(p[0] - s / 2, p[1] - s / 2, s, s);
      }

      /* arcs hub → city: only the focused route is bright, the rest stay faint */
      const act = live.current.activeId;
      arcs.forEach((a) => {
        const focus = act === a.id;
        const lift = 0.06 + a.ang * 0.3;
        ctx.beginPath(); let pen = false;
        for (let i = 0; i <= 64; i++) {
          const k = i / 64;
          const p = project(slerp(hubV, a.b, a.ang, k), 1 + lift * Math.sin(Math.PI * k));
          if (p[2] > -0.02) { pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; } else pen = false;
        }
        ctx.strokeStyle = focus ? 'rgba(255,40,30,.95)' : 'rgba(225,6,0,.22)';
        ctx.lineWidth = focus ? 2 : 1;
        ctx.stroke();
        if (!reduce && (focus || act === hubId)) {
          const k = (t * 0.3 + a.phase) % 1;
          const p = project(slerp(hubV, a.b, a.ang, k), 1 + lift * Math.sin(Math.PI * k));
          if (p[2] > -0.02) {
            ctx.fillStyle = '#fff'; ctx.shadowColor = '#e10600'; ctx.shadowBlur = 10;
            ctx.fillRect(p[0] - 1.6, p[1] - 1.6, 3.2, 3.2); ctx.shadowBlur = 0;
          }
        }
      });

      /* city markers */
      const pts = [];
      cities.forEach((c, i) => {
        const p = project(cityV[i]);
        if (p[2] <= 0.02 || p[0] < 0 || p[0] > W || p[1] < 0 || p[1] > H) return;
        pts.push({ c, p, i, hub: c.id === hubId, act: act === c.id });
      });
      let hover = null; let best = 18;
      pts.forEach(({ c, p, i, hub: isHub, act: isAct }) => {
        const d = Math.hypot(p[0] - mouse.x, p[1] - mouse.y);
        if (d < best) { best = d; hover = c.id; }
        const r = isHub ? 5 : 3.2;
        if (!reduce) {
          const pulse = (t * 0.9 + i * 0.37) % 1;
          ctx.strokeStyle = `rgba(225,6,0,${(1 - pulse) * (isHub || isAct ? 0.85 : 0.4)})`;
          ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p[0], p[1], r + pulse * (isHub ? 18 : 11), 0, 6.283); ctx.stroke();
        }
        ctx.fillStyle = isAct || isHub ? '#ff2a1f' : '#e10600';
        ctx.fillRect(p[0] - r, p[1] - r, r * 2, r * 2);
        if (isHub) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.strokeRect(p[0] - r - 3, p[1] - r - 3, r * 2 + 6, r * 2 + 6); }
      });
      v.hover = hover;

      /* labels: greedy collision-free placement (right, left, above, below) */
      const placed = pts.map(({ p }) => ({ x: p[0] - 7, y: p[1] - 7, w: 14, h: 14 }));
      const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
      const order = [...pts].sort((a, b) => (b.hub + b.act * 2 + (hover === b.c.id) * 3) - (a.hub + a.act * 2 + (hover === a.c.id) * 3));
      order.forEach(({ c, p, hub: isHub, act: isAct }) => {
        const strong = isHub || isAct || hover === c.id;
        ctx.font = `${strong ? 11 : 9}px Silkscreen, monospace`;
        const text = c.name.toUpperCase();
        const w = ctx.measureText(text).width; const h = strong ? 12 : 10; const gap = 9;
        const cands = [
          [p[0] + gap, p[1] - h / 2], [p[0] - gap - w, p[1] - h / 2],
          [p[0] - w / 2, p[1] - gap - h], [p[0] - w / 2, p[1] + gap],
        ];
        for (const [x, y] of cands) {
          const box = { x: x - 2, y: y - 1, w: w + 4, h: h + 2 };
          if (box.x < 2 || box.x + box.w > W - 2 || box.y < 2 || box.y + box.h > H - 2) continue;
          if (placed.some((q) => hit(box, q))) continue;
          placed.push(box);
          ctx.fillStyle = strong ? '#ffffff' : 'rgba(236,236,236,.7)';
          ctx.fillText(text, x, y + h - 2);
          break;
        }
      });

      canvas.style.cursor = hover ? 'pointer' : drag.on ? 'grabbing' : 'grab';
    };

    const loop = (time) => {
      if (visible && !document.hidden && (!reduce || dirty)) { draw(time); dirty = false; }
      raf = requestAnimationFrame(loop);
    };

    const local = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const down = (e) => { drag.on = true; drag.moved = 0; [drag.x, drag.y] = [e.clientX, e.clientY]; canvas.setPointerCapture?.(e.pointerId); view.current.auto = false; };
    const move = (e) => {
      [mouse.x, mouse.y] = local(e); dirty = true;
      if (!drag.on) return;
      const dx = e.clientX - drag.x; const dy = e.clientY - drag.y;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      const k = 0.35 / view.current.zoom;
      view.current.lon -= dx * k;
      view.current.lat = Math.max(-70, Math.min(70, view.current.lat + dy * 0.25 / view.current.zoom));
      drag.x = e.clientX; drag.y = e.clientY;
    };
    const up = () => {
      if (drag.on && drag.moved < 6 && view.current.hover) live.current.onSelect(view.current.hover);
      drag.on = false;
    };
    const leave = () => { mouse.x = mouse.y = -999; dirty = true; };

    resize();
    const ro = new ResizeObserver(resize); ro.observe(canvas);
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; }); io.observe(canvas);
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointerleave', leave);
    raf = requestAnimationFrame(loop);
    document.fonts?.ready.then(() => { dirty = true; });

    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointerleave', leave);
    };
  }, [cities, hubId]);

  return <canvas ref={canvasRef} className="globe" role="img" aria-label="Interactive globe showing connections from Rajahmundry" />;
};

export default Globe;
