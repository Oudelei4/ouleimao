import { useEffect, useRef } from "react";

const COLORS = [
  { r: 22,  g: 119, b: 255 },
  { r: 255, g: 122, b: 0   },
  { r: 22,  g: 119, b: 255 },
];

interface InkDrop {
  x: number; y: number;
  radius: number; maxRadius: number;
  opacity: number; scaleY: number;
  rotation: number; growing: boolean;
  speed: number;
  r: number; g: number; b: number;
}

export function InkCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dropsRef = useRef<InkDrop[]>([]);
  const rafRef   = useRef<number>(0);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width  = w * dpr;
      canvas.height = h * dpr;
      ctx.scale(dpr, dpr);
      canvas.style.width  = w + "px";
      canvas.style.height = h + "px";
    };
    resize();
    window.addEventListener("resize", resize);

    const addDrop = (x: number, y: number, size: number) => {
      const c = COLORS[Math.floor(Math.random() * COLORS.length)];
      dropsRef.current.push({
        x, y,
        radius: size * 0.3,
        maxRadius: size,
        opacity: 0.18 + Math.random() * 0.12,
        scaleY: 0.55 + Math.random() * 0.45,
        rotation: Math.random() * Math.PI,
        growing: true,
        speed: 0.06 + Math.random() * 0.04,
        r: c.r, g: c.g, b: c.b,
      });
    };

    const onMove = (e: MouseEvent) => {
      const x = e.clientX;
      const y = e.clientY;
      const last = lastPtRef.current;
      const dist = last ? Math.hypot(x - last.x, y - last.y) : 99;

      if (!last || dist > 18) {
        const speed = Math.min(dist, 80);
        addDrop(x, y, 18 + speed * 0.5);

        if (speed > 40 && Math.random() < 0.4) {
          const ang = Math.random() * Math.PI * 2;
          const r   = 10 + Math.random() * 20;
          addDrop(x + Math.cos(ang) * r, y + Math.sin(ang) * r, 8 + Math.random() * 12);
        }

        lastPtRef.current = { x, y };
        if (dropsRef.current.length > 80) dropsRef.current.splice(0, 15);
      }
    };

    window.addEventListener("mousemove", onMove);

    const draw = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      dropsRef.current = dropsRef.current.filter(d => d.opacity > 0.004);

      for (const d of dropsRef.current) {
        if (d.growing) {
          d.radius += (d.maxRadius - d.radius) * d.speed;
          if (d.radius >= d.maxRadius * 0.94) d.growing = false;
        } else {
          d.opacity *= 0.965;
        }

        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.rotation);
        ctx.scale(1, d.scaleY);
        ctx.globalAlpha = d.opacity;

        const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, d.radius);
        grad.addColorStop(0,    `rgba(${d.r}, ${d.g}, ${d.b}, 1)`);
        grad.addColorStop(0.35, `rgba(${d.r}, ${d.g}, ${d.b}, 0.55)`);
        grad.addColorStop(0.7,  `rgba(${d.r}, ${d.g}, ${d.b}, 0.18)`);
        grad.addColorStop(1,    `rgba(${d.r}, ${d.g}, ${d.b}, 0)`);

        ctx.beginPath();
        ctx.arc(0, 0, d.radius, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.restore();
      }

      rafRef.current = requestAnimationFrame(draw);
    };
    draw();

    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: "fixed",
        top: 0, left: 0,
        pointerEvents: "none",
        zIndex: 9998,
        mixBlendMode: "normal",
      }}
    />
  );
}
