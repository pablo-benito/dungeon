// Salas: avisos e interacción (cofres y escaleras), descenso de planta, jefe y transiciones.
import { TAU } from './utils.js';
import { FLOORS, markRoomDiscovered } from './dungeon.js';
import { createPickup } from './entities.js';
import { alertRoom } from './ai.js';

// Se instalan en Game.prototype desde game.js (ver el final de ese archivo).
export const roomMethods = {
  updatePrompt() {
    const hero = this.hero, d = this.dungeon;
    let text = '';
    if (this.state === 'playing' && hero && !hero.dead && d) {
      let bestD = 1.45, best = null;
      for (const c of d.chests) {
        if (c.opened) continue;
        const dd = Math.hypot(c.x - hero.x, c.y - hero.y);
        if (dd < bestD) { bestD = dd; best = { kind: 'chest', c }; }
      }
      const st = d.stairs;
      if (st && st.kind === 'stairs') {
        const dd = Math.hypot(st.x - hero.x, st.y - hero.y);
        if (dd < 1.8 && (st.active || dd < 1.25 || bestD > 1.05)) best = { kind: 'stairs', st };
      }
      if (best) {
        if (best.kind === 'chest') text = 'Abrir cofre';
        else if (best.st.active) {
          const next = FLOORS[this.floorIdx + 1];
          text = next ? `Descender a la planta ${next.roman} — ${next.name}` : 'Descender';
        } else text = 'Escaleras selladas: limpia la sala';
      }
    }
    this.ui.setPrompt(text);
  },

  tryInteract() {
    if (this.state !== 'playing') return;
    const hero = this.hero, d = this.dungeon;
    for (const c of d.chests) {
      if (!c.opened && Math.hypot(c.x - hero.x, c.y - hero.y) < 1.45) { this.openChest(c); return; }
    }
    const st = d.stairs;
    if (st && st.kind === 'stairs' && Math.hypot(st.x - hero.x, st.y - hero.y) < 1.8) {
      if (st.active) this.beginDescend();
      else {
        if (this.time - this.lastDeniedSfx > 0.4) { this.lastDeniedSfx = this.time; this.audio.play('sealed'); }
        this.ui.toast('Las escaleras siguen <b>selladas</b>: acaba con los enemigos de esta sala.', 'warn', 2600);
      }
    }
  },

  beginDescend() {
    if (this.state !== 'playing') return;
    const next = this.floorIdx + 1;
    if (next >= FLOORS.length) return;
    this.state = 'transition';
    this.stateTime = 0;
    this.transition = { phase: 'out', t: 0, next };
    this.input.clear();
    this.audio.play('stairs');
    this.audio.setDucked(true);
    this.ui.setPrompt('');
    this.ui.fade(true);
  },

  updateTransition(dt) {
    const tr = this.transition;
    if (!tr) { this.state = 'playing'; return; }
    tr.t += dt;
    this.updateFx(dt);
    this.updateCamera(dt);
    if (tr.phase === 'out' && tr.t >= 0.46) {
      const hero = this.hero, keepHp = hero.hp;
      this.loadFloor(tr.next);
      const heal = Math.round(hero.stats.maxHp * 0.22);
      hero.hp = Math.min(hero.stats.maxHp, keepHp + heal);
      hero.potions = Math.min(hero.stats.maxPotions, hero.potions + 1);
      this.audio.setDucked(false);
      this.audio.setScene('explore', this.floorIdx);
      this.ui.fade(false);
      const cfg = this.floorCfg;
      this.ui.banner(`PLANTA ${cfg.roman} · ${cfg.num}/3`, cfg.name, 3000);
      this.ui.toast('Recuperas algo de vida y <b>+1 poción</b> al descender.', 'good', 3200);
      this.transition = null;
      this.state = 'playing';
      this.stateTime = 0;
      this.input.clear();
      this.ui.updateHud(this);
    }
  },

  onRoomDiscovered(rid) {
    const d = this.dungeon, room = d.rooms[rid];
    const first = markRoomDiscovered(d, rid);
    if (!first) return;
    this.runStats.rooms++;
    const hasBoss = this.enemies.some(e => e.alive && e.roomId === rid && e.isBoss);
    alertRoom(this, rid, 0.28);
    if (hasBoss) return; // onBossAlert se encarga del anuncio
    if (d.stairs && d.stairs.roomId === rid) {
      this.ui.toast('Un aire gélido recorre la sala... las <b>escaleras</b> están cerca.', 'info', 3000);
    } else if (room && !room.isSpawn) {
      this.ui.toast('Los moradores de la sala <b>despiertan</b>.', 'warn', 1900);
    }
  },

  checkRoomCleared(roomId) {
    const d = this.dungeon, room = d.rooms[roomId];
    if (!room || !room.discovered || room.cleared) return;
    if (this.enemies.some(e => e.alive && e.roomId === roomId)) return;
    room.cleared = true;
    this.runStats.cleared++;
    if (room.isBoss) return;
    const st = d.stairs;
    if (st && st.roomId === roomId) {
      if (st.kind === 'stairs' && !st.active) {
        st.active = true;
        this.audio.play('levelReady');
        this.ui.toast('¡Las <b>escaleras</b> han despertado! Desciende cuando quieras (E).', 'level', 4200);
        const pot = createPickup('potion', st.x + 0.85, st.y - 0.65, { life: 150 });
        pot.vz = 5.5; pot.vx *= 0.4; pot.vy *= 0.4;
        if (!this.blocked(pot.x, pot.y, 0.12)) this.pickups.push(pot);
        this.updateObjective();
      }
      return;
    }
    this.ui.toast('Sala despejada.', 'good', 1900);
    if (this.rng() < 0.42) {
      const pot = createPickup('potion', room.cx, room.cy, { life: 100 });
      if (!this.blocked(pot.x, pot.y, 0.15)) this.pickups.push(pot);
    }
  },

  onBossAlert(e) {
    this.audio.play('bossRoar');
    this.audio.setScene('boss', this.floorIdx);
    this.ui.banner('GUARDIÁN DEL TRONO', e.name, 3500);
    this.shake(11);
    this.updateObjective();
  },

  onBossEnrage(e) {
    this.audio.play('bossRoar');
    this.ui.banner('¡FURIA FINAL!', 'Morgrath se entrega a la nigromancia', 2600);
    this.shake(16);
    this.spawnShockwave(e.x, e.y, 2.9, '#ff6a5a');
    this.updateObjective();
  },

  onBossDefeated(e) {
    this.audio.play('bossRoar');
    this.audio.play('portal');
    this.audio.setScene('explore', this.floorIdx);
    this.shake(22);
    this.spawnShockwave(e.x, e.y, 4.4, '#d58aff');
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * TAU, r = Math.random() * 2.6;
      this.spawnParticle({
        x: e.x + Math.cos(a) * r, y: e.y + Math.sin(a) * r, z: 6 + Math.random() * 50,
        vx: Math.cos(a) * 0.8, vy: Math.sin(a) * 0.8, vz: 1.5 + Math.random() * 3, gravity: 4,
        life: 0.8 + Math.random() * 0.7, size: 3 + Math.random() * 3,
        color: i % 3 === 0 ? '#ffd27a' : i % 3 === 1 ? '#d58aff' : '#9ce4ff', glow: true, rgb: i % 2 ? '190,100,255' : '255,200,120',
      });
    }
    // Los secuaces restantes se deshacen en polvo.
    for (const o of this.enemies) {
      if (o.alive && o !== e) {
        o.alive = false; o.hp = 0; o.state = 'dead'; o.deadT = 0; o.moving = false;
        for (let i = 0; i < 7; i++) {
          const a = Math.random() * TAU, sp = 0.5 + Math.random() * 1.4;
          this.spawnParticle({ x: o.x, y: o.y, z: 10 + Math.random() * 24, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 1.5 + Math.random() * 2, gravity: 6, life: 0.5 + Math.random() * 0.4, size: 2.6, color: i % 2 ? '#d58aff' : '#efe9d8' });
        }
      }
    }
    for (const p of this.projectiles) p.alive = false;
    this.projectiles = [];
    this.victoryT = 2.6;
    this.ui.banner('EL REY HA CAÍDO', 'La cripta se queda en silencio...', 2600);
    this.ui.toast('<b>Morgrath</b> ha sido derrotado. Su ejército se deshace en polvo.', 'level', 3600);
    this.updateObjective();
  }
};
