import type { ActiveProjectile } from './combat';
export { renderGravityExplosionEffect } from './gunner_gravity_explosion_renderer';

/** Renders the slow black-hole lightning orb (matching frames 2–4 of the Gravity Cannon sheet). */
export function renderGravityCannonProjectile(ctx: CanvasRenderingContext2D, proj: ActiveProjectile): void {
  const t = proj.age * 10;
  ctx.save();
  ctx.translate(Math.round(proj.x), Math.round(proj.y));
  ctx.rotate(proj.angle);

  for (let i = -2; i <= 2; i++) {
    const len = 34 + ((Math.abs(i) * 13 + Math.floor(t * 7)) % 28);
    const yOff = i * 5.2;
    const g = ctx.createLinearGradient(-len, yOff, -6, yOff);
    g.addColorStop(0, 'rgba(168, 85, 247, 0)');
    g.addColorStop(0.65, i % 2 === 0 ? 'rgba(192, 132, 252, 0.72)' : 'rgba(56, 189, 248, 0.65)');
    g.addColorStop(1, 'rgba(240, 249, 255, 0.9)');
    ctx.strokeStyle = g;
    ctx.lineWidth = i === 0 ? 3 : 1.7;
    ctx.beginPath();
    ctx.moveTo(-len, yOff);
    ctx.lineTo(-8, yOff * 0.45);
    ctx.stroke();
  }

  for (let rIdx = 0; rIdx < 2; rIdx++) {
    const rx = -18 - rIdx * 16 - ((t * 4) % 8);
    ctx.strokeStyle = rIdx === 0 ? 'rgba(192, 132, 252, 0.85)' : 'rgba(125, 211, 252, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(rx, 0, 5, 13 + rIdx * 4, 0, -Math.PI * 0.75, Math.PI * 0.75);
    ctx.stroke();
  }

  const aura = ctx.createRadialGradient(0, 0, 6, 0, 0, 28);
  aura.addColorStop(0, '#090218');
  aura.addColorStop(0.45, 'rgba(168, 85, 247, 0.95)');
  aura.addColorStop(0.75, 'rgba(56, 189, 248, 0.55)');
  aura.addColorStop(1, 'rgba(88, 28, 135, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 1.6;
  for (let a = 0; a < 4; a++) {
    const baseAng = t * 0.8 + a * (Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(Math.cos(baseAng) * 11, Math.sin(baseAng) * 11);
    ctx.lineTo(Math.cos(baseAng + 0.35) * 18, Math.sin(baseAng + 0.35) * 18);
    ctx.lineTo(Math.cos(baseAng - 0.15) * 26, Math.sin(baseAng - 0.15) * 26);
    ctx.stroke();
  }

  ctx.fillStyle = '#03010a';
  ctx.beginPath();
  ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e879f9';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}
