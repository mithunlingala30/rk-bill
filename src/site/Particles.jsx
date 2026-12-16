import { useEffect, useRef } from 'react';

/** Drifting golden dust. Pauses itself when off screen and stays still for reduced-motion users. */
export default function Particles({ count = 60, color = '233,190,90' }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c.getContext('2d');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let w = 0; let h = 0; let raf = 0; let visible = true;
    const ps = Array.from({ length: count }, () => ({
      x: Math.random(), y: Math.random(), r: Math.random() * 1.7 + 0.5,
      s: Math.random() * 0.00005 + 0.00001, a: Math.random() * 6.28, tw: Math.random() * 0.002 + 0.0008,
    }));
    const resize = () => {
      const r = c.parentElement.getBoundingClientRect();
      w = r.width; h = r.height;
      c.width = w * dpr; c.height = h * dpr;
      c.style.width = `${w}px`; c.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(c.parentElement);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0 });
    io.observe(c);
    let last = performance.now();
    const draw = (t) => {
      const dt = Math.min(48, t - last); last = t;
      if (visible) {
        ctx.clearRect(0, 0, w, h);
        for (const p of ps) {
          if (!reduce) {
            p.y -= p.s * dt;
            p.x += Math.sin(t * 0.0003 + p.a) * 0.00003 * dt;
            if (p.y < -0.03) { p.y = 1.03; p.x = Math.random(); }
          }
          const a = 0.2 + 0.6 * (0.5 + 0.5 * Math.sin(t * p.tw + p.a));
          const x = p.x * w; const y = p.y * h;
          const g = ctx.createRadialGradient(x, y, 0, x, y, p.r * 5);
          g.addColorStop(0, `rgba(${color},${a})`);
          g.addColorStop(1, `rgba(${color},0)`);
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(x, y, p.r * 5, 0, 6.3); ctx.fill();
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, [count, color]);
  return <canvas ref={ref} className="particles" aria-hidden="true" />;
}
