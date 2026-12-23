export interface Point2D {
  x: number;
  y: number;
}

export function hashNoise(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

export function buildArcPoints(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  bowOffset: number,
  seed: number,
  steps: number
): Point2D[] {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  const jitterAmp = Math.min(18, Math.max(6, len * 0.085));
  const points: Point2D[] = [{ x: ax, y: ay }];

  for (let s = 1; s < steps; s++) {
    const t = s / steps;
    const envelope = Math.sin(Math.PI * t);
    const n1 = hashNoise(seed + s * 13.7);
    const n2 = hashNoise(seed * 1.7 + s * 29.3);
    const offset = bowOffset * envelope + n1 * jitterAmp * (0.55 + envelope * 0.45);
    const along = n2 * (len / steps) * 0.22;
    points.push({
      x: ax + dx * t + (dx / len) * along + nx * offset,
      y: ay + dy * t + (dy / len) * along + ny * offset,
    });
  }
  points.push({ x: bx, y: by });
  return points;
}

function strokeBoltPath(ctx: CanvasRenderingContext2D, pts: Point2D[]): void {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
}

export function drawLightningStrand(
  ctx: CanvasRenderingContext2D,
  pts: Point2D[],
  alpha: number,
  widthScale: number
): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = `rgba(14, 165, 233, ${alpha * 0.42})`;
  ctx.lineWidth = 9.5 * widthScale;
  strokeBoltPath(ctx, pts);

  ctx.strokeStyle = `rgba(103, 232, 249, ${alpha * 0.92})`;
  ctx.lineWidth = 4.2 * widthScale;
  strokeBoltPath(ctx, pts);

  ctx.strokeStyle = `rgba(240, 249, 255, ${Math.min(1, alpha * 1.05)})`;
  ctx.lineWidth = 1.75 * widthScale;
  strokeBoltPath(ctx, pts);
}

export function drawGoldSparkArcs(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  alpha: number,
  seed: number,
  count: number
): void {
  ctx.strokeStyle = `rgba(253, 224, 71, ${alpha * 0.92})`;
  ctx.lineWidth = 1.5;
  for (let k = 0; k < count; k++) {
    const angle = hashNoise(seed + k * 7.3) * Math.PI;
    const r0 = radius * (0.28 + 0.32 * Math.abs(hashNoise(seed + k * 19.1)));
    const r1 = r0 + radius * 0.42;
    const midA = angle + hashNoise(seed + k * 31.7) * 0.55;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * r0, cy + Math.sin(angle) * r0);
    ctx.lineTo(cx + Math.cos(midA) * ((r0 + r1) * 0.52), cy + Math.sin(midA) * ((r0 + r1) * 0.52));
    ctx.lineTo(cx + Math.cos(angle + 0.18) * r1, cy + Math.sin(angle + 0.18) * r1);
    ctx.stroke();
  }
}
