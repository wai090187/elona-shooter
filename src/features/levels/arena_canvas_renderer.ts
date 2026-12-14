import type { ArenaAtlases, GameEngineInstance } from '../../core/engine_types';
import { isBossKind } from '../bosses/boss_manager';
import { renderBossActor } from '../bosses/boss_renderer';
import { renderMageGroundZones } from '../combat/mage_fx_renderer';
import { renderCombatProjectiles } from '../combat/projectile_renderer';
import { renderEnemyActor } from '../enemies/enemy_renderer';
import { renderGunnerPlayer } from '../player/gunner_renderer';
import { renderMagePlayer } from '../player/mage_renderer';
import {
  renderHeroBuffEffects,
  renderHeroUnderfootBuffEffects,
  renderMonkPlayer,
  renderMonkSupportEffects,
  type MonkSupportEffect,
} from '../player/monk_renderer';
import { renderArcherPlayer } from '../player/player_renderer';
import type { PlayerSnapshot } from '../player/player';
import { renderPaladinPlayer } from '../player/paladin_renderer';
import { renderSwordmanPlayer } from '../player/swordman_renderer';
import { runtimeConfig } from '../../shared/runtime_config';
import type { HeroSlotId, TargetSnapshot } from '../../shared/types';
import {
  renderDefenseSlotGuides,
  renderDefenseStageBackground,
  renderPopupsAndCrosshair,
} from './stage_renderer';
import levelStats from './stats.json';

interface ArenaFrameInput {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  engine: Pick<GameEngineInstance, 'squad' | 'enemies' | 'bosses' | 'combat' | 'stage'>;
  atlases: ArenaAtlases;
  monkEffects: MonkSupportEffect[];
  positioningSlotId: HeroSlotId | null;
  bossShakeTimer: number;
  bossFlashColor: string;
}

function renderDeployedHero(
  ctx: CanvasRenderingContext2D,
  atlases: ArenaAtlases,
  snap: PlayerSnapshot,
  isActive: boolean
): void {
  if (snap.heroClass === 'gunner') {
    renderGunnerPlayer(ctx, atlases.gunner, snap, isActive);
  } else if (snap.heroClass === 'swordman') {
    renderSwordmanPlayer(ctx, atlases.swordman, snap, isActive);
  } else if (snap.heroClass === 'paladin') {
    renderPaladinPlayer(ctx, atlases.paladin, snap, isActive);
  } else if (snap.heroClass === 'mage') {
    renderMagePlayer(ctx, atlases.mage, snap, isActive);
  } else if (snap.heroClass === 'monk') {
    renderMonkPlayer(ctx, atlases.monk, snap, isActive);
  } else {
    renderArcherPlayer(ctx, atlases.archer, snap, isActive);
  }
}

export function renderArenaFrame({
  ctx,
  width,
  height,
  engine,
  atlases,
  monkEffects,
  positioningSlotId,
  bossShakeTimer,
  bossFlashColor,
}: ArenaFrameInput): void {
  const { squad, enemies, bosses, combat, stage } = engine;

  ctx.save();
  if (bossShakeTimer > 0) {
    const mag = (bossShakeTimer / 0.24) * 5;
    ctx.translate(
      Math.round((Math.random() * 2 - 1) * mag),
      Math.round((Math.random() * 2 - 1) * mag)
    );
  }

  renderDefenseStageBackground(ctx, width, height);

  const allHeroSnaps = squad.getAllSnapshots();
  const activeHeroId = squad.getActiveHeroId();
  const focusedSnap = allHeroSnaps.find((h) => h.id === activeHeroId) ?? allHeroSnaps[0];
  const aimX = focusedSnap?.aimX ?? 520;
  const aimY = focusedSnap?.aimY ?? 380;

  renderDefenseSlotGuides(
    ctx,
    squad.getSlotLayouts(),
    activeHeroId,
    allHeroSnaps,
    positioningSlotId,
    squad.getCastleStatus(),
    runtimeConfig.progression.showUnselectedHeroInfo
  );

  renderHeroUnderfootBuffEffects(ctx, atlases.monk, allHeroSnaps);

  const towerSnap = squad.getTowerSnapshot();
  if (towerSnap) {
    renderDeployedHero(ctx, atlases, towerSnap, towerSnap.id === activeHeroId);
  }

  const wallSnap = squad.getWallSnapshot();
  if (wallSnap) {
    renderDeployedHero(ctx, atlases, wallSnap, wallSnap.id === activeHeroId);
  }

  renderMageGroundZones(
    ctx,
    atlases.mage,
    combat.getProjectiles(),
    runtimeConfig.archer.spriteScale
  );

  type DrawEntry =
    | { kind: 'hero'; y: number; snap: PlayerSnapshot }
    | { kind: 'target'; y: number; target: TargetSnapshot };

  const drawList: DrawEntry[] = [
    ...squad.getGroundSnapshots().map((snap) => ({ kind: 'hero' as const, y: snap.y, snap })),
    ...enemies.getEnemies().map((target) => ({ kind: 'target' as const, y: target.y, target })),
    ...bosses.getBosses().map((target) => ({ kind: 'target' as const, y: target.y, target })),
  ].sort((a, b) => a.y - b.y);

  for (const entry of drawList) {
    if (entry.kind === 'hero') {
      renderDeployedHero(ctx, atlases, entry.snap, entry.snap.id === activeHeroId);
    } else if (isBossKind(entry.target.kind)) {
      renderBossActor(ctx, atlases.boss, entry.target, aimX, aimY);
    } else {
      renderEnemyActor(ctx, atlases.enemy, entry.target, aimX, aimY);
    }
  }

  renderCombatProjectiles(
    ctx,
    atlases.archer,
    atlases.gunner,
    atlases.mage,
    atlases.paladin,
    atlases.enemy,
    combat.getProjectiles(),
    combat.getEnemyProjectiles(),
    combat.getEffects(),
    runtimeConfig.archer.spriteScale
  );

  renderMonkSupportEffects(ctx, atlases.monk, monkEffects);
  renderHeroBuffEffects(ctx, atlases.monk, allHeroSnaps);

  if (bossShakeTimer > 0 && bossFlashColor) {
    ctx.fillStyle = bossFlashColor;
    ctx.globalAlpha = bossShakeTimer / 0.24;
    ctx.fillRect(
      levelStats.barricadeX - 18,
      levelStats.laneTopY,
      36,
      levelStats.laneBottomY - levelStats.laneTopY
    );
    ctx.globalAlpha = 1;
  }

  const gunnerRangeGuide =
    focusedSnap && focusedSnap.heroClass === 'gunner' && focusedSnap.hp > 0 && !focusedSnap.autoFire
      ? {
          originX: focusedSnap.x,
          originY: focusedSnap.y - 30,
          maxRange: Math.round(levelStats.width * (2 / 3)),
        }
      : undefined;
  renderPopupsAndCrosshair(ctx, stage.getPopups(), aimX, aimY, gunnerRangeGuide);
  ctx.restore();
}
