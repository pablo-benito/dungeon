// Game core: construction, title scene, main loop, camera and world utilities.
// The other responsibilities (run, combat, loot and rooms) live in run.js, combat.js,
// loot.js and rooms.js and are installed on Game.prototype at the end of this file.
import {
  TAU, clamp, damp, makeRng, randomSeedString,
  isoX, isoY, invIsoX, invIsoY, shakeCamera,
} from './utils.js';
import { FLOORS, generateDungeon, markRoomDiscovered, revealRoom, revealAround, roomAt, isFloor } from './dungeon.js';
import { createHero } from './entities.js';
import { xpForLevel } from './progression.js';
import { updateEnemies, computeFlow } from './ai.js';
import { runMethods } from './run.js';
import { combatMethods } from './combat.js';
import { lootMethods } from './loot.js';
import { roomMethods } from './rooms.js';

export class Game {
  constructor({ input, audio, renderer, ui }) {
    this.input = input;
    this.audio = audio;
    this.renderer = renderer;
    this.ui = ui;

    this.state = 'menu';
    this.stateTime = 0;
    this.time = 0;
    this.seed = 'VALDROS-01';
    this.floorIdx = 0;
    this.floorCfg = FLOORS[0];
    this.dungeon = null;
    this.hero = null;
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.particles = [];
    this.numbers = [];
    this.flags = { dashReadyFlash: 0 };
    this.cam = { x: 0, y: 0, shake: 0 };
    this.rng = makeRng('menu');
    this.flow = null;
    this.boss = null;
    this.nextEnemyId = 1;
    this.objective = '';
    this.levelChoices = [];
    this.pendingLevelUps = 0;
    this.transition = null;
    this.victoryT = 0;
    this.menuT = 0;
    this.runStats = { kills: 0, coins: 0, damage: 0, damageTaken: 0, chests: 0, items: 0, rooms: 0, cleared: 0, time: 0 };
    this.lastCoinSfx = -1;
    this.lastDeniedSfx = -1;
    this.lastNoPotionToast = -10;

    this.enterMenuScene();
  }

  // ============================================================
  // Title scene
  // ============================================================
  _menuCamTarget() {
    const hero = this.hero, w = this.renderer.w || 1280, h = this.renderer.h || 720;
    const targetSX = w >= 980 ? w - Math.min(118, w * 0.09) : w * 0.72;
    const targetSY = h * 0.52;
    return {
      x: isoX(hero.x, hero.y) - (targetSX - w / 2),
      y: isoY(hero.x, hero.y) - (targetSY - h / 2),
    };
  }

  enterMenuScene() {
    this.state = 'menu';
    this.stateTime = 0;
    this.menuT = 0;
    this.seed = randomSeedString();
    const d = generateDungeon('VALDROS-01', 0);
    this.dungeon = d;
    this.floorIdx = 0;
    this.floorCfg = FLOORS[0];
    const hero = createHero(d.spawn.x, d.spawn.y);
    hero.aimX = 0.82; hero.aimY = -0.57;
    this.hero = hero;
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.particles = [];
    this.numbers = [];
    this.boss = null;
    this.transition = null;
    this.victoryT = 0;
    this.levelChoices = [];
    this.pendingLevelUps = 0;
    this.objective = '';
    this.flags.dashReadyFlash = 0;
    this.flow = { dist: new Int16Array(d.width * d.height), queue: new Int32Array(d.width * d.height), ready: false, age: 0 };
    markRoomDiscovered(d, d.spawnRoom);
    revealAround(d, hero.x, hero.y);
    // Light up a few nearby rooms so the title backdrop feels alive.
    const others = d.rooms.filter(r => !r.isSpawn && !r.isStairs && !r.isBoss)
      .sort((a, b) => Math.hypot(a.cx - hero.x, a.cy - hero.y) - Math.hypot(b.cx - hero.x, b.cy - hero.y));
    for (const r of others.slice(0, 3)) { markRoomDiscovered(d, r.id); revealRoom(d, r.id); }
    const ct = this._menuCamTarget();
    this.cam.x = ct.x; this.cam.y = ct.y; this.cam.shake = 0;
    this.ui.showTitle();
    this.ui.setMuted(this.audio.muted);
    this.ui.fade(false);
    this.audio.setDucked(false);
    this.audio.setScene('menu', 0);
  }

  updateMenu(dt) {
    this.menuT += dt;
    const hero = this.hero;
    // The hero watches the crypt and slowly turns the sword.
    const a = -0.62 + Math.sin(this.menuT * 0.4) * 0.5;
    hero.aimX = Math.cos(a); hero.aimY = Math.sin(a);
    hero.facing = (hero.aimX - hero.aimY) >= 0 ? 1 : -1;
    hero.moveX = 0; hero.moveY = 0;
    const ct = this._menuCamTarget();
    this.cam.x = damp(this.cam.x, ct.x + Math.sin(this.menuT * 0.22) * 14, 2.4, dt);
    this.cam.y = damp(this.cam.y, ct.y + Math.cos(this.menuT * 0.19) * 7, 2.4, dt);
    this.updateFx(dt);
    // Floating embers around the hero.
    if (Math.random() < dt * 7) {
      this.spawnParticle({
        x: hero.x + (Math.random() - 0.5) * 7, y: hero.y + (Math.random() - 0.5) * 6, z: 2 + Math.random() * 10,
        vz: 0.35 + Math.random() * 0.6, vx: (Math.random() - 0.5) * 0.25, vy: (Math.random() - 0.5) * 0.3,
        life: 2.6 + Math.random() * 1.8, size: 1.1 + Math.random() * 1.5, color: '#ffb45a',
        glow: true, rgb: '255,150,60', alpha: 0.5,
      });
    }
  }

  // ============================================================
  // Main loop
  // ============================================================
  update(dt) {
    this.time += dt;
    this.stateTime += dt;
    switch (this.state) {
      case 'menu': this.updateMenu(dt); break;
      case 'playing': this.updatePlaying(dt); break;
      case 'paused': this.handlePausedKeys(); break;
      case 'levelup': this.handleLevelUpKeys(); break;
      case 'dead': this.updateDead(dt); break;
      case 'victory': this.updateVictory(dt); break;
      case 'transition': this.updateTransition(dt); break;
      default: break;
    }
    this.input.endFrame();
  }

  // ============================================================
  // World utilities: collisions, particles, camera
  // ============================================================
  blocked(x, y, r) {
    const d = this.dungeon, W = d.width, H = d.height, tiles = d.tiles;
    const x0 = Math.floor(x - r), x1 = Math.floor(x + r), y0 = Math.floor(y - r), y1 = Math.floor(y + r);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (tx < 0 || ty < 0 || tx >= W || ty >= H) return true;
        if (tiles[ty * W + tx] !== 1) {
          const nx = clamp(x, tx, tx + 1), ny = clamp(y, ty, ty + 1);
          const dx = x - nx, dy = y - ny;
          if (dx * dx + dy * dy < r * r) return true;
        }
      }
    }
    const obs = d.obstacles;
    for (let i = 0; i < obs.length; i++) {
      const o = obs[i];
      const dx = x - o.x, dy = y - o.y, rr = o.r + r;
      if (dx * dx + dy * dy < rr * rr) return true;
    }
    return false;
  }

  moveEntity(ent, dx, dy, r) {
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) return;
    const steps = Math.max(1, Math.ceil(len / 0.16));
    const sx = dx / steps, sy = dy / steps;
    for (let s = 0; s < steps; s++) {
      if (!this.blocked(ent.x + sx, ent.y, r)) ent.x += sx;
      if (!this.blocked(ent.x, ent.y + sy, r)) ent.y += sy;
    }
  }

  shake(amount) {
    shakeCamera(this.cam, amount);
  }

  spawnParticle(p) {
    const part = {
      shape: 'dot', x: p.x, y: p.y, z: p.z || 0, vx: p.vx || 0, vy: p.vy || 0, vz: p.vz || 0,
      gravity: p.gravity || 0, life: p.life || 0.4, max: p.max || p.life || 0.4,
      size: p.size || 3, color: p.color || '#ffd27a', alpha: p.alpha === undefined ? 1 : p.alpha,
      glow: !!p.glow, rgb: p.rgb || '255,200,120', grow: p.grow || 0,
    };
    this.particles.push(part);
    if (this.particles.length > 520) this.particles.splice(0, this.particles.length - 520);
    return part;
  }

  spawnShockwave(x, y, radius, color) {
    const T = 0.44;
    this.spawnParticle({ shape: 'ring', x, y, z: 1, life: T, max: T, size: radius * 0.42, grow: radius * 0.62, color, alpha: 0.9 });
    this.spawnParticle({ shape: 'ring', x, y, z: 1, life: T * 0.8, max: T * 0.8, size: radius * 0.18, grow: radius * 0.55, color: 'rgba(255,255,255,0.75)', alpha: 0.6 });
    const n = Math.round(clamp(radius * 6, 8, 22));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, r = radius * (0.3 + Math.random() * 0.55);
      const x2 = x + Math.cos(a) * r, y2 = y + Math.sin(a) * r;
      if (!isFloor(this.dungeon, Math.floor(x2), Math.floor(y2))) continue;
      this.spawnParticle({ x: x2, y: y2, z: 3, vx: Math.cos(a) * 0.9, vy: Math.sin(a) * 0.9, vz: 1.8 + Math.random() * 2.3, gravity: 8, life: 0.38 + Math.random() * 0.3, size: 2.4 + Math.random() * 2.4, color: i % 3 === 0 ? '#ffe3c2' : color });
    }
  }

  addNumber(x, y, text, color, size = 17, z = 30) {
    this.numbers.push({ x, y, text, color, size, z, age: 0, life: 0.82 });
    if (this.numbers.length > 42) this.numbers.splice(0, this.numbers.length - 42);
  }

  updateCamera(dt, slow = false) {
    const hero = this.hero, cam = this.cam;
    const lx = clamp(isoX(hero.aimX, hero.aimY) * 0.34, -36, 36);
    const ly = clamp(isoY(hero.aimX, hero.aimY) * 0.34, -22, 22);
    const tx = isoX(hero.x, hero.y) + (hero.dead ? 0 : lx);
    const ty = isoY(hero.x, hero.y) - 10 + (hero.dead ? 0 : ly);
    const rate = hero.dead ? 3 : 8.5;
    cam.x = damp(cam.x, tx, rate, dt);
    cam.y = damp(cam.y, ty, rate, dt);
    cam.shake = cam.shake > 0.06 ? cam.shake * Math.exp(-8.5 * dt) : 0;
    void slow;
  }

  updateFx(dt) {
    const hero = this.hero;
    if (hero && hero.trail && hero.trail.length) {
      for (const tr of hero.trail) tr.life -= dt;
      hero.trail = hero.trail.filter(tr => tr.life > 0);
    }
    const ps = this.particles;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.life -= dt;
      if (p.life <= 0) { ps.splice(i, 1); continue; }
      if (p.shape === 'ring') continue;
      if (p.vx) p.x += p.vx * dt;
      if (p.vy) p.y += p.vy * dt;
      if (p.vz || p.gravity) {
        p.z = (p.z || 0) + (p.vz || 0) * dt;
        if (p.gravity) p.vz = (p.vz || 0) - p.gravity * dt;
        if (p.z < 0) { p.z = 0; if (p.vz < 0) p.vz = 0; }
      }
      const f = Math.exp(-(p.shape === 'spark' ? 5 : 2.4) * dt);
      p.vx *= f; p.vy *= f;
    }
    const ns = this.numbers;
    for (let i = ns.length - 1; i >= 0; i--) {
      ns[i].age += dt;
      if (ns[i].age >= ns[i].life) ns.splice(i, 1);
    }
  }

  // ============================================================
  // Main game update
  // ============================================================
  updateAim() {
    const hero = this.hero, input = this.input, w = this.renderer.w, h = this.renderer.h;
    // Touch aim stick: screen vector -> world direction. A tap without dragging softly targets the
    // nearest alerted enemy so mobile players can attack without precisely aiming every swing.
    const touch = input.touch;
    if (touch && (touch.aiming || touch.clicked)) {
      const mag = Math.hypot(touch.aimX, touch.aimY);
      if (mag > 0.12) {
        const wx = invIsoX(touch.aimX, touch.aimY), wy = invIsoY(touch.aimX, touch.aimY);
        const l = Math.hypot(wx, wy);
        if (l > 1e-4) { hero.aimX = wx / l; hero.aimY = wy / l; }
        return;
      }
      let best = null, bestD = 4.6 * 4.6;
      for (const e of this.enemies) {
        if (!e.alive || !e.alerted) continue;
        const dd = (e.x - hero.x) ** 2 + (e.y - hero.y) ** 2;
        if (dd < bestD) { bestD = dd; best = e; }
      }
      if (best) {
        const dx = best.x - hero.x, dy = best.y - hero.y;
        const l = Math.hypot(dx, dy);
        if (l > 1e-4) { hero.aimX = dx / l; hero.aimY = dy / l; }
      }
      return;
    }
    const ox = w / 2 - this.cam.x, oy = h / 2 - this.cam.y;
    const sx = input.mouse.x - ox, sy = input.mouse.y - oy - 14;
    const wx = invIsoX(sx, sy), wy = invIsoY(sx, sy);
    const dx = wx - hero.x, dy = wy - hero.y;
    const l = Math.hypot(dx, dy);
    if (l > 0.2) { hero.aimX = dx / l; hero.aimY = dy / l; }
  }

  updatePlaying(dt) {
    this.runStats.time += dt;
    const hero = this.hero, d = this.dungeon, input = this.input, st = hero.stats;

    if (input.consume('Escape') || input.consume('KeyP')) { this.pause(); return; }
    this.flags.dashReadyFlash = Math.max(0, this.flags.dashReadyFlash - dt);

    this.updateAim();

    // Hero timers.
    hero.attackCd = Math.max(0, hero.attackCd - dt);
    hero.potionCd = Math.max(0, hero.potionCd - dt);
    hero.potionFlash = Math.max(0, hero.potionFlash - dt * 2.4);
    hero.hurtFlash = Math.max(0, hero.hurtFlash - dt * 3.4);
    hero.invuln = Math.max(0, hero.invuln - dt);
    hero.dashInvuln = Math.max(0, hero.dashInvuln - dt);
    const prevDashCd = hero.dashCd;
    hero.dashCd = Math.max(0, hero.dashCd - dt);
    if (prevDashCd > 0.02 && hero.dashCd <= 0.02) {
      hero.dashCd = 0;
      this.ui.flashSlot('slot-dash');
      this.audio.play('dashReady');
      this.flags.dashReadyFlash = 0.4;
    }

    // Movement (input is horizontal/vertical on screen; converted to the isometric world).
    const mv = input.moveVector();
    const moving = mv.x !== 0 || mv.y !== 0;
    const wmx = invIsoX(mv.x, mv.y), wmy = invIsoY(mv.x, mv.y);
    const wl = Math.hypot(wmx, wmy) || 1;
    const moveX = moving ? wmx / wl : 0, moveY = moving ? wmy / wl : 0;

    // Dash with invulnerability.
    if (input.consume('Space') && hero.dashCd <= 0 && hero.dashT <= 0) {
      let dx = moveX, dy = moveY;
      if (!moving) { dx = hero.aimX; dy = hero.aimY; }
      const dl = Math.hypot(dx, dy) || 1;
      hero.dashDirX = dx / dl; hero.dashDirY = dy / dl;
      hero.dashT = 0.2; hero.dashCd = st.dashCooldown;
      hero.invuln = Math.max(hero.invuln, 0.34); hero.dashInvuln = 0.34;
      hero.swingT = 0; hero.swingHit = true; hero.lungeVX = 0; hero.lungeVY = 0;
      this.audio.play('dash');
      this.spawnParticle({ shape: 'ring', x: hero.x, y: hero.y, z: 1, life: 0.3, max: 0.3, size: 0.45, grow: 0.75, color: 'rgba(130,212,255,0.9)', alpha: 0.85 });
      for (let i = 0; i < 6; i++) {
        this.spawnParticle({
          x: hero.x + (Math.random() - 0.5) * 0.3, y: hero.y + (Math.random() - 0.5) * 0.3, z: 4 + Math.random() * 8,
          vx: -hero.dashDirX * (0.5 + Math.random()), vy: -hero.dashDirY * (0.5 + Math.random()), vz: 0.5 + Math.random() * 0.6,
          life: 0.3 + Math.random() * 0.2, size: 2.2, color: '#9fd8ff', alpha: 0.7, glow: true, rgb: '120,190,255',
        });
      }
    }

    if (hero.dashT > 0) {
      hero.dashT = Math.max(0, hero.dashT - dt);
      const sp = st.dashDistance / 0.2;
      this.moveEntity(hero, hero.dashDirX * sp * dt, hero.dashDirY * sp * dt, hero.radius);
      hero.trail.push({ x: hero.x, y: hero.y, life: 0.26, max: 0.26, face: hero.facing });
      if (hero.trail.length > 8) hero.trail.shift();
      hero.moveX = hero.dashDirX; hero.moveY = hero.dashDirY;
      hero.walkPhase += dt * 18;
    } else {
      if (moving) {
        const sp = st.moveSpeed * (hero.swingT > 0 ? 0.86 : 1);
        this.moveEntity(hero, moveX * sp * dt, moveY * sp * dt, hero.radius);
        hero.moveX = moveX; hero.moveY = moveY;
        hero.walkPhase += dt * 11.5;
      } else { hero.moveX = 0; hero.moveY = 0; }
      if (Math.abs(hero.lungeVX) + Math.abs(hero.lungeVY) > 0.05) {
        this.moveEntity(hero, hero.lungeVX * dt, hero.lungeVY * dt, hero.radius);
        const f = Math.exp(-13 * dt); hero.lungeVX *= f; hero.lungeVY *= f;
      } else { hero.lungeVX = 0; hero.lungeVY = 0; }
    }
    hero.facing = (hero.aimX - hero.aimY) >= 0 ? 1 : -1;

    // Potion.
    if (input.consume('KeyQ')) this.drinkPotion();

    // Attack.
    if ((input.mouse.down || input.mouse.clicked || input.touch.attack || input.touch.clicked) && hero.attackCd <= 0 && hero.dashT <= 0) this.startSwing();
    if (hero.swingT > 0) {
      hero.swingT = Math.max(0, hero.swingT - dt);
      if (!hero.swingHit && hero.swingT <= hero.swingDur * 0.56) {
        hero.swingHit = true;
        this.resolveHeroStrike();
      }
    }

    // Interaction.
    if (input.consume('KeyE')) this.tryInteract();

    // Rooms, fog and flow field.
    const rid = roomAt(d, Math.floor(hero.x), Math.floor(hero.y));
    if (rid >= 0 && !d.rooms[rid].discovered) this.onRoomDiscovered(rid);
    revealAround(d, hero.x, hero.y);
    this.flow.age += dt;
    const htx = Math.floor(hero.x), hty = Math.floor(hero.y);
    if (!this.flow.ready || this.flow.age > 0.2 || this.flow.tx !== htx || this.flow.ty !== hty) {
      computeFlow(this);
      this.flow.age = 0; this.flow.tx = htx; this.flow.ty = hty;
    }

    // Enemies.
    updateEnemies(this, dt);

    if (this.state === 'playing') {
      this.updateProjectiles(dt);
      this.updatePickups(dt);
    }
    this.updateFx(dt);
    this.updateCamera(dt);

    if (this.state !== 'playing') {
      this.updatePrompt();
      this.ui.updateHud(this);
      return;
    }

    // Level-up (accumulates; if the boss just fell, victory takes priority).
    if (hero.xp >= hero.xpNext) {
      while (hero.xp >= hero.xpNext) {
        hero.xp -= hero.xpNext;
        hero.level++;
        hero.xpNext = xpForLevel(hero.level);
        this.pendingLevelUps++;
      }
    }

    // Victory countdown after the boss falls.
    if (this.victoryT > 0) {
      this.victoryT -= dt;
      if (this.victoryT <= 0) { this.enterVictory(); return; }
    } else if (this.pendingLevelUps > 0) {
      this.openLevelUp();
    }

    this.updatePrompt();
    this.ui.updateHud(this);
  }
}

// Methods split across modules: defined as non-enumerable properties of the prototype,
// just as if they were written inside the class.
for (const methods of [runMethods, combatMethods, lootMethods, roomMethods]) {
  for (const [name, fn] of Object.entries(methods)) {
    Object.defineProperty(Game.prototype, name, { value: fn, writable: true, configurable: true });
  }
}
