// Loot: pickups (coins, potions, relics) and chests.
import { TAU } from './utils.js';
import { isFloor } from './dungeon.js';
import { recalcHero, createPickup } from './entities.js';
import { generateItem, itemSummary, SLOT_LABEL } from './progression.js';

// Installed on Game.prototype from game.js (see the end of that file).
export const lootMethods = {
  updatePickups(dt) {
    const hero = this.hero, st = hero.stats, d = this.dungeon;
    let anyDead = false;
    for (const p of this.pickups) {
      if (!p.alive) { anyDead = true; continue; }
      p.age += dt; p.life -= dt;
      if (p.life <= 0) { p.alive = false; anyDead = true; continue; }

      // Initial slide with bouncing off walls.
      if (Math.abs(p.vx) + Math.abs(p.vy) > 0.03) {
        const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
        if (isFloor(d, Math.floor(nx), Math.floor(p.y))) p.x = nx; else p.vx = -p.vx * 0.4;
        if (isFloor(d, Math.floor(p.x), Math.floor(ny))) p.y = ny; else p.vy = -p.vy * 0.4;
        const f = Math.exp(-4.2 * dt);
        p.vx *= f; p.vy *= f;
      } else { p.vx = 0; p.vy = 0; }
      if (p.z > 0 || p.vz !== 0) {
        p.vz -= 24 * dt; p.z += p.vz * dt;
        if (p.z <= 0) { p.z = 0; if (Math.abs(p.vz) > 2.2) p.vz = -p.vz * 0.38; else p.vz = 0; }
      }
      if (hero.dead) continue;

      const dx = hero.x - p.x, dy = hero.y - p.y, dd = Math.hypot(dx, dy);
      if (dd < st.pickupRadius && p.age > 0.35) p.magnet = true;
      if (p.magnet && dd > 0.04) {
        const sp = 6.5 + Math.min(5, p.age * 1.4);
        const step = Math.min(dd, sp * dt);
        p.x += (dx / dd) * step; p.y += (dy / dd) * step;
        p.z *= Math.exp(-8 * dt);
      }
      if (dd < 0.5) this.collectPickup(p);
    }
    if (anyDead || this.pickups.length > 70) this.pickups = this.pickups.filter(p => p.alive);
  },

  collectPickup(p) {
    const hero = this.hero, st = hero.stats;
    if (p.kind === 'coin') {
      p.alive = false;
      hero.coins += p.value; this.runStats.coins += p.value;
      if (this.time - this.lastCoinSfx > 0.05) { this.lastCoinSfx = this.time; this.audio.play('coin'); }
      this.spawnParticle({ x: p.x, y: p.y, z: 14, life: 0.3, size: 3.5, color: '#ffe08a', glow: true, rgb: '255,200,90' });
    } else if (p.kind === 'potion') {
      p.alive = false;
      if (hero.potions >= st.maxPotions) {
        hero.coins += 6; this.runStats.coins += 6;
        if (this.time - this.lastCoinSfx > 0.05) { this.lastCoinSfx = this.time; this.audio.play('coin'); }
        return;
      }
      hero.potions = Math.min(st.maxPotions, hero.potions + 1);
      this.audio.play('equip');
      this.ui.toast('<b>Potion</b> added to your belt.', 'good', 1900);
      this.ui.flashSlot('slot-potion');
      this.spawnParticle({ x: p.x, y: p.y, z: 12, life: 0.4, size: 5, color: '#9bf0b8', glow: true, rgb: '110,235,160' });
    } else if (p.kind === 'item' && p.item) {
      p.alive = false;
      const item = p.item, slot = item.slot;
      const cur = hero.equipment[slot];
      this.runStats.items++;
      if (!cur || item.score > cur.score) {
        hero.equipment[slot] = item;
        recalcHero(hero, true);
        this.audio.play('equip');
        const type = item.rarity === 'rare' ? 'rare' : 'loot';
        this.ui.toast(
          `<b>${SLOT_LABEL[slot]} equipped:</b> <span style="color:${item.color}">${item.name}</span><br>` +
          `<span style="opacity:.85">${itemSummary(item)}</span>`, type, 3600,
        );
        this.spawnParticle({ shape: 'ring', x: hero.x, y: hero.y, z: 1, life: 0.5, max: 0.5, size: 0.4, grow: 0.9, color: item.color, alpha: 0.9 });
        for (let i = 0; i < 9; i++) {
          const a = Math.random() * TAU, r = 0.2 + Math.random() * 0.4;
          this.spawnParticle({
            x: hero.x + Math.cos(a) * r, y: hero.y + Math.sin(a) * r, z: 4 + Math.random() * 14,
            vz: 1.6 + Math.random() * 1.6, life: 0.5 + Math.random() * 0.4, size: 2.4,
            color: item.color, glow: true, rgb: item.rarity === 'rare' ? '255,200,95' : item.rarity === 'magic' ? '100,170,255' : '220,225,235',
          });
        }
        this.addNumber(hero.x, hero.y, SLOT_LABEL[slot], item.color, 15, 58);
      } else {
        const refund = Math.max(4, Math.round(item.score * 0.45));
        hero.coins += refund; this.runStats.coins += refund;
        this.audio.play('coin');
        this.ui.toast(`<b>${item.name}</b> is inferior: melted down for <b>+${refund}</b> coins.`, 'info', 2400);
        this.spawnParticle({ x: p.x, y: p.y, z: 12, life: 0.32, size: 4, color: '#ffe08a', glow: true, rgb: '255,200,90' });
      }
      this.ui.updateHud(this);
    }
  },

  openChest(c) {
    if (c.opened) return;
    c.opened = true; c.openT = 0;
    this.runStats.chests++;
    this.audio.play('chest');
    const rng = this.rng;
    this.spawnParticle({ shape: 'ring', x: c.x, y: c.y, z: 1, life: 0.6, max: 0.6, size: 0.4, grow: 1.3, color: 'rgba(255,205,95,0.9)', alpha: 0.9 });
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * TAU, r = 0.1 + Math.random() * 0.35;
      this.spawnParticle({
        x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r, z: 8 + Math.random() * 10,
        vz: 2.2 + Math.random() * 2.4, gravity: 4.5, life: 0.6 + Math.random() * 0.45, size: 2.2 + Math.random() * 1.8,
        color: i % 3 === 0 ? '#fff0b8' : '#ffc75a', glow: true, rgb: '255,195,85',
      });
    }
    // Guaranteed item (with better rarity than regular loot).
    const cfg = this.floorCfg;
    const itemScale = cfg.itemScale ?? this.floorIdx;
    const roll = rng();
    const rarity = roll < 0.18 ? 'rare' : roll < 0.7 ? 'magic' : 'common';
    const items = [generateItem(rng, itemScale, { rarity })];
    if (rng() < 0.22) items.push(generateItem(rng, itemScale, {}));
    for (const it of items) {
      const pk = createPickup('item', c.x, c.y - 0.1, { item: it, life: 180 });
      pk.vz = 6.2; pk.vx *= 0.45; pk.vy *= 0.45;
      this.pickups.push(pk);
    }
    this.spawnCoins(c.x, c.y, Math.round((12 + rng() * 8) * (cfg.coinMult ?? 1)));
    if (rng() < 0.55) {
      const pot = createPickup('potion', c.x, c.y, { life: 120 });
      pot.vz = 5.8; pot.vx *= 0.45; pot.vy *= 0.45;
      this.pickups.push(pot);
    }
    this.ui.toast('Chest opened: the glint of loot lights up the room.', 'loot', 2400);
  }
};
