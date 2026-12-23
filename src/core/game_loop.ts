import type { GameSpeedMultiplier } from '../shared/types';

export type { GameSpeedMultiplier };
export const GAME_SPEED_OPTIONS: readonly GameSpeedMultiplier[] = [1, 1.5, 2, 3];
export const MAX_SIM_SUBSTEP_DT = 0.025;

export function computeSubSteppedTicks(
  dt: number,
  speedMultiplier: GameSpeedMultiplier,
  maxStep = MAX_SIM_SUBSTEP_DT
): { steps: number; stepDt: number; totalDt: number } {
  const safeDt = Math.max(0, dt);
  const totalDt = safeDt * speedMultiplier;
  if (totalDt <= 0) return { steps: 1, stepDt: 0, totalDt: 0 };
  const steps = Math.max(1, Math.ceil(totalDt / Math.max(0.005, maxStep) - 1e-9));
  return { steps, stepDt: totalDt / steps, totalDt };
}

export class GameLoop {
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private running = false;
  private readonly onTick: (dt: number) => void;

  constructor(onTick: (dt: number) => void) {
    this.onTick = onTick;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTimestamp = performance.now();
    const frame = (now: number) => {
      if (!this.running) return;
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      // Clamp dt to avoid physics jumps when tab resumes
      const dt = Math.min(rawDt, 0.05);
      this.onTick(dt);
      this.rafId = requestAnimationFrame(frame);
    };
    this.rafId = requestAnimationFrame(frame);
  }

  stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
