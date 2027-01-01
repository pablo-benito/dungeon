// Hero combat: slashes, damage, enemy death, potions and projectiles.
import { TAU, clamp } from './utils.js';
import { isFloor } from './dungeon.js';
import { createPickup, createCoins } from './entities.js';
import { generateItem, armorReduction } from './progression.js';
import { onEnemyHit, hasLineOfSight } from './ai.js';
import { aimScreenAngle } from './draw-hero.js';

// Installed on Game.prototype from game.js (see the end of that file).
export const combatMethods = {
  startSwing() {
    const hero = this.hero, st = hero.stats;
    hero.attackCd = 1 / st.attackSpeed;
    hero.swingDur = clamp(0.27 * Math.sqrt(1.65 / st.attackSpeed), 0.16, 0.31);
    hero.swingT = hero.swingDur;
    hero.swingAim = aimScreenAngle(hero.aimX, hero.aimY);
    hero.swingSign = -(hero.swingSign || 1);
    hero.swingReach = st.range;
    hero.swingArc = st.arc;
    hero.swingHit = false;
    hero.lungeVX = hero.aimX * 3.6;
    hero.lungeVY = hero.aimY * 3.6;
    this.audio.play('swing');
  },

  resolveHeroStrike() {
    const hero = this.hero, st = hero.stats, d = this.dungeon;
    let hits = 0;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const dx = e.x - hero.x, dy = e.y - hero.y;
      const dd = Math.hypot(dx, dy);
      if (dd > st.range + e.radius) continue;
      const eAng = aimScreenAngle(dx, dy);
      const diff = Math.atan2(Math.sin(eAng - hero.swingAim), Math.cos(eAng - hero.swingAim));
      const half = st.arc * 0.5 + Math.min(0.34, (e.radius / Math.max(0.6, dd)) * 0.8);
      if (Math.abs(diff) > half && dd > 0.62 + e.radius) continue;
      if (dd > 0.95 && !hasLineOfSight(d, hero.x, hero.y, e.x, e.y)) continue;
      this.hitEnemy(e, dx / (dd || 1), dy / (dd || 1));
      hits++;
    }
    if (hits > 0) this.shake(2.2 + Math.min(3, hits * 0.9));
  },

  hitEnemy(e, nx, ny) {
    const hero = this.hero, st = hero.stats;
    const crit = this.rng() < st.crit;
    let dmg = st.damage * (0.92 + this.rng() * 0.16);
    if (crit) dmg *= st.critMult;
    dmg = Math.max(1, Math.round(dmg));
    if (e.armor) dmg = Math.max(1, Math.round(dmg * (1 - e.armor)));
    e.hp -= dmg;
    e.flash = 1;
    hero.damageDealtTotal += dmg;
    this.runStats.damage += dmg;
    onEnemyHit(this, e, dmg, nx, ny);

    this.addNumber(
      e.x + (Math.random() - 0.5) * 0.3, e.y + (Math.random() - 0.5) * 0.3,
      crit ? `${dmg}!` : `${dmg}`, crit ? '#ffe27a' : '#fff1dd',
      crit ? 24 : 17, e.type === 'boss' ? 74 : e.type === 'chaos' ? 62 : 40,
    );

    const px = e.x - nx * e.radius * 0.6, py = e.y - ny * e.radius * 0.6;
    for (let i = 0; i < (crit ? 9 : 5); i++) {
      const a = Math.atan2(ny, nx) + Math.PI + (Math.random() - 0.5) * 2.4;
      const sp = 1.2 + Math.random() * 2.4;
      this.spawnParticle({
        shape: 'spark', x: px, y: py, z: 18 + Math.random() * 16,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 0.6 + Math.random(),
        life: 0.18 + Math.random() * 0.14, size: 1.7, color: crit ? '#ffe08a' : '#ffd2a0',
      });
    }
    this.spawnParticle({ x: px, y: py, z: 22, life: 0.22, size: crit ? 7 : 4.5, color: '#fff0c8', glow: true, rgb: '255,210,140' });
    this.audio.play(crit ? 'crit' : 'hit');

    if (st.lifesteal > 0 && hero.hp < st.maxHp) {
      const before = hero.hp;
      hero.hp = Math.min(st.maxHp, hero.hp + dmg * st.lifesteal);
      const gained = Math.round(hero.hp - before);
      if (gained >= 1) this.addNumber(hero.x, hero.y, `+${gained}`, '#8bea9f', 14, 46);
    }
    if (e.hp <= 0) this.killEnemy(e);
  },

  killEnemy(e) {
    if (!e.alive) return;
    const hero = this.hero, d = this.dungeon, rng = this.rng;
    e.alive = false; e.hp = 0; e.state = 'dead'; e.deadT = 0; e.moving = false; e.kx = 0; e.ky = 0;
    hero.kills++;
    this.runStats.kills++;

    hero.xp += e.xp;
    this.addNumber(e.x, e.y - 0.15, `+${e.xp} XP`, '#c3abff', 14, 46);
    this.audio.play('kill');

    // Dust and bones.
    const cols = e.type === 'skeleton' ? ['#efe9d8', '#b9a7ee', '#8d86a0'] : e.type === 'chaos' ? ['#aeb7ca', '#d9b25e', '#a43b2c', '#4b5266'] : e.type === 'orc' ? ['#8a9759', '#d9b25e', '#5e667a', '#c8a15d'] : ['#74ab50', '#c8a15d', '#e9dcc0', '#4e8138'];
    const n = e.type === 'chaos' ? 20 : e.type === 'orc' ? 16 : 10;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = 0.5 + Math.random() * 1.9;
      this.spawnParticle({
        x: e.x, y: e.y, z: 8 + Math.random() * 26,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 1.4 + Math.random() * 2.4, gravity: 7.5,
        life: 0.45 + Math.random() * 0.38, size: 2.2 + Math.random() * 2.6, color: cols[i % cols.length],
      });
    }

    if (e.isBoss) { this.onBossDefeated(e); return; }

    // Loot: coins, maybe a potion and an item.
    const cfg = this.floorCfg;
    const mult = e.type === 'chaos' ? 2.1 : e.type === 'orc' ? 1.6 : e.type === 'skeleton' ? 1.15 : 1;
    const coins = Math.max(1, Math.round((3 + rng() * 4) * mult * (cfg.coinMult ?? 1)));
    this.spawnCoins(e.x, e.y, coins);
    const potChance = (e.type === 'chaos' ? 0.3 : e.type === 'orc' ? 0.24 : 0.13) + (hero.potions === 0 ? 0.08 : 0);
    if (rng() < potChance) {
      const pot = createPickup('potion', e.x, e.y, { life: 50 });
      pot.vz = 5.5; pot.vx *= 0.5; pot.vy *= 0.5;
      this.pickups.push(pot);
    }
    const itemChance = e.type === 'chaos' ? 0.5 : e.type === 'orc' ? 0.36 : e.type === 'skeleton' ? 0.24 : 0.15;
    if (rng() < itemChance) {
      const item = generateItem(rng, cfg.itemScale ?? this.floorIdx, {});
      const pk = createPickup('item', e.x, e.y, { item, life: 150 });
      pk.vz = 6; pk.vx *= 0.5; pk.vy *= 0.5;
      this.pickups.push(pk);
    }

    this.checkRoomCleared(e.roomId);
    void d;
  },

  spawnCoins(x, y, total) {
    const count = Math.max(2, Math.min(6, Math.round(total / 4)));
    const coins = createCoins(x, y, total, count);
    for (const c of coins) {
      c.life = 55 + Math.random() * 20;
      c.vx *= 1.15; c.vy *= 1.15;
      this.pickups.push(c);
    }
  },

  drinkPotion() {
    const hero = this.hero, st = hero.stats;
    if (hero.potionCd > 0 || hero.dead) return;
    if (hero.potions <= 0) {
      if (this.time - this.lastNoPotionToast > 2.5) {
        this.lastNoPotionToast = this.time;
        this.audio.play('sealed');
        this.ui.toast('You have no <b>potions</b> left. Look for chests or loot.', 'warn', 2200);
      }
      return;
    }
    if (hero.hp >= st.maxHp - 0.5) {
      if (this.time - this.lastNoPotionToast > 2.2) {
        this.lastNoPotionToast = this.time;
        this.ui.toast('Your health is already full.', 'info', 1800);
      }
      return;
    }
    hero.potions--;
    hero.potionCd = 0.5;
    hero.potionFlash = 1;
    const before = hero.hp;
    hero.hp = Math.min(st.maxHp, hero.hp + Math.round(st.maxHp * st.potionHeal));
    const real = Math.round(hero.hp - before);
    this.addNumber(hero.x, hero.y, `+${real}`, '#8bea9f', 21, 52);
    this.audio.play('potion');
    this.spawnParticle({ shape: 'ring', x: hero.x, y: hero.y, z: 1, life: 0.55, max: 0.55, size: 0.45, grow: 1.0, color: 'rgba(120,235,165,0.9)', alpha: 0.85 });
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * TAU, r = 0.2 + Math.random() * 0.45;
      this.spawnParticle({
        x: hero.x + Math.cos(a) * r, y: hero.y + Math.sin(a) * r, z: 4 + Math.random() * 18,
        vz: 1.2 + Math.random() * 1.4, life: 0.5 + Math.random() * 0.35, size: 2.4,
        color: '#9bf0b8', glow: true, rgb: '110,235,160', alpha: 0.9,
      });
    }
    this.ui.flashSlot('slot-potion');
  },

  damageHero(amount, srcX, srcY) {
    const hero = this.hero;
    if (hero.dead || this.state !== 'playing') return false;
    if (hero.invuln > 0 || hero.dashInvuln > 0) return false;
    const st = hero.stats;
    const dmg = Math.max(1, Math.round(amount * (1 - armorReduction(st.armor))));
    hero.hp -= dmg;
    hero.hurtFlash = 1;
    hero.invuln = 0.62;
    hero.hitsTaken++;
    this.runStats.damageTaken += dmg;
    const dx = hero.x - srcX, dy = hero.y - srcY, l = Math.hypot(dx, dy) || 1;
    const kb = Math.min(5.5, 1.8 + dmg * 0.12);
    hero.lungeVX = (dx / l) * kb; hero.lungeVY = (dy / l) * kb;
    this.addNumber(hero.x, hero.y, `-${dmg}`, '#ff7b6e', 19, 52);
    this.shake(6 + Math.min(10, dmg * 0.35));
    this.audio.play('hurt');
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * TAU, sp = 1 + Math.random() * 2.2;
      this.spawnParticle({
        shape: 'spark', x: hero.x, y: hero.y, z: 20 + Math.random() * 14,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 0.8 + Math.random(),
        life: 0.2 + Math.random() * 0.14, size: 1.8, color: '#ff6f62',
      });
    }
    if (hero.hp <= 0) { this.die(); return true; }
    return true;
  },

  updateProjectiles(dt) {
    const hero = this.hero, d = this.dungeon;
    let anyDead = false;
    for (const p of this.projectiles) {
      if (!p.alive) { anyDead = true; continue; }
      p.age += dt; p.spin += dt * 7;
      if (p.age >= p.life) { p.alive = false; anyDead = true; continue; }
      const steps = Math.max(1, Math.ceil((p.speed * dt) / 0.2));
      const sx = p.vx * dt / steps, sy = p.vy * dt / steps;
      for (let s = 0; s < steps && p.alive; s++) {
        p.x += sx; p.y += sy;
        if (!isFloor(d, Math.floor(p.x), Math.floor(p.y))) {
          p.alive = false;
          this.spawnParticle({ x: p.x, y: p.y, z: 20, life: 0.28, size: 7, color: p.color, glow: true, rgb: '200,150,255' });
          break;
        }
        let blockedByObs = false;
        for (const o of d.obstacles) {
          const ox = o.x - p.x, oy = o.y - p.y, rr = o.r + p.radius * 0.6;
          if (ox * ox + oy * oy < rr * rr) { blockedByObs = true; break; }
        }
        if (blockedByObs) {
          p.alive = false;
          this.spawnParticle({ x: p.x, y: p.y, z: 20, life: 0.28, size: 7, color: p.color, glow: true, rgb: '200,150,255' });
          break;
        }
        if (!hero.dead) {
          const dx = hero.x - p.x, dy = hero.y - p.y;
          const rr = p.hitR + hero.radius;
          if (dx * dx + dy * dy < rr * rr) {
            if (hero.invuln > 0 || hero.dashInvuln > 0) continue; // passes through the invulnerable hero
            p.alive = false;
            this.spawnParticle({ x: p.x, y: p.y, z: 24, life: 0.3, size: 9, color: p.color, glow: true, rgb: '220,160,255' });
            this.damageHero(p.damage, p.x - p.vx * 0.12, p.y - p.vy * 0.12);
            break;
          }
        }
      }
      if (!p.alive) anyDead = true;
    }
    if (anyDead) this.projectiles = this.projectiles.filter(p => p.alive);
  }
};
