import { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  rot: number;
  vRot: number;
  shape: 'rect' | 'circle';
}

const PALETTE = ['#fde047', '#f59e0b', '#fbbf24', '#38bdf8', '#34d399', '#f472b6', '#ffffff'];

export function VictoryConfettiCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const particles: Particle[] = [];
    const spawnBurst = (cx: number, cy: number, count: number, speedMax: number) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
        const speed = 110 + Math.random() * speedMax;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 90 - Math.random() * 80,
          size: 4 + Math.random() * 6,
          color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
          alpha: 1,
          life: 0,
          maxLife: 1.6 + Math.random() * 1.4,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 10,
          shape: Math.random() > 0.45 ? 'rect' : 'circle',
        });
      }
    };

    spawnBurst(canvas.width * 0.5, canvas.height * 0.34, 64, 340);
    spawnBurst(canvas.width * 0.25, canvas.height * 0.42, 34, 260);
    spawnBurst(canvas.width * 0.75, canvas.height * 0.42, 34, 260);

    let waveTimer = 0.7;
    let wavesLeft = 3;
    let rafId = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (wavesLeft > 0) {
        waveTimer -= dt;
        if (waveTimer <= 0) {
          wavesLeft--;
          waveTimer = 0.85;
          spawnBurst(
            canvas.width * (0.2 + Math.random() * 0.6),
            canvas.height * (0.22 + Math.random() * 0.25),
            40,
            260
          );
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.vy += 280 * dt;
        p.vx *= 0.985;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vRot * dt;
        p.alpha = Math.max(0, 1 - p.life / p.maxLife);

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.shape === 'rect') {
          ctx.fillRect(-p.size * 0.6, -p.size * 0.35, p.size * 1.2, p.size * 0.7);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="pointer-events-none fixed inset-0 z-0" aria-hidden="true" />;
}
