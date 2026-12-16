export function ControlsGuideSection() {
  return (
    <section
      id="controls-guide"
      className="grid gap-6 border-t border-slate-800/80 pt-6 md:grid-cols-2"
    >
      <div>
        <h3 className="font-display text-base font-semibold text-slate-100">
          Watchtower &amp; Squad Controls
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
          Click any deployed Archer, Gunner, Mage, Swordman, Paladin, or Wall Monk on the canvas (or in Squad &amp; Passives) to focus their skills. Swordman and Paladin can roam freely outside the wall and change rows with WASD/Arrows or canvas clicks.
        </p>
      </div>
      <div>
        <h3 className="font-display text-base font-semibold text-slate-100">
          Hero Arsenals
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
          Archer unleashes elemental bow skills, Gunner fires 30-round bursts with heavy explosives, Mage casts arcane beams, lightning chains, frozen novas, and flame carpets, Swordman holds the frontline with 5 blade arts, Paladin protects with Earth Wave, Holy Aegis, Shield Bash, Holy Jump, and Immortal Guardian, and Monk stands atop the wall to heal, shield, and buff allies.
        </p>
      </div>
    </section>
  );
}
