import { useEffect, useRef } from 'react';
import { gsap } from '../lib/gsap';
import { landPoints } from '../lib/landMask';

/**
 * Interactive globe: ~8.5k land dots, graticule, and great-circle arcs from the hub (Vijayawada)
 * to every connection, with travelling pulses. Drag to rotate, click a city to focus it.
 * Pure Canvas 2D with an orthographic projection — no 3D library.
 */
const rad = Math.PI / 180;
const vec = (lat, lon) => [Math.cos(lat * rad) * Math.cos(lon * rad), Math.cos(lat * rad) * Math.sin(lon * rad), Math.sin(lat * rad)];

const Globe = ({ cities, hubId, activeId, onSelect }) => {
  const canvasRef = useRef(null);
  const live = useRef({ activeId, onSelect });
  const view = useRef({ lon: 20, lat: 18, auto: true, hover: null });
  useEffect(() => { live.current.activeId = activeId; live.current.onSelect = onSelect; }, [activeId, onSelect]);

  /* Focus the active city. */
  useEffect(() => {
    const c = cities.find((x) => x.id === activeId);
    if (!c) return undefined;
    const v = view.current;
    v.auto = false;
    // shortest rotation path in longitude
    const d = ((c.lon - v.lon + 540) % 360) - 180;
    const tween = gsap.to(v, { lon: v.lon + d, lat: Math.max(-50, Math.min(55, c.lat * 0.6 + 8)), duration: 1.6, ease: 'power3.inOut' });
    return () => tween.kill();
  }, [activeId, cities]);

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

    let W = 0; let H = 0; let R = 0; let raf = 0; let visible = true; let dirty = true;
    const drag = { on: false, x: 0, y: 0, moved: 0 };
    const mouse = { x: -999, y: -999 };

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      W = r.width; H = r.height; R = Math.min(W, H) * 0.42;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dirty = true;
    };

    /* world vector → [screenX, screenY, depth] for the current view */
    const project = (w, r = 1) => {
      const l0 = view.current.lon * rad; const p0 = view.current.lat * rad;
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
      if (v.auto && !drag.on && !reduce) v.lon += 0.12;
      ctx.clearRect(0, 0, W, H);

      /* atmosphere + body */
      const g = ctx.createRadialGradient(W / 2, H / 2, R * 0.9, W / 2, H / 2, R * 1.22);
      g.addColorStop(0, 'rgba(225,6,0,.16)'); g.addColorStop(1, 'rgba(225,6,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(W / 2, H / 2, R * 1.22, 0, 6.283); ctx.fill();
      const body = ctx.createRadialGradient(W / 2 - R * 0.35, H / 2 - R * 0.4, R * 0.1, W / 2, H / 2, R);
      body.addColorStop(0, '#161616'); body.addColorStop(1, '#070707');
      ctx.fillStyle = body; ctx.beginPath(); ctx.arc(W / 2, H / 2, R, 0, 6.283); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1; ctx.stroke();

      /* graticule */
      ctx.strokeStyle = 'rgba(255,255,255,.07)';
      for (let lat = -60; lat <= 60; lat += 30) {
        ctx.beginPath(); let pen = false;
        for (let lon = -180; lon <= 180; lon += 6) {
          const p = project(vec(lat, lon));
          if (p[2] > 0) { pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; } else pen = false;
        }
        ctx.stroke();
      }
      for (let lon = -180; lon < 180; lon += 30) {
        ctx.beginPath(); let pen = false;
        for (let lat = -90; lat <= 90; lat += 6) {
          const p = project(vec(lat, lon));
          if (p[2] > 0) { pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; } else pen = false;
        }
        ctx.stroke();
      }

      /* land dots */
      for (let i = 0; i < land.length; i++) {
        const p = project(land[i]);
        if (p[2] <= 0) continue;
        const s = 0.8 + p[2] * 1.05;
        ctx.fillStyle = `rgba(236,236,236,${0.16 + p[2] * 0.62})`;
        ctx.fillRect(p[0] - s / 2, p[1] - s / 2, s, s);
      }

      /* arcs hub → city */
      const act = live.current.activeId;
      arcs.forEach((a) => {
        const isActive = act === a.id || act === hubId;
        const lift = 0.1 + a.ang * 0.28;
        ctx.beginPath(); let pen = false;
        for (let i = 0; i <= 56; i++) {
          const k = i / 56;
          const w = slerp(hubV, a.b, a.ang, k);
          const p = project(w, 1 + lift * Math.sin(Math.PI * k));
          if (p[2] > -0.02) { pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; } else pen = false;
        }
        ctx.strokeStyle = isActive ? 'rgba(225,6,0,.85)' : 'rgba(225,6,0,.38)';
        ctx.lineWidth = act === a.id ? 2 : 1;
        ctx.stroke();
        if (!reduce) {
          const k = (t * 0.28 + a.phase) % 1;
          const p = project(slerp(hubV, a.b, a.ang, k), 1 + lift * Math.sin(Math.PI * k));
          if (p[2] > -0.02) {
            ctx.fillStyle = '#fff'; ctx.shadowColor = '#e10600'; ctx.shadowBlur = 10;
            ctx.fillRect(p[0] - 1.6, p[1] - 1.6, 3.2, 3.2); ctx.shadowBlur = 0;
          }
        }
      });

      /* city markers + labels */
      let hover = null; let best = 16;
      cities.forEach((c, i) => {
        const p = project(cityV[i]);
        if (p[2] <= 0.02) return;
        const isHub = c.id === hubId; const isAct = act === c.id; const d = Math.hypot(p[0] - mouse.x, p[1] - mouse.y);
        if (d < best) { best = d; hover = c.id; }
        const r = isHub ? 4.5 : 3;
        if (!reduce) {
          const pulse = (t * 0.9 + i * 0.37) % 1;
          ctx.strokeStyle = `rgba(225,6,0,${(1 - pulse) * (isHub || isAct ? 0.8 : 0.45)})`;
          ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p[0], p[1], r + pulse * (isHub ? 16 : 11), 0, 6.283); ctx.stroke();
        }
        ctx.fillStyle = isAct || isHub ? '#ff2a1f' : '#e10600';
        ctx.fillRect(p[0] - r, p[1] - r, r * 2, r * 2);
        if (isHub || isAct || hover === c.id || W > 520) {
          ctx.font = `${isHub || isAct ? 11 : 9}px Silkscreen, monospace`;
          ctx.fillStyle = isHub || isAct ? '#ffffff' : 'rgba(236,236,236,.65)';
          ctx.fillText(c.name.toUpperCase(), p[0] + r + 6, p[1] + 3);
        }
      });
      v.hover = hover;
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
      view.current.lon -= dx * 0.35;
      view.current.lat = Math.max(-70, Math.min(70, view.current.lat + dy * 0.25));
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

  return <canvas ref={canvasRef} className="globe" role="img" aria-label="Interactive globe showing connections from Vijayawada" />;
};

export default Globe;
