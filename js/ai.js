// Enemy AI: idle/alert/chase/attack/hurt/dead states, separation and boss patterns.
import { TAU, clamp, norm, rand } from './utils.js';
import { isPassableNav, isFloor } from './dungeon.js';
import { createEnemy, createProjectile, ENEMY_DEFS } from './entities.js';

const NB8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

// ============================================================
// Line of sight and flow field (BFS from the hero)
// ============================================================
export function hasLineOfSight(d, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0;
  const dd = Math.hypot(dx, dy);
  if (dd < 0.3) return true;
  const steps = Math.max(1, Math.ceil(dd / 0.22));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (!isFloor(d, Math.floor(x0 + dx * t), Math.floor(y0 + dy * t))) return false;
  }
  const d2 = dx * dx + dy * dy;
  for (const o of d.obstacles) {
    if (o.kind !== 'pillar' && o.kind !== 'bookshelf' && o.kind !== 'statue' && o.kind !== 'altar' && o.kind !== 'weaponrack') continue;
    const t = clamp(((o.x - x0) * dx + (o.y - y0) * dy) / d2, 0, 1);
    const px = x0 + dx * t - o.x, py = y0 + dy * t - o.y;
    if (px * px + py * py < o.r * o.r * 0.36) return false;
  }
  return true;
}

export function computeFlow(game) {
  const d = game.dungeon, W = d.width, H = d.height, flow = game.flow;
  if (!flow) return;
  const dist = flow.dist, q = flow.queue;
  dist.fill(-1);
  const hero = game.hero;
  let tx = clamp(Math.floor(hero.x), 0, W - 1), ty = clamp(Math.floor(hero.y), 0, H - 1);
  if (!isPassableNav(d, tx, ty)) {
    let found = false;
    for (let r = 1; r <= 3 && !found; r++) {
      for (let oy = -r; oy <= r && !found; oy++) for (let ox = -r; ox <= r; ox++) {
        if (ox * ox + oy * oy > r * r + 1) continue;
        if (isPassableNav(d, tx + ox, ty + oy)) { tx += ox; ty += oy; found = true; break; }
      }
    }
  }
  let qh = 0, qt = 0;
  const start = ty * W + tx;
  if (isPassableNav(d, tx, ty)) { dist[start] = 0; q[qt++] = start; }
  while (qh < qt) {
    const i = q[qh++]; const x = i % W, y = (i / W) | 0; const nd = dist[i] + 1;
    if (x > 0) { const ni = i - 1; if (dist[ni] < 0 && isPassableNav(d, x - 1, y)) { dist[ni] = nd; q[qt++] = ni; } }
    if (x < W - 1) { const ni = i + 1; if (dist[ni] < 0 && isPassableNav(d, x + 1, y)) { dist[ni] = nd; q[qt++] = ni; } }
    if (y > 0) { const ni = i - W; if (dist[ni] < 0 && isPassableNav(d, x, y - 1)) { dist[ni] = nd; q[qt++] = ni; } }
    if (y < H - 1) { const ni = i + W; if (dist[ni] < 0 && isPassableNav(d, x, y + 1)) { dist[ni] = nd; q[qt++] = ni; } }
  }
  flow.ready = true;
}

function flowDir(game, e) {
  const d = game.dungeon, W = d.width, H = d.height, dist = game.flow.dist;
  if (!game.flow.ready) return null;
  const tx = clamp(Math.floor(e.x), 0, W - 1), ty = clamp(Math.floor(e.y), 0, H - 1);
  const cur = dist[ty * W + tx];
  let bx = -1, by = -1, bestScore = (cur >= 0 ? cur + 0.5 : 1e9);
  for (const [dx, dy] of NB8) {
    const nx = tx + dx, ny = ty + dy;
    if (!isPassableNav(d, nx, ny)) continue;
    const nd = dist[ny * W + nx];
    if (nd < 0) continue;
    if (dx && dy && (!isPassableNav(d, tx + dx, ty) || !isPassableNav(d, tx, ty + dy))) continue;
    const score = nd + (dx && dy ? 0.42 : 0);
    if (score < bestScore) { bestScore = score; bx = nx; by = ny; }
  }
  if (bx < 0) return null;
  const cx = bx + 0.5 - e.x, cy = by + 0.5 - e.y;
  const l = Math.hypot(cx, cy);
  if (l < 1e-4) return null;
  return { x: cx / l, y: cy / l };
}

// ============================================================
// Waking enemies
// ============================================================
export function alertEnemy(game, e, delay = 0.32) {
  if (!e.alive) return;
  if (e.isBoss) {
    if (e.alerted) return;
    e.alerted = true; e.state = 'alert'; e.stateTimer = 0.95; e.moving = false;
    game.onBossAlert(e);
    return;
  }
  if (e.alerted) return;
  e.alerted = true;
  e.state = 'alert';
  e.stateTimer = delay;
  e.moving = false;
  game.audio.play('alert');
}

export function alertRoom(game, roomId, delayBase = 0.26) {
  let k = 0;
  for (const e of game.enemies) {
    if (!e.alive || e.roomId !== roomId || e.alerted) continue;
    alertEnemy(game, e, e.isBoss ? 0.95 : delayBase + (k % 4) * 0.07);
    k++;
  }
}

// ============================================================
// Separation between enemies and from the hero
// ============================================================
function computeSeparation(game) {
  const es = game.enemies;
  for (const e of es) { e.sepX = 0; e.sepY = 0; }
  for (let i = 0; i < es.length; i++) {
    const a = es[i];
    if (!a.alive || a.state === 'idle') continue;
    for (let j = i + 1; j < es.length; j++) {
      const b = es[j];
      if (!b.alive || b.state === 'idle') continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const mind = a.radius + b.radius + 0.14;
      const d2 = dx * dx + dy * dy;
      if (d2 < mind * mind && d2 > 1e-6) {
        const dd = Math.sqrt(d2), push = ((mind - dd) / mind) * 1.25;
        const nx = dx / dd, ny = dy / dd;
        a.sepX -= nx * push; a.sepY -= ny * push;
        b.sepX += nx * push; b.sepY += ny * push;
      }
    }
  }
  const h = game.hero;
  if (h.dead) return;
  for (const e of es) {
    if (!e.alive || e.state === 'idle' || e.state === 'alert') continue;
    const dx = e.x - h.x, dy = e.y - h.y;
    const dd = Math.hypot(dx, dy);
    const mind = e.radius + h.radius + (e.isBoss ? 0.22 : 0.06);
    if (dd < mind && dd > 1e-6) {
      const push = ((mind - dd) / mind) * 1.6;
      e.sepX += (dx / dd) * push; e.sepY += (dy / dd) * push;
    }
  }
}

function capSep(e) {
  const l = Math.hypot(e.sepX, e.sepY);
  if (l > 1.3) { e.sepX /= l / 1.3; e.sepY /= l / 1.3; }
}

// ============================================================
// Melee / ranged attacks
// ============================================================
function beginAttack(game, e, def, kind, windup) {
  e.state = 'attack';
  e.attackKind = kind || null;
  e.windupTotal = windup;
  e.windupT = windup;
  e.recoverT = 0;
  e.moving = false;
  game.audio.play('telegraph');
}

function heroInCone(game, e, reach, halfArc, damage) {
  const hero = game.hero;
  if (hero.dead) return false;
  const hx = hero.x - e.x, hy = hero.y - e.y;
  const dd = Math.hypot(hx, hy);
  if (dd > reach + hero.radius) return false;
  const ang = Math.atan2(hy, hx) - Math.atan2(e.aimDirY, e.aimDirX);
  const diff = Math.atan2(Math.sin(ang), Math.cos(ang));
  if (Math.abs(diff) > halfArc + (dd < 0.55 ? 1.4 : 0)) return false;
  if (!hasLineOfSight(game.dungeon, e.x, e.y, hero.x, hero.y)) return false;
  game.damageHero(damage, e.x, e.y);
  return true;
}

function executeEnemyAttack(game, e) {
  const hero = game.hero, d = game.dungeon;
  if (e.type === 'goblin') {
    const hit = heroInCone(game, e, 1.4, 0.62, e.damage);
    const ang = Math.atan2(e.aimDirY, e.aimDirX);
    for (let i = 0; i < 5; i++) {
      const a = ang + (Math.random() - 0.5) * 0.9;
      game.spawnParticle({ x: e.x + Math.cos(a) * 0.9, y: e.y + Math.sin(a) * 0.9, z: 14 + Math.random() * 14, vx: Math.cos(a), vy: Math.sin(a), vz: 1, life: 0.22, size: 1.8, color: '#ffd9b0', shape: 'spark' });
    }
    if (!hit) game.audio.play('swing');
  } else if (e.type === 'orc') {
    const dx = hero.x - e.lockX, dy = hero.y - e.lockY;
    const distToLock = Math.hypot(dx, dy);
    game.spawnShockwave(e.lockX, e.lockY, 1.48, '#ff9a63');
    game.shake(10);
    game.audio.play('slam');
    if (distToLock <= 1.48 + hero.radius * 0.6) game.damageHero(e.damage, e.lockX, e.lockY);
  } else if (e.type === 'skeleton') {
    const p = createProjectile(e.x + e.aimDirX * 0.55, e.y + e.aimDirY * 0.55, e.aimDirX, e.aimDirY, ENEMY_DEFS.skeleton.projectileSpeed, e.damage, {
      kind: 'bone', color: '#b9a7ee', life: 3.2, ownerId: e.id, radius: 0.17, hitR: 0.25,
    });
    game.projectiles.push(p);
    game.audio.play('bone');
    game.spawnParticle({ x: p.x, y: p.y, z: 26, life: 0.3, size: 5, color: '#c7b4ff', glow: true, rgb: '170,130,255' });
  } else if (e.type === 'chaos') {
    // Heavy wide axe cleave: slower than a goblin, but a much broader arc.
    const hit = heroInCone(game, e, 1.8, 0.95, e.damage);
    const ang = Math.atan2(e.aimDirY, e.aimDirX);
    game.shake(9);
    game.audio.play('slam');
    if (!hit) game.audio.play('swing');
    for (let i = 0; i < 12; i++) {
      const a = ang + (Math.random() - 0.5) * 1.9;
      const r = 0.9 + Math.random() * 0.85;
      game.spawnParticle({
        shape: 'spark', x: e.x + Math.cos(a) * r, y: e.y + Math.sin(a) * r,
        z: 8 + Math.random() * 20, vx: Math.cos(a) * 2.1, vy: Math.sin(a) * 2.1, vz: 1.1,
        life: 0.28 + Math.random() * 0.2, size: 2.2, color: i % 3 === 0 ? '#ffb05a' : '#c9d2e4',
      });
    }
    game.spawnParticle({ x: e.x + e.aimDirX * 1.1, y: e.y + e.aimDirY * 1.1, z: 12, life: 0.28, size: 12, color: '#ff9a4e', glow: true, rgb: '255,120,50' });
  }
  void d;
}

// ============================================================
// Normal enemy states
// ============================================================
function updateIdle(game, e, dt) {
  // Lazy patrol around the home point (only if its room is already awake).
  e.patrolT -= dt;
  if (e.patrolT <= 0) {
    const a = Math.random() * TAU, r = 0.4 + Math.random() * 0.9;
    const tx = e.homeX + Math.cos(a) * r, ty = e.homeY + Math.sin(a) * r;
    if (isPassableNav(game.dungeon, Math.floor(tx), Math.floor(ty))) { e.patrolX = tx; e.patrolY = ty; }
    e.patrolT = 2 + Math.random() * 3;
  }
  const dx = e.patrolX - e.x, dy = e.patrolY - e.y, dd = Math.hypot(dx, dy);
  if (dd > 0.15) {
    const sp = e.speed * 0.28;
    game.moveEntity(e, (dx / dd) * sp * dt, (dy / dd) * sp * dt, e.radius);
    e.facing = (dx - dy) >= 0 ? 1 : -1;
    e.moving = true;
    e.walkPhase += dt * 8;
  } else e.moving = false;
}

function chaseMove(game, e, dt, speedMul = 1) {
  const hero = game.hero, d = game.dungeon;
  capSep(e);
  const dx = hero.x - e.x, dy = hero.y - e.y, dd = Math.hypot(dx, dy) || 1e-5;
  let dir = null;
  if (dd < 5.5 && hasLineOfSight(d, e.x, e.y, hero.x, hero.y)) { dir = { x: dx / dd, y: dy / dd }; }
  else dir = flowDir(game, e);
  if (!dir) { e.moving = false; return; }
  let mx = dir.x + e.sepX * 0.75, my = dir.y + e.sepY * 0.75;
  const ml = Math.hypot(mx, my);
  if (ml > 1.25) { mx = mx / ml * 1.25; my = my / ml * 1.25; }
  const sp = e.speed * speedMul * (ml > 0.15 ? 1 : 0.35);
  game.moveEntity(e, mx * sp * dt, my * sp * dt, e.radius);
  e.facing = (mx - my) >= 0 ? 1 : -1;
  e.moving = Math.hypot(mx, my) > 0.15;
  if (e.moving) e.walkPhase += dt * (e.type === 'boss' ? 6.5 : e.type === 'chaos' ? 7.2 : e.type === 'orc' ? 8.2 : e.type === 'skeleton' ? 10 : 13.5);
}

function retreatMove(game, e, dt, speedMul = 1) {
  const hero = game.hero, d = game.dungeon;
  capSep(e);
  const dx = e.x - hero.x, dy = e.y - hero.y, dd = Math.hypot(dx, dy) || 1e-5;
  // Backs away in a straight line if there is room; otherwise circles the hero.
  let mx = dx / dd, my = dy / dd;
  const probe = 0.55;
  const clearAhead = isPassableNav(d, Math.floor(e.x + mx * probe), Math.floor(e.y + my * probe));
  if (!clearAhead) {
    const s = e.orbitDir;
    mx = (-dy / dd) * s; my = (dx / dd) * s;
    if (!isPassableNav(d, Math.floor(e.x + mx * probe), Math.floor(e.y + my * probe))) { mx = -(-dy / dd) * s; my = -(dx / dd) * s; }
  }
  mx += e.sepX * 0.8; my += e.sepY * 0.8;
  const sp = e.speed * speedMul;
  game.moveEntity(e, mx * sp * dt, my * sp * dt, e.radius);
  e.facing = (mx - my) >= 0 ? 1 : -1;
  e.moving = true;
  e.walkPhase += dt * 11;
}

function startGoblinAttack(game, e, hero, dd) {
  e.aimDirX = (hero.x - e.x) / (dd || 1); e.aimDirY = (hero.y - e.y) / (dd || 1);
  e.facing = (e.aimDirX - e.aimDirY) >= 0 ? 1 : -1;
  beginAttack(game, e, ENEMY_DEFS.goblin, null, e.windup);
}

function startOrcAttack(game, e, hero) {
  e.lockX = clamp(hero.x, 0.5, game.dungeon.width - 0.5);
  e.lockY = clamp(hero.y, 0.5, game.dungeon.height - 0.5);
  e.aimDirX = hero.x - e.x; e.aimDirY = hero.y - e.y;
  const l = Math.hypot(e.aimDirX, e.aimDirY) || 1; e.aimDirX /= l; e.aimDirY /= l;
  e.facing = (e.aimDirX - e.aimDirY) >= 0 ? 1 : -1;
  beginAttack(game, e, ENEMY_DEFS.orc, null, e.windup);
}

function startSkeletonAttack(game, e, hero, dd) {
  e.aimDirX = (hero.x - e.x) / (dd || 1); e.aimDirY = (hero.y - e.y) / (dd || 1);
  e.facing = (e.aimDirX - e.aimDirY) >= 0 ? 1 : -1;
  beginAttack(game, e, ENEMY_DEFS.skeleton, null, e.windup);
}

function startChaosAttack(game, e, hero, dd) {
  e.aimDirX = (hero.x - e.x) / (dd || 1); e.aimDirY = (hero.y - e.y) / (dd || 1);
  e.facing = (e.aimDirX - e.aimDirY) >= 0 ? 1 : -1;
  beginAttack(game, e, ENEMY_DEFS.chaos, null, e.windup);
}

function updateChase(game, e, dt, hero, dd, nx, ny) {
  const d = game.dungeon;
  const los = dd < 7 && hasLineOfSight(d, e.x, e.y, hero.x, hero.y);
  if (e.type === 'goblin') {
    if (dd <= e.range && e.attackCd <= 0 && los) { startGoblinAttack(game, e, hero, dd); return; }
    // Dances around the hero while waiting to attack.
    const ahead = e.x + nx * 0.6, aheadY = e.y + ny * 0.6;
    if (los && dd < 2.2 && e.attackCd > 0.18) {
      const back = dd < 1.05 ? -0.55 : 0.35;
      const tx = -ny * e.orbitDir, ty = nx * e.orbitDir;
      let mx = nx * back + tx * 0.9 + e.sepX * 0.8, my = ny * back + ty * 0.9 + e.sepY * 0.8;
      if (!isPassableNav(d, Math.floor(e.x + mx * 0.55), Math.floor(e.y + my * 0.55))) { mx = nx * -0.6 + e.sepX; my = ny * -0.6 + e.sepY; }
      const sp = e.speed * 0.62;
      game.moveEntity(e, mx * sp * dt, my * sp * dt, e.radius);
      e.facing = (hero.x - e.x - (hero.y - e.y)) >= 0 ? 1 : -1;
      e.moving = true; e.walkPhase += dt * 12;
      void ahead; void aheadY;
      return;
    }
    chaseMove(game, e, dt, 1);
  } else if (e.type === 'orc') {
    if (dd <= e.range + 0.25 && e.attackCd <= 0 && los) { startOrcAttack(game, e, hero); return; }
    if (los && dd < e.range * 0.82 && e.attackCd > 0.25) {
      // Plants its feet and waits for its next strike.
      game.moveEntity(e, e.sepX * e.speed * dt * 0.4, e.sepY * e.speed * dt * 0.4, e.radius);
      e.facing = (hero.x - e.x - (hero.y - e.y)) >= 0 ? 1 : -1;
      e.moving = false;
      return;
    }
    chaseMove(game, e, dt, 1);
  } else if (e.type === 'skeleton') {
    if (los && dd <= e.range && e.attackCd <= 0) { startSkeletonAttack(game, e, hero, dd); return; }
    if (los && dd < 3.4) { retreatMove(game, e, dt, 1.05); return; }
    if (los && dd <= 6.6) {
      // Keeps its distance and strafes sideways.
      const tx = -ny * e.orbitDir, ty = nx * e.orbitDir;
      let mx = tx * 0.8 + e.sepX * 0.8, my = ty * 0.8 + e.sepY * 0.8;
      if (!isPassableNav(d, Math.floor(e.x + mx * 0.6), Math.floor(e.y + my * 0.6))) { mx = -tx * 0.8 + e.sepX; my = -ty * 0.8 + e.sepY; }
      const sp = e.speed * 0.5;
      game.moveEntity(e, mx * sp * dt, my * sp * dt, e.radius);
      e.facing = (hero.x - e.x - (hero.y - e.y)) >= 0 ? 1 : -1;
      e.moving = true; e.walkPhase += dt * 9;
      return;
    }
    chaseMove(game, e, dt, 1);
  } else if (e.type === 'chaos') {
    if (dd <= e.range && e.attackCd <= 0 && los) { startChaosAttack(game, e, hero, dd); return; }
    if (los && dd <= 0.95) {
      // Stands its ground in the hero's face, axe ready.
      game.moveEntity(e, e.sepX * e.speed * dt * 0.4, e.sepY * e.speed * dt * 0.4, e.radius);
      e.facing = (hero.x - e.x - (hero.y - e.y)) >= 0 ? 1 : -1;
      e.moving = false;
      return;
    }
    chaseMove(game, e, dt, 0.94);
  } else {
    chaseMove(game, e, dt, 1);
  }
}

// ============================================================
// BOSS: Morgrath, the Orc Necromancer King
// ============================================================
function bossSummonPoints(game, e) {
  const d = game.dungeon, pts = [];
  const want = e.enraged ? 3 : 2;
  const tries = 26;
  for (let i = 0; i < tries && pts.length < want; i++) {
    const a = Math.random() * TAU, r = 1.7 + Math.random() * 1.3;
    const x = e.x + Math.cos(a) * r, y = e.y + Math.sin(a) * r;
    const tx = Math.floor(x), ty = Math.floor(y);
    if (!isPassableNav(d, tx, ty)) continue;
    if (Math.hypot(x - game.hero.x, y - game.hero.y) < 1.3) continue;
    if (d.obstacles.some(o => Math.hypot(o.x - x, o.y - y) < o.r + 0.55)) continue;
    if (pts.some(p => Math.hypot(p.x - x, p.y - y) < 1.1)) continue;
    pts.push({ x, y });
  }
  return pts;
}

function startBossAttack(game, e, kind, hero, dd) {
  const windups = e.enraged ? { cleave: 0.78, fan: 0.68, summon: 0.8 } : { cleave: 0.94, fan: 0.82, summon: 0.95 };
  e.aimDirX = (hero.x - e.x) / (dd || 1); e.aimDirY = (hero.y - e.y) / (dd || 1);
  e.facing = (e.aimDirX - e.aimDirY) >= 0 ? 1 : -1;
  if (kind === 'summon') e.summonPts = bossSummonPoints(game, e);
  if (kind === 'summon' && !e.summonPts.length) kind = 'fan';
  beginAttack(game, e, ENEMY_DEFS.boss, kind, windups[kind]);
  if (kind === 'summon') game.audio.play('summon');
}

function executeBossAttack(game, e) {
  const hero = game.hero, d = game.dungeon, kind = e.attackKind;
  if (kind === 'cleave') {
    const R = 2.55;
    game.spawnShockwave(e.x, e.y, R, e.enraged ? '#ff8a6a' : '#d47bff');
    game.shake(e.enraged ? 18 : 14);
    game.audio.play('slam');
    if (Math.hypot(hero.x - e.x, hero.y - e.y) <= R + hero.radius * 0.6) {
      game.damageHero(e.damage * (e.enraged ? 1.25 : 1), e.x, e.y);
    }
  } else if (kind === 'fan') {
    const base = Math.atan2(e.aimDirY, e.aimDirX);
    const speed = e.enraged ? 7.0 : 6.1;
    const dmg = e.damage * (e.enraged ? 0.62 : 0.55);
    for (let k = -3; k <= 3; k++) {
      const a = base + k * 0.175;
      const dx = Math.cos(a), dy = Math.sin(a);
      const p = createProjectile(e.x + dx * 0.75, e.y + dy * 0.75, dx, dy, speed, dmg, {
        kind: 'bossbone', color: '#d58aff', life: 3.0, ownerId: e.id, radius: 0.2, hitR: 0.27,
      });
      game.projectiles.push(p);
    }
    game.audio.play('bone');
    game.audio.play('bossRoar');
    game.spawnParticle({ x: e.x + e.aimDirX * 0.7, y: e.y + e.aimDirY * 0.7, z: 44, life: 0.45, size: 14, color: '#d58aff', glow: true, rgb: '190,100,255' });
  } else if (kind === 'summon') {
    let minions = 0;
    for (const o of game.enemies) if (o.alive && !o.isBoss && o.roomId === e.roomId) minions++;
    const cfg = game.floorCfg;
    let count = 0;
    for (const pt of e.summonPts) {
      if (minions + count >= 6) break;
      const minion = createEnemy({ type: 'skeleton', x: pt.x, y: pt.y, homeX: pt.x, homeY: pt.y, roomId: e.roomId }, game.floorIdx, cfg, game.nextEnemyId++, game.rng);
      minion.alerted = true; minion.state = 'alert'; minion.stateTimer = 0.18 + count * 0.1; minion.moving = false;
      game.enemies.push(minion);
      game.spawnShockwave(pt.x, pt.y, 0.62, '#b678ff');
      for (let i = 0; i < 6; i++) {
        const a = Math.random() * TAU;
        game.spawnParticle({ x: pt.x + Math.cos(a) * 0.2, y: pt.y + Math.sin(a) * 0.2, z: 4, vz: 1.6 + Math.random() * 1.4, vx: Math.cos(a) * 0.4, vy: Math.sin(a) * 0.4, life: 0.6 + Math.random() * 0.3, size: 2.6, color: '#d9a6ff', glow: true, rgb: '170,90,255' });
      }
      count++;
    }
    void d;
  }
}

function updateBoss(game, e, dt, hero, dd, nx, ny) {
  if (e.state === 'dead' || e.state === 'idle') return;
  const ratio = e.hp / e.maxHp;
  if (!e.enraged && ratio <= 0.35) {
    e.enraged = true;
    e.speed *= 1.22;
    e.cooldown *= 0.72;
    e.phaseLabel = 'Final Fury';
    game.onBossEnrage(e);
  } else if (!e.enraged && ratio <= 0.65 && e.phaseLabel === 'Lord of the Crypt') {
    e.phaseLabel = 'Rising Fury';
    e.cooldown *= 0.88;
  }
  switch (e.state) {
    case 'alert':
      e.moving = false; e.facing = (nx - ny) >= 0 ? 1 : -1;
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) { e.state = 'chase'; e.attackCd = 0.35; }
      break;
    case 'attack': {
      e.moving = false;
      e.windupT -= dt;
      if (e.windupT <= 0) {
        e.windupT = 0;
        executeBossAttack(game, e);
        e.state = 'recover';
        e.recoverT = e.enraged ? e.recover * 0.8 : e.recover;
        e.attackKind = null;
      }
      break;
    }
    case 'recover':
      e.moving = false;
      e.recoverT -= dt;
      if (e.recoverT <= 0) { e.state = 'chase'; e.attackCd = e.cooldown * (e.enraged ? 0.78 : 1); }
      break;
    case 'chase': {
      // Boss rotation: 1) bone fan, 2) seismic cleave if close (otherwise fan),
      // 3) summon minions if few remain (otherwise cleave/fan). This way it uses all three patterns.
      const los = dd < 9 && hasLineOfSight(game.dungeon, e.x, e.y, hero.x, hero.y);
      if (e.attackCd <= 0 && los) {
        let minions = 0;
        for (const o of game.enemies) if (o.alive && !o.isBoss && o.roomId === e.roomId) minions++;
        e.attackPattern++;
        const step = e.attackPattern % 3;
        let kind;
        if (step === 1) kind = 'fan';
        else if (step === 2) kind = dd <= 2.35 ? 'cleave' : 'fan';
        else kind = minions < (e.enraged ? 3 : 2) ? 'summon' : (dd <= 2.35 ? 'cleave' : 'fan');
        startBossAttack(game, e, kind, hero, dd);
        return;
      }
      chaseMove(game, e, dt, 1);
      void nx; void ny;
      break;
    }
    default: break;
  }
}

// ============================================================
// Main AI loop
// ============================================================
export function updateEnemies(game, dt) {
  const hero = game.hero, d = game.dungeon;
  computeSeparation(game);

  for (const e of game.enemies) {
    if (!e.alive) {
      // Corpses stay visible for a moment (the renderer uses deadT to fade them out).
      if (e.deadT < 5) e.deadT += dt;
      continue;
    }
    const room = d.rooms[e.roomId];
    const discovered = !!(room && room.discovered);
    if (!discovered && !e.alerted) continue;
    if (!e.alerted) {
      // alertRoom usually wakes it when the room is discovered; this covers enemies added later.
      const hx = hero.x - e.x, hy = hero.y - e.y;
      if (hx * hx + hy * hy < 64) alertEnemy(game, e, e.isBoss ? 0.95 : 0.3);
      else { updateIdle(game, e, dt); continue; }
    }
    e.animT += dt;
    e.flash = Math.max(0, e.flash - dt * 6);
    e.attackCd = Math.max(0, e.attackCd - dt);

    // Knockback from received hits.
    if (Math.abs(e.kx) + Math.abs(e.ky) > 0.03) {
      game.moveEntity(e, e.kx * dt, e.ky * dt, e.radius);
      const f = Math.exp(-10 * dt);
      e.kx *= f; e.ky *= f;
    } else { e.kx = 0; e.ky = 0; }

    const hx = hero.x - e.x, hy = hero.y - e.y;
    const dd = Math.hypot(hx, hy) || 1e-5;
    const nx = hx / dd, ny = hy / dd;

    if (e.isBoss) {
      updateBoss(game, e, dt, hero, dd, nx, ny);
      continue;
    }
    switch (e.state) {
      case 'idle':
        updateIdle(game, e, dt);
        break;
      case 'alert':
        e.moving = false;
        e.facing = (nx - ny) >= 0 ? 1 : -1;
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) e.state = 'chase';
        break;
      case 'hurt':
        e.moving = false;
        e.hurtT -= dt;
        if (e.hurtT <= 0) e.state = 'chase';
        break;
      case 'attack':
        e.windupT -= dt;
        e.moving = false;
        if (e.windupT <= 0) {
          e.windupT = 0;
          executeEnemyAttack(game, e);
          e.state = 'recover';
          e.recoverT = e.recover;
        }
        break;
      case 'recover':
        e.moving = false;
        e.recoverT -= dt;
        if (e.recoverT <= 0) {
          e.state = 'chase';
          e.attackCd = e.cooldown * (1 + (Math.random() - 0.5) * 0.25);
          if (Math.random() < 0.4) e.orbitDir = -e.orbitDir;
        }
        break;
      case 'chase':
        updateChase(game, e, dt, hero, dd, nx, ny);
        break;
      default:
        e.state = 'chase';
        break;
    }
  }
}

// Reaction to being hit: wakes up and, if not busy, is briefly stunned.
export function onEnemyHit(game, e, damage, dirX, dirY) {
  if (!e.alive) return;
  const def = ENEMY_DEFS[e.type];
  if (!e.alerted) alertEnemy(game, e, 0.08);
  if (e.isBoss) return;
  const force = (e.type === 'orc' ? 3.2 : e.type === 'chaos' ? 2.7 : 5.4) * (def.knockbackRes ?? 1);
  e.kx += dirX * force; e.ky += dirY * force;
  if ((e.state === 'chase' || e.state === 'idle') && damage > e.maxHp * 0.14) {
    e.state = 'hurt';
    e.hurtT = 0.13;
    e.moving = false;
  }
}

export { rand };
