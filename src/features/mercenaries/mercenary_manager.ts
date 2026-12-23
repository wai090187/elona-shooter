import { rollDodge } from '../../shared/dodge';
import type { EventBus } from '../../shared/event_bus';
import type { MercenaryOffer, MercenaryStateSnapshot } from '../../shared/mercenary_types';
import { runtimeConfig } from '../../shared/runtime_config';
import type { SavedMercenaryState } from '../../shared/save_types'; import type { DamageType, TargetSnapshot } from '../../shared/types';
import { cheatAddMercenary } from './mercenary_cheats'; import { clampMercPosition, executeMercAttack, stepMercProjectiles, type MercEffect, type MercProjectile } from './mercenary_combat';
import { computeMercRebuyCost, grantMercExp } from './mercenary_leveling'; import { stepMercMudZones, type MercMudZone } from './mercenary_mud_zone';
import { createMercUnitFromOffer, processMercenaryNewDay, toHiredMercSnapshot, type MercUnit } from './mercenary_payroll';
import { exportMercSaveData, restoreMercSaveData } from './mercenary_persistence'; import { rollMercenaryOffer } from './mercenary_shop_generator';

export class MercenaryManager {
  private readonly bus: EventBus; private readonly rng: () => number;
  private offers: MercenaryOffer[] = []; private hired: MercUnit[] = [];
  private projectiles: MercProjectile[] = []; private effects: MercEffect[] = []; private mudZones: MercMudZone[] = [];
  private targets: TargetSnapshot[] = []; private bosses: TargetSnapshot[] = [];
  private maxHired = 1; private shopSlotCount = 1; private statBonusPercent = 0; private highestHeroLevel = 1;
  private rollMinPercent = -50; private rollMaxPercent = 50; private cheatMaxSlots = false;
  private totalCopper = 0; private lastPaidMap = 1; private shopMap = 0;
  private seq = 1; private paused = false; private unsubs: Array<() => void> = [];

  constructor(bus: EventBus, rng: () => number = Math.random) {
    this.bus = bus; this.rng = rng;
    this.unsubs.push(
      bus.on('economy:currency_updated', ({ totalCopper }) => { this.totalCopper = totalCopper; }),
      bus.on('input:toggle_pause', ({ paused }) => { this.paused = paused; }),
      bus.on('level:targets_updated', ({ targets }) => { this.targets = targets; }),
      bus.on('level:bosses_updated', ({ targets }) => { this.bosses = targets; }),
      bus.on('squad:updated', ({ heroes }) => { this.highestHeroLevel = heroes.reduce((mx, h) => Math.max(mx, h.level ?? 1), 1); }),
      bus.on('castle:updated', (snap) => this.syncFromCastle(snap.upgrades)),
      bus.on('level:map_cleared', ({ mapNumber }) => { this.refreshOffers(mapNumber); }),
      bus.on('level:phase_started', ({ mapNumber, phaseIndex }) => { if (phaseIndex === 1) this.handleNewDay(mapNumber); }),
      bus.on('level:target_defeated', ({ killerId, score }) => this.handleKillExp(killerId, score)),
      bus.on('mercenary:hire', ({ offerId }) => { this.hireFromOffer(offerId); }),
      bus.on('mercenary:cheat_add', ({ kind }) => { cheatAddMercenary({ bus: this.bus, kind, hired: this.hired, rollMinPercent: this.rollMinPercent, rollMaxPercent: this.rollMaxPercent, highestHeroLevel: this.highestHeroLevel, statBonusPercent: this.statBonusPercent, rng: this.rng, allocId: () => this.seq++ }); this.emitUpdated(); }),
      bus.on('mercenary:cheat_max_slots', () => { this.cheatMaxSlots = true; this.maxHired = Math.max(this.maxHired, 5); this.shopSlotCount = Math.max(this.shopSlotCount, 5); while (this.offers.length < this.shopSlotCount) this.offers.push(rollMercenaryOffer(`mo_${this.seq++}`, this.rollMinPercent, this.rollMaxPercent, this.rng, undefined, this.highestHeroLevel)); this.emitUpdated(); }),
      bus.on('mercenary:rebuy', ({ mercId }) => { this.rebuyMerc(mercId); }),
      bus.on('mercenary:dismiss', ({ mercId }) => { this.dismiss(mercId); }),
      bus.on('mercenary:set_position', ({ mercId, x, y }) => { this.setMercPosition(mercId, x, y); }),
      bus.on('level:target_attacked_player', (p) => { if (p.targetHeroId?.startsWith('merc_')) this.damageMerc(p.targetHeroId, p.damage, p.damageType ?? 'slash'); }),
      bus.on('settings:updated', () => { this.applyStatBonus(true); this.emitUpdated(); })
    );
    this.refreshOffers(0);
  }
  dispose(): void { this.unsubs.forEach((u) => u()); this.unsubs = []; }
  resetAll(): void { this.hired = []; this.projectiles = []; this.effects = []; this.mudZones = []; this.cheatMaxSlots = false; this.lastPaidMap = 1; this.shopMap = 0; this.refreshOffers(0); }

  private syncFromCastle(u: Record<string, number>): void {
    const m = runtimeConfig.mercenaries; const cu = runtimeConfig.castle.upgrades;
    this.maxHired = Math.min(5, Math.max(this.cheatMaxSlots ? 5 : 0, m.baseMaxHired) + (u.merc_max_hired ?? 0) * Math.max(0, Math.round(cu.merc_max_hired.stepValue)));
    this.statBonusPercent = Math.max(0, (u.merc_stats ?? 0) * Math.max(0, cu.merc_stats.stepValue));
    this.shopSlotCount = Math.max(this.cheatMaxSlots ? 5 : 1, m.baseShopSlots + (u.merc_shop_slots ?? 0) * Math.max(0, Math.round(cu.merc_shop_slots.stepValue)));
    this.rollMaxPercent = Math.round(m.baseRollMaxPercent);
    this.rollMinPercent = Math.min(this.rollMaxPercent, Math.round(m.baseRollMinPercent + (u.merc_min_roll ?? 0) * Math.max(0, cu.merc_min_roll.stepValue)));
    if (this.shopMap > 0 || this.cheatMaxSlots) while (this.offers.length < this.shopSlotCount) this.offers.push(rollMercenaryOffer(`mo_${this.seq++}`, this.rollMinPercent, this.rollMaxPercent, this.rng, undefined, this.highestHeroLevel));
    this.applyStatBonus(); this.emitUpdated();
  }
  private applyStatBonus(syncCooldown = false): void {
    const mult = 1 + this.statBonusPercent / 100;
    for (const h of this.hired) {
      const cfg = runtimeConfig.mercenaries.units[h.kind]; const oldMax = h.maxHp;
      h.maxHp = Math.max(1, Math.round(h.baseMaxHp * mult)); h.damage = cfg.damage <= 0 ? 0 : Math.max(1, Math.round(h.baseDamage * mult));
      h.range = Math.max(40, Math.round(cfg.range)); h.dailySalaryCopper = Math.max(0, Math.round(cfg.dailySalaryCopper));
      if (syncCooldown) { h.attackCooldown = Math.max(0.15, cfg.attackCooldown); h.attackTimer = Math.min(h.attackTimer, h.attackCooldown); }
      if (h.alive && h.maxHp > oldMax) h.hp += h.maxHp - oldMax;
      h.hp = Math.min(h.maxHp, h.hp);
    }
  }
  refreshOffers(mapNumber: number): void {
    this.shopMap = mapNumber;
    this.offers = Array.from({ length: this.shopSlotCount }, () => rollMercenaryOffer(`mo_${this.seq++}`, this.rollMinPercent, this.rollMaxPercent, this.rng, undefined, this.highestHeroLevel));
    this.emitUpdated();
  }
  hireFromOffer(offerId: string): boolean {
    if (this.hired.length >= this.maxHired) return false;
    const offer = this.offers.find((o) => o.id === offerId && !o.purchased);
    if (!offer || this.totalCopper < offer.hireCostCopper) return false;
    const used = new Set(this.hired.map((h) => h.slotIndex));
    let slotIndex = 0; while (used.has(slotIndex) && slotIndex < 5) slotIndex++;
    this.bus.emit('economy:add_copper', { amount: -offer.hireCostCopper }); offer.purchased = true;
    this.hired.push(createMercUnitFromOffer(`merc_${this.seq++}`, offer, slotIndex, this.statBonusPercent));
    this.emitUpdated(); return true;
  }
  rebuyMerc(mercId: string): boolean {
    const h = this.hired.find((u) => u.id === mercId && !u.alive); if (!h) return false;
    const cost = computeMercRebuyCost(h.kind, h.level); if (this.totalCopper < cost) return false;
    this.bus.emit('economy:add_copper', { amount: -cost });
    Object.assign(h, { alive: true, hp: h.maxHp, animState: 'idle', animTime: 0, frameIndex: 0, reviveTimer: 0, revivesLeft: Math.max(0, Math.round(runtimeConfig.mercenaries.maxRevives)) });
    this.bus.emit('mercenary:notice', { text: `Mua lại ${h.name} Lv.${h.level} (-${cost}Đ)`, color: '#4ade80', x: h.x, y: h.y - 72 });
    this.emitUpdated(); return true;
  }
  private handleKillExp(killerId: string | undefined, score: number): void {
    const h = killerId?.startsWith('merc_') ? this.hired.find((u) => u.id === killerId) : undefined; if (!h) return;
    if (grantMercExp(h, Math.max(1, Math.ceil(score / 10)), this.statBonusPercent, this.rng)) this.bus.emit('mercenary:notice', { text: `${h.name} lên Lv.${h.level}!`, color: '#fde047', x: h.x, y: h.y - 74 });
    this.emitUpdated();
  }
  setMercPosition(mercId: string, x: number, y: number): boolean {
    const h = this.hired.find((u) => u.id === mercId && u.alive); if (!h) return false;
    const c = clampMercPosition(x, y); const occ = this.hired.find((u) => u.id !== mercId && u.alive && u.x === c.x && u.y === c.y); if (occ) { occ.x = h.x; occ.y = h.y; } h.x = c.x; h.y = c.y; this.emitUpdated(); return true;
  }
  dismiss(mercId: string): void { this.hired = this.hired.filter((h) => h.id !== mercId); this.emitUpdated(); }
  private handleNewDay(mapNumber: number): void {
    const res = processMercenaryNewDay({ bus: this.bus, hired: this.hired, mapNumber, lastPaidMap: this.lastPaidMap, totalCopper: this.totalCopper });
    this.hired = res.hired; this.lastPaidMap = res.lastPaidMap; this.totalCopper = res.totalCopper; this.mudZones = []; this.emitUpdated();
  }
  damageMerc(mercId: string, rawDamage: number, damageType: DamageType): void {
    const h = this.hired.find((u) => u.id === mercId && u.alive); if (!h || rawDamage <= 0) return;
    if (rollDodge(h.dodgeChancePercent, damageType)) { this.bus.emit('combat:dodged', { x: h.x, y: h.y - 54, isHero: true, heroId: h.id }); return; }
    h.hp = Math.max(0, h.hp - Math.max(1, Math.round(rawDamage)));
    if (h.hp <= 0) {
      Object.assign(h, { alive: false, animState: 'death', animTime: 0, frameIndex: 0 });
      if (h.revivesLeft > 0) h.reviveTimer = runtimeConfig.mercenaries.reviveSeconds;
      else if (!h.revivesOnNextMap) this.bus.emit('mercenary:notice', { text: `${h.name} tử trận!`, color: '#f43f5e', x: h.x, y: h.y - 70 });
    } else if (h.animState === 'idle') Object.assign(h, { animState: 'hurt', animTime: 0, frameIndex: 0 });
    this.emitUpdated();
  }
  getGroundBlockers() { return this.hired.filter((h) => h.alive).map((h) => ({ heroId: h.id, x: h.x, y: h.y, hitRangeY: 34, isMelee: runtimeConfig.mercenaries.units[h.kind].role === 'melee' })); }
  getProjectiles(): readonly MercProjectile[] { return this.projectiles; }
  getEffects(): readonly MercEffect[] { return this.effects; }
  getMudZones(): readonly MercMudZone[] { return this.mudZones; }
  getSnapshot(): MercenaryStateSnapshot {
    const totalDailySalary = this.hired.reduce((sum, h) => sum + (h.alive ? h.dailySalaryCopper : 0), 0);
    return { maxHired: this.maxHired, shopSlotCount: this.shopSlotCount, rollMinPercent: this.rollMinPercent, rollMaxPercent: this.rollMaxPercent, statBonusPercent: this.statBonusPercent, totalDailySalary, offers: this.offers.map((o) => ({ ...o, stats: o.stats.map((s) => ({ ...s })) })), hired: this.hired.map(toHiredMercSnapshot) };
  }
  exportSaveData(): SavedMercenaryState { return exportMercSaveData({ hired: this.hired, offers: this.offers, lastPaidMap: this.lastPaidMap, shopMap: this.shopMap, seq: this.seq }); }
  restoreSaveData(data: SavedMercenaryState): void { const n = restoreMercSaveData(data); this.hired = n.hired; this.offers = n.offers; this.lastPaidMap = n.lastPaidMap; this.shopMap = n.shopMap; this.seq = n.seq; this.projectiles = []; this.effects = []; this.mudZones = []; this.applyStatBonus(); this.emitUpdated(); }
  emitUpdated(): void { this.bus.emit('mercenary:updated', this.getSnapshot()); }

  update(dt: number): void {
    if (this.paused) return;
    const allTargets = [...this.targets, ...this.bosses]; let dirty = false;
    for (const h of this.hired) {
      h.animTime += dt;
      if (!h.alive) {
        h.frameIndex = Math.min(3, Math.floor(h.animTime * 8));
        if (h.revivesLeft > 0 && (h.reviveTimer -= dt) <= 0) { Object.assign(h, { revivesLeft: h.revivesLeft - 1, alive: true, hp: h.maxHp, animState: 'idle', animTime: 0, frameIndex: 0 }); dirty = true; }
        continue;
      }
      if ((h.animState === 'attack' && h.animTime >= 0.45) || (h.animState === 'hurt' && h.animTime >= 0.3)) Object.assign(h, { animState: 'idle', animTime: 0 });
      h.frameIndex = h.animState === 'idle' ? 0 : h.animState === 'attack' ? Math.min(5, Math.floor(h.animTime * 12)) : Math.min(3, Math.floor(h.animTime * 10));
      if ((h.attackTimer -= dt) <= 0 && executeMercAttack({ bus: this.bus, unit: h, targets: allTargets, allocId: () => this.seq++, pushProjectile: (p) => this.projectiles.push(p), pushEffect: (e) => this.effects.push(e), pushMudZone: (z) => this.mudZones.push(z) })) {
        Object.assign(h, { attackTimer: Math.max(0.15, h.attackCooldown), animState: 'attack', animTime: 0, frameIndex: 0 });
      }
    }
    if (dirty) this.emitUpdated();
    this.projectiles = stepMercProjectiles(this.bus, this.projectiles, allTargets, dt, () => this.seq++, (e) => this.effects.push(e), (z) => this.mudZones.push(z));
    this.mudZones = stepMercMudZones(this.bus, this.mudZones, allTargets, dt);
    for (let i = this.effects.length - 1; i >= 0; i--) if ((this.effects[i].age += dt) >= this.effects[i].lifetime) this.effects.splice(i, 1);
  }
}
