// Run lifecycle: start, floor loading, objective, pause, victory/defeat and level-ups.
import {
  TAU, makeRng, randomSeedString, isoX, isoY, formatTime,
} from './utils.js';
import { FLOORS, FLOOR_COUNT, generateDungeon, markRoomDiscovered, revealAround } from './dungeon.js';
import { createHero, recalcHero, createEnemy } from './entities.js';
import { rollUpgrades, SLOT_LABEL, UPGRADE_BY_ID } from './progression.js';
import { computeFlow } from './ai.js';

// Installed on Game.prototype from game.js (see the end of that file).
export const runMethods = {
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
    this.ui.banner(`FLOOR ${cfg.roman} · ${cfg.num}/${FLOOR_COUNT}`, cfg.name, 2900);
  },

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
  },

  updateObjective() {
    const d = this.dungeon;
    if (!d) return;
    let text;
    const finalFloor = this.floorIdx === FLOORS.length - 1;
    if (d.boss && finalFloor) {
      const b = this.boss;
      if (b && !b.alive) text = 'Morgrath has fallen. The crypt falls silent.';
      else if (b && b.alerted) text = 'Defeat Morgrath, the Orc Necromancer King.';
      else text = 'Find the final chamber and put an end to Morgrath.';
    } else if (d.boss) {
      const b = this.boss;
      if (b && !b.alive) text = 'The guardian has fallen: descend to the next floor (E).';
      else if (b && b.alerted) text = 'Defeat the guardian of this floor.';
      else text = 'Find the guardian room and defeat its master.';
    } else if (d.stairs && d.stairs.active) {
      text = 'The stairs are burning: descend to the next floor (E).';
    } else {
      text = 'Find the stairs and clear their room.';
    }
    if (text !== this.objective) {
      this.objective = text;
      if (this.ui) this.ui.setObjective(text);
    }
  },

  handlePausedKeys() {
    const input = this.input;
    if (input.consume('Escape') || input.consume('KeyP')) this.resume();
  },

  handleLevelUpKeys() {
    const input = this.input;
    for (let i = 0; i < 3; i++) {
      if (input.consume('Digit' + (i + 1)) || input.consume('Numpad' + (i + 1))) {
        this.chooseUpgrade(i);
        return;
      }
    }
  },

  updateDead(dt) {
    const hero = this.hero;
    hero.deathT += dt;
    hero.hurtFlash = Math.max(0, hero.hurtFlash - dt * 1.2);
    this.updateFx(dt);
    this.updateCamera(dt, true);
  },

  updateVictory(dt) {
    this.updateFx(dt);
    this.updateCamera(dt, true);
  },

  togglePause() {
    if (this.state === 'playing') this.pause();
    else if (this.state === 'paused') this.resume();
  },

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.stateTime = 0;
    this.input.clear();
    this.audio.setDucked(true);
    this.audio.play('ui');
    this.ui.setPrompt('');
    this.ui.showPause(this.statsList());
  },

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.stateTime = 0;
    this.input.clear();
    this.audio.setDucked(false);
    this.audio.play('ui');
    this.ui.showHud();
    this.ui.updateHud(this);
  },

  restart() {
    this.startRun(this.seed);
  },

  retry() {
    this.startRun(this.seed);
  },

  again() {
    const s = randomSeedString();
    if (this.ui.el.seedInput) this.ui.el.seedInput.value = s;
    this.startRun(s);
  },

  toMenu() {
    this.input.clear();
    this.enterMenuScene();
  },

  toggleMute() {
    const muted = this.audio.toggleMute();
    this.ui.setMuted(muted);
    try { localStorage.setItem('cripta-muted', muted ? '1' : '0'); } catch (err) { /* no storage */ }
    return muted;
  },

  statsList() {
    const h = this.hero, rs = this.runStats || {};
    const stats = [
      { label: 'Time', value: formatTime(rs.time || 0) },
      { label: 'Floor', value: `${this.floorCfg.roman} · ${this.floorCfg.name}`, cls: 'wide' },
      { label: 'Level', value: `${h.level}`, cls: 'gold' },
      { label: 'Kills', value: `${rs.kills || 0}` },
      { label: 'Damage dealt', value: `${Math.round(h.damageDealtTotal || 0)}` },
      { label: 'Damage taken', value: `${Math.round(rs.damageTaken || 0)}`, cls: 'danger' },
      { label: 'Coins', value: `${h.coins}`, cls: 'gold' },
      { label: 'Seed', value: this.seed },
    ];
    return stats;
  },

  lootSummaryHtml() {
    const h = this.hero, e = h.equipment, rs = this.runStats || {};
    const parts = [];
    for (const slot of ['weapon', 'armor', 'trinket']) {
      const it = e[slot];
      parts.push(it ? `<span style="color:${it.color}">${it.name}</span>` : `<span style="color:#8b8f9c">no ${SLOT_LABEL[slot].toLowerCase()}</span>`);
    }
    const ups = Object.entries(h.upgrades).map(([id, n]) => `${UPGRADE_BY_ID[id] ? UPGRADE_BY_ID[id].name : id} ×${n}`).join(', ') || 'none';
    const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
    return `<b>Final gear:</b> ${parts.join(' · ')}<br>` +
      `<b>Loot:</b> ${plural(rs.chests || 0, 'chest opened', 'chests opened')} · ${plural(rs.items || 0, 'relic found', 'relics found')} · ${plural(rs.kills || 0, 'enemy slain', 'enemies slain')}<br>` +
      `<b>Upgrades:</b> ${ups}`;
  },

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
    } catch (err) { /* no storage */ }
  },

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
      'The crypt claims one more hero. But the shadows remember your name.',
      'Your torch gutters out among the bones of Valdros. Another will try what you could not.',
      'Morgrath laughs in the dark. Rise and tear the throne from him.',
    ];
    this.ui.showDefeat(this.statsList(), texts[Math.floor(Math.random() * texts.length)]);
  },

  openLevelUp() {
    const hero = this.hero;
    const choices = rollUpgrades(hero, this.rng, 3);
    if (!choices.length) {
      // All upgrades maxed out: health reward.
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
  },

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
    this.ui.toast(`<b>${up.name}</b> · rank ${hero.upgrades[up.id]}/${up.maxStacks}`, 'level', 2400);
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
  },

  finishLevelUp() {
    this.state = 'playing';
    this.stateTime = 0;
    this.input.clear();
    this.audio.setDucked(false);
    this.ui.showHud();
    this.ui.updateHud(this);
  }
};
