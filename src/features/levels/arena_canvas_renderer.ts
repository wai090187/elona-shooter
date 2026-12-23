import { renderBossActor } from '../bosses/boss_renderer';
import { renderMageGroundZones } from '../combat/mage_fx_renderer';
import { renderCombatProjectiles } from '../combat/projectile_renderer';
import { renderEnemyActor } from '../enemies/enemy_renderer';
import { renderMercenaries, renderMercMudZones, renderMercProjectilesAndEffects, renderMercRowGuides, renderMercenaryHudOverlays } from '../mercenaries/mercenary_renderer';
import { renderHeroBuffEffects, renderHeroUnderfootBuffEffects, renderMonkSupportEffects } from '../player/monk_renderer';
import type { PlayerSnapshot } from '../player/player';
import type { HiredMercenarySnapshot } from '../../shared/mercenary_types';
import { runtimeConfig } from '../../shared/runtime_config';
import { isBossKind, type TargetSnapshot } from '../../shared/types';
import { renderDeployedHero, type ArenaFrameInput } from './stage_hero_renderer';
import {
  renderDefenseSlotGuides,
  renderDefenseStageBackground,
  renderHeroHudOverlays,
  renderPopupsAndCrosshair,
} from './stage_renderer';
import levelStats from './stats.json';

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
  const { squad, mercenaries, enemies, bosses, combat, stage } = engine;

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

  const hiredMercs = mercenaries.getSnapshot().hired;
  renderMercRowGuides(ctx, hiredMercs);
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
  renderMercMudZones(ctx, mercenaries.getMudZones());

  type DrawEntry =
    | { kind: 'hero'; y: number; snap: PlayerSnapshot }
    | { kind: 'target'; y: number; target: TargetSnapshot }
    | { kind: 'merc'; y: number; merc: HiredMercenarySnapshot };

  const drawList: DrawEntry[] = [
    ...squad.getGroundSnapshots().map((snap) => ({ kind: 'hero' as const, y: snap.y, snap })),
    ...hiredMercs.map((merc) => ({ kind: 'merc' as const, y: merc.y, merc })),
    ...enemies.getEnemies().map((target) => ({ kind: 'target' as const, y: target.y, target })),
    ...bosses.getBosses().map((target) => ({ kind: 'target' as const, y: target.y, target })),
  ].sort((a, b) => a.y - b.y);

  for (const entry of drawList) {
    if (entry.kind === 'hero') {
      renderDeployedHero(ctx, atlases, entry.snap, entry.snap.id === activeHeroId);
    } else if (entry.kind === 'merc') {
      renderMercenaries(ctx, atlases.mercenary, [entry.merc], false);
    } else if (isBossKind(entry.target.kind)) {
      renderBossActor(ctx, atlases.boss, entry.target);
    } else {
      renderEnemyActor(ctx, atlases.enemy, entry.target);
    }
  }
  renderHeroHudOverlays(ctx, activeHeroId, allHeroSnaps, runtimeConfig.progression.showUnselectedHeroInfo);
  renderMercenaryHudOverlays(ctx, hiredMercs);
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

  renderMercProjectilesAndEffects(ctx, mercenaries.getProjectiles(), mercenaries.getEffects());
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
          maxRange: focusedSnap.normalRange ?? Math.round(levelStats.width * (2 / 3)),
        }
      : undefined;
  renderPopupsAndCrosshair(ctx, stage.getPopups(), aimX, aimY, gunnerRangeGuide);
  ctx.restore();
}
