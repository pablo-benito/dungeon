// Rooms: prompts and interaction (chests and stairs), floor descent, boss and transitions.
import { TAU } from './utils.js';
import { FLOORS, FLOOR_COUNT, markRoomDiscovered, isFloor } from './dungeon.js';
import { createPickup, createEnemy } from './entities.js';
import { alertRoom } from './ai.js';

// Installed on Game.prototype from game.js (see the end of that file).
export const roomMethods = {
  // Single source of truth for the highlighted interaction; both the prompt and
  // E / the Use button resolve the same nearest target (so a chest next to the
  // stairs never steals the interaction the prompt is advertising).
  getInteraction() {
    const hero = this.hero, d = this.dungeon;
    if (this.state !== 'playing' || !hero || hero.dead || !d) return null;
    let bestD = 1.45, best = null;
    for (const c of d.chests) {
      if (c.opened) continue;
      const dd = Math.hypot(c.x - hero.x, c.y - hero.y);
      if (dd < bestD) { bestD = dd; best = { kind: 'chest', c }; }
    }
    for (const p of d.props) {
      if (p.type !== 'altar' || p.used) continue;
      const dd = Math.hypot(p.x - hero.x, p.y - hero.y);
      if (dd < 1.5 && dd < bestD) { bestD = dd; best = { kind: 'altar', p }; }
    }
    const st = d.stairs;
    if (st && st.kind === 'stairs') {
      const dd = Math.hypot(st.x - hero.x, st.y - hero.y);
      if (dd < 1.8 && (st.active || dd < 1.25 || bestD > 1.05)) best = { kind: 'stairs', st };
    }
    return best;
  },

  updatePrompt() {
    const best = this.getInteraction();
    let text = '';
    if (best) {
      if (best.kind === 'chest') text = 'Open chest';
      else if (best.kind === 'altar') text = 'Use altar';
      else if (best.st.active) {
        const next = FLOORS[this.floorIdx + 1];
        text = next ? `Descend to Floor ${next.roman} — ${next.name}` : 'Descend';
      } else text = 'Sealed stairs: clear the room';
    }
    this.ui.setPrompt(text);
  },

  tryInteract() {
    const best = this.getInteraction();
    if (!best) return;
    if (best.kind === 'chest') this.openChest(best.c);
    else if (best.kind === 'altar') this.useAltar(best.p);
    else if (best.kind === 'stairs') {
      if (best.st.active) this.beginDescend();
      else {
        if (this.time - this.lastDeniedSfx > 0.4) { this.lastDeniedSfx = this.time; this.audio.play('sealed'); }
        this.ui.toast('The stairs are still <b>sealed</b>: finish off the enemies in this room.', 'warn', 2600);
      }
    }
  },

  useAltar(altar) {
    const hero = this.hero, st = hero.stats;
    if (!altar || altar.type !== 'altar' || altar.used || hero.dead || this.state !== 'playing') return;
    altar.used = true;
    if (altar.outcome === 'trap') {
      this.audio.play('altarTrap');
      for (let i = 0; i < 18; i++) {
        const a = Math.random() * TAU, r = 0.15 + Math.random() * 0.55, sp = 0.8 + Math.random() * 2.2;
        this.spawnParticle({
          x: altar.x + Math.cos(a) * r, y: altar.y + Math.sin(a) * r, z: 8 + Math.random() * 30,
          vx: Math.cos(a) * sp * 0.5, vy: Math.sin(a) * sp * 0.5, vz: 1 + Math.random() * 2,
          gravity: 3.5, life: 0.35 + Math.random() * 0.45, size: 2.4 + Math.random() * 2,
          color: i % 2 ? '#c46bff' : '#ff6b5e', glow: true, rgb: i % 2 ? '180,90,255' : '255,95,80',
        });
      }
      this.spawnParticle({ shape: 'ring', x: altar.x, y: altar.y, z: 1, life: 0.45, max: 0.45, size: 0.4, grow: 1.1, color: 'rgba(255,95,80,0.9)', alpha: 0.85 });
      this.shake(13);
      // The trap must land even if the hero was briefly invulnerable.
      const savedInv = hero.invuln, savedDash = hero.dashInvuln;
      hero.invuln = 0; hero.dashInvuln = 0;
      const dealt = this.damageHero(st.maxHp * 0.18, altar.x, altar.y);
      if (!dealt) { hero.invuln = savedInv; hero.dashInvuln = savedDash; }
      this.ui.toast('The altar was a <b>trap</b>! Profane energy lashes out.', 'warn', 3000);
    } else {
      const before = hero.hp;
      const amount = Math.round(st.maxHp * 0.35);
      hero.hp = Math.min(st.maxHp, hero.hp + amount);
      const real = Math.round(hero.hp - before);
      this.audio.play('altarHeal');
      if (real > 0) this.addNumber(hero.x, hero.y, `+${real}`, '#8bea9f', 21, 52);
      this.spawnParticle({ shape: 'ring', x: hero.x, y: hero.y, z: 1, life: 0.65, max: 0.65, size: 0.5, grow: 1.2, color: 'rgba(140,235,170,0.9)', alpha: 0.85 });
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * TAU, r = 0.2 + Math.random() * 0.5;
        this.spawnParticle({
          x: hero.x + Math.cos(a) * r, y: hero.y + Math.sin(a) * r, z: 4 + Math.random() * 20,
          vz: 1.1 + Math.random() * 1.5, life: 0.5 + Math.random() * 0.4, size: 2.3,
          color: i % 3 === 0 ? '#ffe6a0' : '#9bf0b8', glow: true, rgb: i % 3 === 0 ? '255,215,130' : '110,235,160', alpha: 0.9,
        });
      }
      this.ui.toast(real > 0
        ? `The altar blesses you. You recover <b>${real} health</b>.`
        : 'The altar blesses you, but you are already at full health.', 'good', 3000);
    }
    this.ui.updateHud(this);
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
      this.ui.banner(`FLOOR ${cfg.roman} · ${cfg.num}/${FLOOR_COUNT}`, cfg.name, 3000);
      this.ui.toast('You recover some health and gain <b>+1 potion</b> as you descend.', 'good', 3200);
      this.transition = null;
      this.state = 'playing';
      this.stateTime = 0;
      this.input.clear();
      this.ui.updateHud(this);
    }
  },

  triggerAmbush(room) {
    if (!room || room.kind !== 'ambush' || !room.ambush || room.ambush.triggered) return 0;
    room.ambush.triggered = true;
    const d = this.dungeon, hero = this.hero;
    const types = room.ambush.types || [];
    const collect = (minHeroDist, minSep) => {
      const cands = [];
      for (let y = room.y + 0.75; y <= room.y + room.h - 0.75; y += 0.6) {
        for (let x = room.x + 0.75; x <= room.x + room.w - 0.75; x += 0.6) {
          const tx = Math.floor(x), ty = Math.floor(y);
          if (!isFloor(d, tx, ty) || d.roomId[ty * d.width + tx] !== room.id) continue;
          if (this.blocked(x, y, 0.36)) continue;
          if (Math.hypot(x - hero.x, y - hero.y) < minHeroDist) continue;
          cands.push({ x, y, dh: Math.hypot(x - hero.x, y - hero.y) });
        }
      }
      cands.sort((a, b) => b.dh - a.dh);
      const out = [];
      for (const c of cands) {
        if (out.length >= types.length) break;
        if (out.some(p => Math.hypot(p.x - c.x, p.y - c.y) < minSep)) continue;
        out.push(c);
      }
      return out;
    };
    let spots = collect(1.6, 1.1);
    if (spots.length < types.length) spots = collect(0.9, 0.7);
    if (!spots.length) spots = [{ x: room.cx, y: room.cy }];
    for (let i = 0; i < types.length; i++) {
      const pt = spots[i % spots.length];
      const e = createEnemy(
        { type: types[i], x: pt.x, y: pt.y, homeX: pt.x, homeY: pt.y, roomId: room.id },
        this.floorIdx, this.floorCfg, this.nextEnemyId++, this.rng,
      );
      e.alerted = true; e.state = 'alert'; e.stateTimer = 0.34 + i * 0.08; e.moving = false;
      this.enemies.push(e);
      this.spawnParticle({ shape: 'ring', x: pt.x, y: pt.y, z: 1, life: 0.4, max: 0.4, size: 0.25, grow: 0.55, color: 'rgba(255,120,95,0.85)', alpha: 0.8 });
      for (let k = 0; k < 5; k++) {
        const a = Math.random() * TAU, sp = 0.4 + Math.random() * 0.8;
        this.spawnParticle({
          x: pt.x + Math.cos(a) * 0.12, y: pt.y + Math.sin(a) * 0.12, z: 4 + Math.random() * 8,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 0.6 + Math.random() * 0.8, gravity: 3,
          life: 0.35 + Math.random() * 0.25, size: 2, color: '#c9b8a6', alpha: 0.65,
        });
      }
    }
    this.audio.play('alert');
    this.shake(7);
    this.ui.toast('Ambush! <b>Hidden enemies</b> lunge from the shadows!', 'warn', 2600);
    return types.length;
  },

  onRoomDiscovered(rid) {
    const d = this.dungeon, room = d.rooms[rid];
    const first = markRoomDiscovered(d, rid);
    if (!first) return;
    this.runStats.rooms++;
    const hasBoss = this.enemies.some(e => e.alive && e.roomId === rid && e.isBoss);
    alertRoom(this, rid, 0.28);
    if (hasBoss) return; // onBossAlert handles the announcement
    if (d.stairs && d.stairs.roomId === rid) {
      this.ui.toast('An icy draft sweeps the room... the <b>stairs</b> are near.', 'info', 3000);
    } else if (room && room.kind === 'ambush') {
      this.triggerAmbush(room);
    } else if (room && room.kind === 'treasure') {
      this.ui.toast('A guarded <b>treasure vault</b>!', 'loot', 2400);
    } else if (room && room.kind === 'altar') {
      this.ui.toast('A quiet <b>altar chamber</b>.', 'info', 2000);
    } else if (room && room.kind === 'hall') {
      this.ui.toast('You enter a <b>grand hall</b>.', 'info', 1900);
    } else if (room && !room.isSpawn) {
      this.ui.toast('The dwellers of this room <b>awaken</b>.', 'warn', 1900);
    }
  },

  checkRoomCleared(roomId) {
    const d = this.dungeon, room = d.rooms[roomId];
    if (!room || !room.discovered || room.cleared) return;
    if (this.enemies.some(e => e.alive && e.roomId === roomId)) return;
    room.cleared = true;
    this.runStats.cleared++;
    const st = d.stairs;
    if (st && st.roomId === roomId) {
      if (st.kind === 'stairs' && !st.active) {
        st.active = true;
        this.audio.play('levelReady');
        this.ui.toast('The <b>stairs</b> have awakened! Descend whenever you like (E).', 'level', 4200);
        const pot = createPickup('potion', st.x + 0.85, st.y - 0.65, { life: 150 });
        pot.vz = 5.5; pot.vx *= 0.4; pot.vy *= 0.4;
        if (!this.blocked(pot.x, pot.y, 0.12)) this.pickups.push(pot);
        this.updateObjective();
      }
      return;
    }
    this.ui.toast('Room cleared.', 'good', 1900);
    if (this.rng() < 0.42) {
      const pot = createPickup('potion', room.cx, room.cy, { life: 100 });
      if (!this.blocked(pot.x, pot.y, 0.15)) this.pickups.push(pot);
    }
  },

  onBossAlert(e) {
    const finalFloor = this.floorIdx === FLOORS.length - 1;
    this.audio.play('bossRoar');
    this.audio.setScene('boss', this.floorIdx);
    this.ui.banner(finalFloor ? 'GUARDIAN OF THE THRONE' : 'GUARDIAN OF THE FLOOR', e.name, 3500);
    this.shake(11);
    this.updateObjective();
  },

  onBossEnrage(e) {
    this.audio.play('bossRoar');
    this.ui.banner('FINAL FURY!', `${e.name} gives in to necromancy`, 2600);
    this.shake(16);
    this.spawnShockwave(e.x, e.y, 2.9, '#ff6a5a');
    this.updateObjective();
  },

  onBossDefeated(e) {
    const finalFloor = this.floorIdx === FLOORS.length - 1;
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
    if (!finalFloor) {
      // A guardian (mini-boss) only unlocks the stairs to the next floor.
      const st = this.dungeon.stairs;
      if (st && st.kind === 'stairs' && !st.active) st.active = true;
      this.ui.banner('THE GUARDIAN HAS FALLEN', 'The way down opens...', 2600);
      this.ui.toast(`<b>${e.name}</b> has been defeated. The stairs awaken.`, 'level', 3400);
      this.audio.play('levelReady');
      this.updateObjective();
      return;
    }
    // The final boss: the remaining minions crumble to dust and victory begins.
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
    this.ui.banner('THE KING HAS FALLEN', 'The crypt falls silent...', 2600);
    this.ui.toast(`<b>${e.name}</b> has been defeated. His army crumbles to dust.`, 'level', 3600);
    this.updateObjective();
  }
};
