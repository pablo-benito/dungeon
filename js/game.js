// Núcleo del juego: estados, bucle de actualización, combate del héroe, botín, salas y progresión.
import {
  HW, HH, TAU, clamp, damp, makeRng, randomSeedString,
  isoX, isoY, invIsoX, invIsoY, formatTime, shakeCamera,
} from './utils.js';
import { FLOORS, generateDungeon, markRoomDiscovered, revealAround, roomAt, isFloor } from './dungeon.js';
import { createHero, recalcHero, createEnemy, createPickup, createCoins } from './entities.js';
import { rollUpgrades, generateItem, itemSummary, SLOT_LABEL, UPGRADE_BY_ID, armorReduction, xpForLevel } from './progression.js';
import { updateEnemies, computeFlow, alertRoom, onEnemyHit, hasLineOfSight } from './ai.js';
import { aimScreenAngle } from './draw-hero.js';

const COIN_LIMIT = 70;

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
  // Escena de título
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
    // Ilumina algunas salas cercanas para que el fondo del título tenga vida.
    const others = d.rooms.filter(r => !r.isSpawn && !r.isStairs && !r.isBoss)
      .sort((a, b) => Math.hypot(a.cx - hero.x, a.cy - hero.y) - Math.hypot(b.cx - hero.x, b.cy - hero.y));
    for (const r of others.slice(0, 3)) markRoomDiscovered(d, r.id);
    revealAround(d, hero.x, hero.y);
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
    // El héroe observa la cripta y gira lentamente la espada.
    const a = -0.62 + Math.sin(this.menuT * 0.4) * 0.5;
    hero.aimX = Math.cos(a); hero.aimY = Math.sin(a);
    hero.facing = (hero.aimX - hero.aimY) >= 0 ? 1 : -1;
    hero.moveX = 0; hero.moveY = 0;
    const ct = this._menuCamTarget();
    this.cam.x = damp(this.cam.x, ct.x + Math.sin(this.menuT * 0.22) * 14, 2.4, dt);
    this.cam.y = damp(this.cam.y, ct.y + Math.cos(this.menuT * 0.19) * 7, 2.4, dt);
    this.updateFx(dt);
    // Brasas flotantes alrededor del héroe.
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
  // Inicio de partida y carga de plantas
  // ============================================================
  startRun(seed) {
    let clean = String(seed || '').trim().toUpperCase().replace(/\s+/g, '-').replace(/[^A-Z0-9\-_]/g, '').slice(0, 24);
    if (!clean) clean = randomSeedString();
    this.seed = clean;
    this.rng = makeRng(this.seed + '|run');
    this.runStats = { kills: 0, coins: 0, damage: 0, damageTaken: 0, chests: 0, items: 0, rooms: 0, cleared: 0, time: 0 };
    this.hero = createHero(0, 0);
    this.pendingLevelUps = 0;
    this.levelChoices = [];
    this.victoryT = 0;
    this.transition = null;
    this.lastCoinSfx = -1;
    this.audio.init();
    this.audio.setDucked(false);
    this.loadFloor(0, true);
    this.state = 'playing';
    this.stateTime = 0;
    this.input.clear();
    this.ui.setupForRun(this);
    this.ui.fade(false);
    this.ui.updateHud(this);
    this.audio.setScene('explore', 0);
    const cfg = this.floorCfg;
    this.ui.banner(`PLANTA ${cfg.roman} · ${cfg.num}/3`, cfg.name, 2900);
  }

  loadFloor(floorIdx) {
    const cfg = FLOORS[floorIdx];
    this.floorIdx = floorIdx;
    this.floorCfg = cfg;
    const d = generateDungeon(this.seed, floorIdx);
    this.dungeon = d;
    const hero = this.hero;
    hero.x = d.spawn.x; hero.y = d.spawn.y;
    hero.dashT = 0; hero.swingT = 0; hero.swingHit = true; hero.invuln = 1.3; hero.dashInvuln = 0;
    hero.hurtFlash = 0; hero.trail = []; hero.lungeVX = 0; hero.lungeVY = 0;
    hero.attackCd = 0; hero.dashCd = 0;
    this.projectiles = [];
    this.pickups = [];
    this.particles = [];
    this.numbers = [];
    this.enemies = [];
    const erng = makeRng(this.seed + '|enemies|' + floorIdx);
    this.nextEnemyId = 1;
    for (const spec of d.enemySpecs) {
      this.enemies.push(createEnemy(spec, floorIdx, cfg, this.nextEnemyId++, erng));
    }
    this.boss = this.enemies.find(e => e.isBoss) || null;
    this.flow = { dist: new Int16Array(d.width * d.height), queue: new Int32Array(d.width * d.height), ready: false, age: 0 };
    this.transition = null;
    this.victoryT = 0;
    markRoomDiscovered(d, d.spawnRoom);
    revealAround(d, hero.x, hero.y);
    computeFlow(this);
    this.cam.x = isoX(hero.x, hero.y);
    this.cam.y = isoY(hero.x, hero.y) - 10;
    this.cam.shake = 0;
    this.objective = '';
    this.updateObjective();
  }

  updateObjective() {
    const d = this.dungeon;
    if (!d) return;
    let text;
    if (d.boss) {
      const b = this.boss;
      if (b && !b.alive) text = 'Morgrath ha caído. La cripta guarda silencio.';
      else if (b && b.alerted) text = 'Derrota a Morgrath, el Rey Orco Nigromante.';
      else text = 'Encuentra el Trono de Huesos y acaba con Morgrath.';
    } else if (d.stairs && d.stairs.active) {
      text = 'Las escaleras arden: desciende a la siguiente planta (E).';
    } else {
      text = 'Encuentra las escaleras y limpia su sala.';
    }
    if (text !== this.objective) {
      this.objective = text;
      if (this.ui) this.ui.setObjective(text);
    }
  }

  // ============================================================
  // Bucle principal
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

  handlePausedKeys() {
    const input = this.input;
    if (input.consume('Escape') || input.consume('KeyP')) this.resume();
  }

  handleLevelUpKeys() {
    const input = this.input;
    for (let i = 0; i < 3; i++) {
      if (input.consume('Digit' + (i + 1)) || input.consume('Numpad' + (i + 1))) {
        this.chooseUpgrade(i);
        return;
      }
    }
  }

  updateDead(dt) {
    const hero = this.hero;
    hero.deathT += dt;
    hero.hurtFlash = Math.max(0, hero.hurtFlash - dt * 1.2);
    this.updateFx(dt);
    this.updateCamera(dt, true);
  }

  updateVictory(dt) {
    this.updateFx(dt);
    this.updateCamera(dt, true);
  }

  // ============================================================
  // Pausa, fin de partida y pantallas
  // ============================================================
  togglePause() {
    if (this.state === 'playing') this.pause();
    else if (this.state === 'paused') this.resume();
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.stateTime = 0;
    this.input.clear();
    this.audio.setDucked(true);
    this.audio.play('ui');
    this.ui.setPrompt('');
    this.ui.showPause(this.statsList());
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.stateTime = 0;
    this.input.clear();
    this.audio.setDucked(false);
    this.audio.play('ui');
    this.ui.showHud();
    this.ui.updateHud(this);
  }

  restart() {
    this.startRun(this.seed);
  }

  retry() {
    this.startRun(this.seed);
  }

  again() {
    const s = randomSeedString();
    if (this.ui.el.seedInput) this.ui.el.seedInput.value = s;
    this.startRun(s);
  }

  toMenu() {
    this.input.clear();
    this.enterMenuScene();
  }

  toggleMute() {
    const muted = this.audio.toggleMute();
    this.ui.setMuted(muted);
    try { localStorage.setItem('cripta-muted', muted ? '1' : '0'); } catch (err) { /* sin almacenamiento */ }
    return muted;
  }

  statsList() {
    const h = this.hero, rs = this.runStats || {};
    const stats = [
      { label: 'Tiempo', value: formatTime(rs.time || 0) },
      { label: 'Planta', value: `${this.floorCfg.roman} · ${this.floorCfg.name}` },
      { label: 'Nivel', value: `${h.level}`, cls: 'gold' },
      { label: 'Bajas', value: `${rs.kills || 0}` },
      { label: 'Daño infligido', value: `${Math.round(h.damageDealtTotal || 0)}` },
      { label: 'Daño recibido', value: `${Math.round(rs.damageTaken || 0)}`, cls: 'danger' },
      { label: 'Monedas', value: `${h.coins}`, cls: 'gold' },
      { label: 'Semilla', value: this.seed },
    ];
    return stats;
  }

  lootSummaryHtml() {
    const h = this.hero, e = h.equipment, rs = this.runStats || {};
    const parts = [];
    for (const slot of ['weapon', 'armor', 'trinket']) {
      const it = e[slot];
      parts.push(it ? `<span style="color:${it.color}">${it.name}</span>` : `<span style="color:#8b8f9c">sin ${SLOT_LABEL[slot].toLowerCase()}</span>`);
    }
    const ups = Object.entries(h.upgrades).map(([id, n]) => `${UPGRADE_BY_ID[id] ? UPGRADE_BY_ID[id].name : id} ×${n}`).join(', ') || 'ninguna';
    const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
    return `<b>Equipo final:</b> ${parts.join(' · ')}<br>` +
      `<b>Botín:</b> ${plural(rs.chests || 0, 'cofre abierto', 'cofres abiertos')} · ${plural(rs.items || 0, 'reliquia hallada', 'reliquias halladas')} · ${plural(rs.kills || 0, 'enemigo abatido', 'enemigos abatidos')}<br>` +
      `<b>Mejoras:</b> ${ups}`;
  }

  enterVictory() {
    if (this.state === 'victory') return;
    this.state = 'victory';
    this.stateTime = 0;
    this.victoryT = 0;
    this.input.clear();
    this.audio.setDucked(true);
    this.audio.play('victory');
    this.ui.setPrompt('');
    this.ui.updateHud(this);
    this.ui.showVictory(this.statsList(), this.lootSummaryHtml());
    try {
      const prev = Number(localStorage.getItem('cripta-wins') || 0) + 1;
      localStorage.setItem('cripta-wins', String(prev));
    } catch (err) { /* sin almacenamiento */ }
  }

  die() {
    const hero = this.hero;
    if (hero.dead) return;
    hero.dead = true;
    hero.deathT = 0;
    hero.hp = 0;
    hero.dashT = 0;
    hero.swingT = 0;
    hero.invuln = 0;
    hero.lungeVX = 0; hero.lungeVY = 0;
    this.state = 'dead';
    this.stateTime = 0;
    this.input.clear();
    this.audio.setDucked(true);
    this.audio.play('defeat');
    this.audio.setScene('explore', this.floorIdx);
    this.ui.setPrompt('');
    this.ui.updateHud(this);
    const texts = [
      'La cripta reclama a un héroe más. Pero las sombras recuerdan tu nombre.',
      'Tu antorcha se apaga entre los huesos de Valdros. Otro intentará lo que tú no pudiste.',
      'Morgrath ríe en la oscuridad. Levántate y arrebátale su trono.',
    ];
    this.ui.showDefeat(this.statsList(), texts[Math.floor(Math.random() * texts.length)]);
  }

  // ============================================================
  // Utilidades de mundo: colisiones, partículas, cámara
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
  // Actualización principal de juego
  // ============================================================
  updateAim() {
    const hero = this.hero, input = this.input, w = this.renderer.w, h = this.renderer.h;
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

    // Temporizadores del héroe.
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

    // Movimiento (la entrada es horizontal/vertical en pantalla; se convierte al mundo isométrico).
    const mv = input.moveVector();
    const moving = mv.x !== 0 || mv.y !== 0;
    const wmx = invIsoX(mv.x, mv.y), wmy = invIsoY(mv.x, mv.y);
    const wl = Math.hypot(wmx, wmy) || 1;
    const moveX = moving ? wmx / wl : 0, moveY = moving ? wmy / wl : 0;

    // Esquiva con invulnerabilidad.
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

    // Poción.
    if (input.consume('KeyQ')) this.drinkPotion();

    // Ataque.
    if ((input.mouse.down || input.mouse.clicked) && hero.attackCd <= 0 && hero.dashT <= 0) this.startSwing();
    if (hero.swingT > 0) {
      hero.swingT = Math.max(0, hero.swingT - dt);
      if (!hero.swingHit && hero.swingT <= hero.swingDur * 0.56) {
        hero.swingHit = true;
        this.resolveHeroStrike();
      }
    }

    // Interacción.
    if (input.consume('KeyE')) this.tryInteract();

    // Salas, niebla y campo de flujo.
    const rid = roomAt(d, Math.floor(hero.x), Math.floor(hero.y));
    if (rid >= 0 && !d.rooms[rid].discovered) this.onRoomDiscovered(rid);
    revealAround(d, hero.x, hero.y);
    this.flow.age += dt;
    const htx = Math.floor(hero.x), hty = Math.floor(hero.y);
    if (!this.flow.ready || this.flow.age > 0.2 || this.flow.tx !== htx || this.flow.ty !== hty) {
      computeFlow(this);
      this.flow.age = 0; this.flow.tx = htx; this.flow.ty = hty;
    }

    // Enemigos.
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

    // Subida de nivel (se acumula; si el jefe acaba de caer, la victoria tiene prioridad).
    if (hero.xp >= hero.xpNext) {
      while (hero.xp >= hero.xpNext) {
        hero.xp -= hero.xpNext;
        hero.level++;
        hero.xpNext = xpForLevel(hero.level);
        this.pendingLevelUps++;
      }
    }

    // Cuenta atrás de la victoria tras caer el jefe.
    if (this.victoryT > 0) {
      this.victoryT -= dt;
      if (this.victoryT <= 0) { this.enterVictory(); return; }
    } else if (this.pendingLevelUps > 0) {
      this.openLevelUp();
    }

    this.updatePrompt();
    this.ui.updateHud(this);
  }

  // ============================================================
  // Combate del héroe
  // ============================================================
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
  }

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
  }

  hitEnemy(e, nx, ny) {
    const hero = this.hero, st = hero.stats;
    const crit = this.rng() < st.crit;
    let dmg = st.damage * (0.92 + this.rng() * 0.16);
    if (crit) dmg *= st.critMult;
    dmg = Math.max(1, Math.round(dmg));
    e.hp -= dmg;
    e.flash = 1;
    hero.damageDealtTotal += dmg;
    this.runStats.damage += dmg;
    onEnemyHit(this, e, dmg, nx, ny);

    this.addNumber(
      e.x + (Math.random() - 0.5) * 0.3, e.y + (Math.random() - 0.5) * 0.3,
      crit ? `${dmg}!` : `${dmg}`, crit ? '#ffe27a' : '#fff1dd',
      crit ? 24 : 17, e.type === 'boss' ? 74 : 40,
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
  }

  killEnemy(e) {
    if (!e.alive) return;
    const hero = this.hero, d = this.dungeon, rng = this.rng;
    e.alive = false; e.hp = 0; e.state = 'dead'; e.deadT = 0; e.moving = false; e.kx = 0; e.ky = 0;
    hero.kills++;
    this.runStats.kills++;

    hero.xp += e.xp;
    this.addNumber(e.x, e.y - 0.15, `+${e.xp} XP`, '#c3abff', 14, 46);
    this.audio.play('kill');

    // Polvo y huesos.
    const cols = e.type === 'skeleton' ? ['#efe9d8', '#b9a7ee', '#8d86a0'] : e.type === 'orc' ? ['#8a9759', '#d9b25e', '#5e667a', '#c8a15d'] : ['#74ab50', '#c8a15d', '#e9dcc0', '#4e8138'];
    const n = e.type === 'orc' ? 16 : 10;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = 0.5 + Math.random() * 1.9;
      this.spawnParticle({
        x: e.x, y: e.y, z: 8 + Math.random() * 26,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 1.4 + Math.random() * 2.4, gravity: 7.5,
        life: 0.45 + Math.random() * 0.38, size: 2.2 + Math.random() * 2.6, color: cols[i % cols.length],
      });
    }

    if (e.isBoss) { this.onBossDefeated(e); return; }

    // Botín: monedas, quizá poción y objeto.
    const mult = e.type === 'orc' ? 1.6 : e.type === 'skeleton' ? 1.15 : 1;
    const coins = Math.max(1, Math.round((3 + this.floorIdx * 2.4 + rng() * 4) * mult));
    this.spawnCoins(e.x, e.y, coins);
    const potChance = (e.type === 'orc' ? 0.24 : 0.13) + (hero.potions === 0 ? 0.08 : 0);
    if (rng() < potChance) {
      const pot = createPickup('potion', e.x, e.y, { life: 50 });
      pot.vz = 5.5; pot.vx *= 0.5; pot.vy *= 0.5;
      this.pickups.push(pot);
    }
    const itemChance = e.type === 'orc' ? 0.36 : e.type === 'skeleton' ? 0.24 : 0.15;
    if (rng() < itemChance) {
      const item = generateItem(rng, this.floorIdx, {});
      const pk = createPickup('item', e.x, e.y, { item, life: 150 });
      pk.vz = 6; pk.vx *= 0.5; pk.vy *= 0.5;
      this.pickups.push(pk);
    }

    this.checkRoomCleared(e.roomId);
    void d;
  }

  spawnCoins(x, y, total) {
    const count = Math.max(2, Math.min(6, Math.round(total / 4)));
    const coins = createCoins(x, y, total, count);
    for (const c of coins) {
      c.life = 55 + Math.random() * 20;
      c.vx *= 1.15; c.vy *= 1.15;
      this.pickups.push(c);
    }
  }

  drinkPotion() {
    const hero = this.hero, st = hero.stats;
    if (hero.potionCd > 0 || hero.dead) return;
    if (hero.potions <= 0) {
      if (this.time - this.lastNoPotionToast > 2.5) {
        this.lastNoPotionToast = this.time;
        this.audio.play('sealed');
        this.ui.toast('No te quedan <b>pociones</b>. Busca cofres o botín.', 'warn', 2200);
      }
      return;
    }
    if (hero.hp >= st.maxHp - 0.5) {
      if (this.time - this.lastNoPotionToast > 2.2) {
        this.lastNoPotionToast = this.time;
        this.ui.toast('Tu vida ya está al máximo.', 'info', 1800);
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
  }

  // ============================================================
  // Daño al héroe y proyectiles
  // ============================================================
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
  }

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
            if (hero.invuln > 0 || hero.dashInvuln > 0) continue; // atraviesa al héroe invulnerable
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

  // ============================================================
  // Objetos recogibles
  // ============================================================
  updatePickups(dt) {
    const hero = this.hero, st = hero.stats, d = this.dungeon;
    let anyDead = false;
    for (const p of this.pickups) {
      if (!p.alive) { anyDead = true; continue; }
      p.age += dt; p.life -= dt;
      if (p.life <= 0) { p.alive = false; anyDead = true; continue; }

      // Deslizamiento inicial con rebote en muros.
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
  }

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
      this.ui.toast('<b>Poción</b> añadida a tu cinturón.', 'good', 1900);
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
          `<b>${SLOT_LABEL[slot]} equipada:</b> <span style="color:${item.color}">${item.name}</span><br>` +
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
        this.ui.toast(`<b>${item.name}</b> es inferior: fundido en <b>+${refund}</b> monedas.`, 'info', 2400);
        this.spawnParticle({ x: p.x, y: p.y, z: 12, life: 0.32, size: 4, color: '#ffe08a', glow: true, rgb: '255,200,90' });
      }
      this.ui.updateHud(this);
    }
  }

  // ============================================================
  // Interacción: cofres y escaleras
  // ============================================================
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
  }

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
  }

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
    // Objeto garantizado (con mejor rareza que el botín común).
    const roll = rng();
    const rarity = roll < 0.18 ? 'rare' : roll < 0.7 ? 'magic' : 'common';
    const items = [generateItem(rng, this.floorIdx, { rarity })];
    if (rng() < 0.22) items.push(generateItem(rng, this.floorIdx, {}));
    for (const it of items) {
      const pk = createPickup('item', c.x, c.y - 0.1, { item: it, life: 180 });
      pk.vz = 6.2; pk.vx *= 0.45; pk.vy *= 0.45;
      this.pickups.push(pk);
    }
    this.spawnCoins(c.x, c.y, Math.round(12 + this.floorIdx * 9 + rng() * 8));
    if (rng() < 0.55) {
      const pot = createPickup('potion', c.x, c.y, { life: 120 });
      pot.vz = 5.8; pot.vx *= 0.45; pot.vy *= 0.45;
      this.pickups.push(pot);
    }
    this.ui.toast('Cofre abierto: el brillo del botín ilumina la sala.', 'loot', 2400);
  }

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
  }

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
  }

  // ============================================================
  // Salas, jefe y mejoras
  // ============================================================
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
  }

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
  }

  onBossAlert(e) {
    this.audio.play('bossRoar');
    this.audio.setScene('boss', this.floorIdx);
    this.ui.banner('GUARDIÁN DEL TRONO', e.name, 3500);
    this.shake(11);
    this.updateObjective();
  }

  onBossEnrage(e) {
    this.audio.play('bossRoar');
    this.ui.banner('¡FURIA FINAL!', 'Morgrath se entrega a la nigromancia', 2600);
    this.shake(16);
    this.spawnShockwave(e.x, e.y, 2.9, '#ff6a5a');
    this.updateObjective();
  }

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

  openLevelUp() {
    const hero = this.hero;
    const choices = rollUpgrades(hero, this.rng, 3);
    if (!choices.length) {
      // Todas las mejoras al máximo: recompensa en vida.
      this.pendingLevelUps = 0;
      hero.hp = Math.min(hero.stats.maxHp, hero.hp + Math.round(hero.stats.maxHp * 0.35));
      return;
    }
    this.levelChoices = choices;
    this.state = 'levelup';
    this.stateTime = 0;
    this.input.clear();
    this.audio.setDucked(true);
    this.audio.play('levelup');
    this.ui.setPrompt('');
    this.ui.showLevelUp(hero.level, choices, hero);
    this.spawnParticle({ shape: 'ring', x: hero.x, y: hero.y, z: 2, life: 0.9, max: 0.9, size: 0.4, grow: 2.2, color: 'rgba(255,214,120,0.9)', alpha: 0.8 });
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * TAU, r = 0.2 + Math.random() * 0.5;
      this.spawnParticle({
        x: hero.x + Math.cos(a) * r, y: hero.y + Math.sin(a) * r, z: 4 + Math.random() * 20,
        vz: 1.5 + Math.random() * 2, life: 0.7 + Math.random() * 0.5, size: 2.6,
        color: '#ffe08a', glow: true, rgb: '255,205,100',
      });
    }
  }

  chooseUpgrade(index) {
    if (this.state !== 'levelup') return;
    const up = this.levelChoices[index];
    if (!up) return;
    const hero = this.hero;
    hero.upgrades[up.id] = (hero.upgrades[up.id] || 0) + 1;
    recalcHero(hero, true);
    if (up.id === 'alquimista') hero.potions = Math.min(hero.stats.maxPotions, hero.potions + 1);
    hero.hp = Math.min(hero.stats.maxHp, hero.hp + Math.round(hero.stats.maxHp * 0.08));
    this.pendingLevelUps = Math.max(0, this.pendingLevelUps - 1);
    this.audio.play('upgrade');
    this.spawnParticle({ shape: 'ring', x: hero.x, y: hero.y, z: 2, life: 0.6, max: 0.6, size: 0.4, grow: 1.2, color: up.color, alpha: 0.9 });
    this.addNumber(hero.x, hero.y, up.name, up.color, 16, 58);
    this.ui.toast(`<b>${up.name}</b> · rango ${hero.upgrades[up.id]}/${up.maxStacks}`, 'level', 2400);
    this.ui.flashSlot('slot-potion');
    if (this.pendingLevelUps > 0) {
      const choices = rollUpgrades(hero, this.rng, 3);
      if (choices.length) {
        this.levelChoices = choices;
        this.ui.showLevelUp(hero.level, choices, hero);
        return;
      }
      this.pendingLevelUps = 0;
    }
    this.finishLevelUp();
  }

  finishLevelUp() {
    this.state = 'playing';
    this.stateTime = 0;
    this.input.clear();
    this.audio.setDucked(false);
    this.ui.showHud();
    this.ui.updateHud(this);
  }
}
