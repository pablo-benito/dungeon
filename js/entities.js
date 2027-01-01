// Entity factories: hero, enemies, projectiles and pickups.
import { TAU, rand } from './utils.js';
import { computeStats, xpForLevel } from './progression.js';

export const ENEMY_DEFS = {
  goblin: {
    name: 'Goblin', hp: 28, damage: 7, speed: 3.65, radius: 0.33, xp: 12,
    windup: 0.36, recover: 0.26, cooldown: 1.05, range: 1.12, knockbackRes: 0.95, turnRate: 9,
  },
  orc: {
    name: 'Orc', hp: 82, damage: 15, speed: 2.02, radius: 0.41, xp: 26,
    windup: 0.88, recover: 0.46, cooldown: 1.75, range: 1.5, aoeRadius: 1.48, knockbackRes: 0.32, turnRate: 4.5,
  },
  skeleton: {
    name: 'Skeleton archer', hp: 38, damage: 10, speed: 2.55, radius: 0.33, xp: 19,
    windup: 0.58, recover: 0.28, cooldown: 1.65, range: 6.3, projectileSpeed: 5.5, knockbackRes: 1.0, turnRate: 7,
  },
  chaos: {
    name: 'Chaos Warrior', hp: 132, damage: 22, speed: 1.95, radius: 0.46, xp: 44,
    windup: 0.86, recover: 0.48, cooldown: 2.05, range: 1.78, knockbackRes: 0.18, turnRate: 3.8, armor: 0.15,
  },
  boss: {
    name: 'Morgrath, the Orc Necromancer King', hp: 760, damage: 25, speed: 2.12, radius: 0.62, xp: 260,
    windup: 0.95, recover: 0.5, cooldown: 1.25, range: 2.3, knockbackRes: 0.04, turnRate: 3.6,
  },
};

export function createHero(x, y) {
  const hero = {
    x, y, radius: 0.27,
    level: 1, xp: 0, xpNext: xpForLevel(1),
    hp: 100, coins: 0, potions: 2,
    upgrades: {}, equipment: { weapon: null, armor: null, trinket: null },
    stats: null,
    attackCd: 0, dashCd: 0, dashT: 0, dashDirX: 1, dashDirY: 0, dashInvuln: 0,
    invuln: 0, hurtFlash: 0, potionCd: 0, potionFlash: 0,
    aimX: 1, aimY: 0, moveX: 0, moveY: 0, facing: 1, walkPhase: 0,
    swingT: 0, swingDur: 0.26, swingAim: 0, swingSign: 1, swingReach: 1.9, swingArc: 2.05,
    lungeVX: 0, lungeVY: 0, trail: [], dead: false, deathT: 0,
    hitsTaken: 0, damageDealtTotal: 0, kills: 0, pendingLevelUps: 0,
  };
  hero.stats = computeStats(hero);
  hero.hp = hero.stats.maxHp;
  return hero;
}

export function recalcHero(hero, healDelta = true) {
  const oldMax = hero.stats ? hero.stats.maxHp : 100;
  hero.stats = computeStats(hero);
  if (healDelta && hero.stats.maxHp > oldMax) hero.hp += hero.stats.maxHp - oldMax;
  hero.hp = Math.min(hero.hp, hero.stats.maxHp);
  hero.potions = Math.min(hero.potions, hero.stats.maxPotions);
}

export function createEnemy(spec, floorIdx, cfg, id, rng) {
  const def = ENEMY_DEFS[spec.type];
  const isBoss = spec.type === 'boss';
  const hpMult = isBoss ? (cfg.bossHpMult ?? 1) : cfg.mult;
  const dmgMult = isBoss ? (cfg.bossDmgMult ?? 1) : (cfg.dmgMult ?? 1);
  const xpMult = isBoss ? (cfg.bossXpMult ?? 1) : (cfg.xpMult ?? 1);
  const speedMult = cfg.speedMult ?? 1;
  void floorIdx;
  const maxHp = Math.round(def.hp * hpMult);
  const e = {
    id, type: spec.type, name: def.name, isBoss,
    x: spec.x, y: spec.y, homeX: spec.homeX, homeY: spec.homeY, roomId: spec.roomId,
    radius: def.radius, maxHp, hp: maxHp,
    damage: Math.round(def.damage * dmgMult * 10) / 10,
    speed: def.speed * speedMult, xp: Math.round(def.xp * xpMult),
    state: 'idle', stateTimer: 0, attackCd: rand(rng, 0.25, 0.9),
    windup: def.windup, recover: def.recover, cooldown: def.cooldown, range: def.range,
    armor: def.armor || 0,
    windupT: 0, windupTotal: 0, recoverT: 0, attackKind: null,
    aimX: 0, aimY: 0, aimDirX: 1, aimDirY: 0, lockX: 0, lockY: 0,
    flash: 0, hurtT: 0, kx: 0, ky: 0, deadT: 0, alive: true, alerted: false,
    orbitDir: rng() < 0.5 ? 1 : -1, patrolT: rand(rng, 1.2, 3.5), patrolX: spec.x, patrolY: spec.y,
    moving: false, walkPhase: rng() * TAU, facing: 1, animT: rng() * 10,
    hitIds: null, attackPattern: 0, enraged: false, banishT: 0,
    summonPts: [], actionLocked: 0,
  };
  if (isBoss) {
    e.state = 'idle';
    e.phaseLabel = 'Lord of the Crypt';
    e.invulnerable = false;
  }
  return e;
}

export function createProjectile(x, y, dx, dy, speed, damage, opts = {}) {
  return {
    x, y, vx: dx * speed, vy: dy * speed, speed,
    radius: opts.radius || 0.17, damage,
    kind: opts.kind || 'bone', color: opts.color || '#b9a7ee',
    life: opts.life || 3.4, age: 0, spin: Math.random() * TAU,
    ownerId: opts.ownerId || 0, alive: true, hitR: opts.hitR || 0.26,
  };
}

export function createPickup(kind, x, y, opts = {}) {
  const a = Math.random() * TAU;
  const sp = kind === 'item' ? 1.25 : 1.55;
  return {
    kind, x, y,
    vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
    z: 4, vz: 5 + Math.random() * 3, age: 0, life: opts.life || 90,
    value: opts.value || 1, item: opts.item || null,
    magnet: false, alive: true, bob: Math.random() * TAU,
    taken: false,
  };
}

export function createCoins(x, y, total, count) {
  const out = [];
  count = Math.max(1, count || Math.min(7, Math.ceil(total / 4)));
  let left = total;
  for (let i = 0; i < count; i++) {
    const v = i === count - 1 ? left : Math.max(1, Math.round(total / count + (Math.random() - 0.5) * 3));
    left = Math.max(0, left - v);
    if (v > 0) out.push(createPickup('coin', x, y, { value: v }));
  }
  return out;
}
