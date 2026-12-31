// Seed-based procedural dungeon generation, decoration, torches and level cache.
import {
  HW, HH, TW, TH, WALL_H, SLAB, clamp, rand, randInt, pick,
  makeRng, hashString, hash2, isoX, isoY,
} from './utils.js';

export const T_VOID = 0;
export const T_FLOOR = 1;
export const T_WALL = 2;

export const FLOORS = [
  { num: 1, roman: 'I', name: 'The Catacombs', width: 40, height: 40, rooms: 7, minRoom: 6, maxRoom: 10, mult: 1.0, boss: false, tag: 'catacumbas' },
  { num: 2, roman: 'II', name: 'The Drowned Galleries', width: 48, height: 48, rooms: 9, minRoom: 7, maxRoom: 11, mult: 1.55, boss: false, tag: 'galerias' },
  { num: 3, roman: 'III', name: 'The Throne of Bones', width: 56, height: 56, rooms: 11, minRoom: 7, maxRoom: 12, mult: 2.15, boss: true, tag: 'trono' },
];

const STYLES = [
  { base: [58, 64, 80], alt: [52, 58, 74], line: 'rgba(9,12,19,0.55)', accent: [188, 160, 102] },   // crypt
  { base: [78, 70, 61], alt: [70, 63, 56], line: 'rgba(22,16,12,0.5)', accent: [203, 166, 112] },    // warm cobblestone
  { base: [48, 71, 65], alt: [42, 63, 59], line: 'rgba(8,22,18,0.55)', accent: [110, 176, 126] },    // moss
  { base: [64, 50, 76], alt: [56, 43, 68], line: 'rgba(18,9,26,0.55)', accent: [196, 112, 205] },    // ritual
  { base: [43, 47, 59], alt: [39, 43, 54], line: 'rgba(6,8,13,0.55)', accent: [130, 128, 136] },     // corridor
];
const WALL_TOP = [54, 59, 75];
const WALL_LEFT = [35, 39, 51];
const WALL_RIGHT = [42, 47, 61];

const RUG_PALETTES = [
  { base: [94, 34, 44], trim: [198, 154, 82], dark: [56, 19, 27], motif: [148, 60, 66] },   // crimson
  { base: [44, 62, 92], trim: [184, 168, 122], dark: [25, 37, 57], motif: [70, 94, 132] },    // indigo
  { base: [58, 82, 62], trim: [198, 180, 120], dark: [33, 51, 38], motif: [84, 116, 86] },    // moss
  { base: [78, 48, 94], trim: [210, 148, 212], dark: [45, 26, 57], motif: [114, 70, 136] },   // ritual
];

const rgb = (c, d = 0) => `rgb(${clamp(c[0] + d, 0, 255) | 0},${clamp(c[1] + d, 0, 255) | 0},${clamp(c[2] + d, 0, 255) | 0})`;
const idxOf = (d, x, y) => y * d.width + x;
const inside = (d, x, y) => x >= 0 && y >= 0 && x < d.width && y < d.height;
export const tileAt = (d, x, y) => (inside(d, x, y) ? d.tiles[y * d.width + x] : T_VOID);
export const roomAt = (d, x, y) => (inside(d, x, y) ? d.roomId[y * d.width + x] : -2);
export const isFloor = (d, x, y) => tileAt(d, x, y) === T_FLOOR;
export const isPassableNav = (d, x, y) => inside(d, x, y) && d.tiles[y * d.width + x] === T_FLOOR && !d.navBlocked[y * d.width + x];

function carveTile(d, x, y, room) {
  if (!inside(d, x, y)) return;
  const i = y * d.width + x;
  if (d.tiles[i] === T_VOID) {
    d.tiles[i] = T_FLOOR;
    d.roomId[i] = room ? room.id : -1;
  }
}

function carveCorridor(d, x1, y1, x2, y2, rng, width = 2) {
  const horizFirst = rng() < 0.5;
  const carveH = (xa, xb, y) => {
    for (let x = Math.min(xa, xb); x <= Math.max(xa, xb); x++)
      for (let w = 0; w < width; w++) carveTile(d, x, y + w, null);
  };
  const carveV = (ya, yb, x) => {
    for (let y = Math.min(ya, yb); y <= Math.max(ya, yb); y++)
      for (let w = 0; w < width; w++) carveTile(d, x + w, y, null);
  };
  if (horizFirst) { carveH(x1, x2, y1); carveV(y1, y2, x2); }
  else { carveV(y1, y2, x1); carveH(x1, x2, y2); }
}

function wallNeighbors(d) {
  // Turns every empty tile within the 8-neighbourhood of a floor into a wall.
  const W = d.width, H = d.height;
  const mark = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (d.tiles[y * W + x] !== T_FLOOR) continue;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      if (!inside(d, nx, ny)) continue;
      const i = ny * W + nx;
      if (d.tiles[i] === T_VOID) mark.push(i);
    }
  }
  for (const i of mark) { d.tiles[i] = T_WALL; d.roomId[i] = -2; }
}

export function isDrawableWall(d, x, y) {
  if (tileAt(d, x, y) !== T_WALL) return false;
  // Only walls facing the back of the room (with floor towards +x, +y or the +x+y corner)
  // are drawn as blocks; front walls become slab edges (cutaway).
  return isFloor(d, x + 1, y) || isFloor(d, x, y + 1) || isFloor(d, x + 1, y + 1);
}

function circleHitsExisting(x, y, r, obstacles, margin = 0.15) {
  for (const o of obstacles) {
    if (Math.hypot(o.x - x, o.y - y) < o.r + r + margin) return true;
  }
  return false;
}

export function generateDungeon(seedStr, floorIdx) {
  const cfg = FLOORS[floorIdx];
  const seed = `${seedStr}|${floorIdx}|${cfg.tag}`;
  const seedNum = hashString(seed);
  const rng = makeRng(seed);
  const W = cfg.width, H = cfg.height;
  const d = {
    floorIdx, cfg, seed, seedNum, width: W, height: H,
    tiles: new Uint8Array(W * H),
    roomId: new Int16Array(W * H).fill(-2),
    explored: new Uint8Array(W * H),
    lit: new Uint8Array(W * H),
    navBlocked: new Uint8Array(W * H),
    corridorRevealed: [],
    rooms: [], props: [], obstacles: [], chests: [], torches: [], enemySpecs: [],
    carpets: [], rugAt: new Int16Array(W * H), bones: [], boneAt: new Uint8Array(W * H),
    webAt: new Uint8Array(W * H),
    stairs: null, boss: null, spawn: { x: 0, y: 0 }, spawnRoom: 0,
  };

  // 1. Non-overlapping rectangular rooms.
  const targetRooms = cfg.rooms;
  let attempts = 0;
  while (d.rooms.length < targetRooms && attempts < 2000) {
    attempts++;
    const relax = attempts > 500 ? 1 : 0;
    let rw = randInt(rng, cfg.minRoom - relax, cfg.maxRoom);
    let rh = randInt(rng, cfg.minRoom - relax, cfg.maxRoom);
    if (d.rooms.length === 0) { rw = 9; rh = 9; }
    const margin = attempts > 900 ? 1 : 2;
    const rx = randInt(rng, 2, W - rw - 3);
    const ry = randInt(rng, 2, H - rh - 3);
    let ok = true;
    for (const r of d.rooms) {
      if (rx < r.x + r.w + margin && rx + rw + margin > r.x && ry < r.y + r.h + margin && ry + rh + margin > r.y) { ok = false; break; }
    }
    if (!ok) continue;
    d.rooms.push({
      id: d.rooms.length, x: rx, y: ry, w: rw, h: rh,
      cx: rx + rw / 2, cy: ry + rh / 2,
      style: 0, discovered: false, isSpawn: d.rooms.length === 0, isStairs: false, isBoss: false,
    });
  }
  const rooms = d.rooms;
  for (let i = 0; i < rooms.length; i++) {
    // Style is chosen deterministically but with variety.
    rooms[i].style = i === 0 ? 0 : (i + floorIdx + Math.floor(hash2(i, floorIdx, seedNum) * 3)) % 4;
  }

  // 2. Carve rooms.
  for (const r of rooms) {
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      const i = y * W + x;
      d.tiles[i] = T_FLOOR; d.roomId[i] = r.id;
    }
  }

  // 3. Connect rooms as a tree + a few loops.
  const centerTile = (r) => ({ x: Math.floor(r.cx), y: Math.floor(r.cy) });
  for (let i = 1; i < rooms.length; i++) {
    const a = centerTile(rooms[i - 1]), b = centerTile(rooms[i]);
    carveCorridor(d, a.x, a.y, b.x, b.y, rng, 2);
  }
  const loopCount = floorIdx === 0 ? 1 : 2;
  for (let k = 0; k < loopCount && rooms.length > 4; k++) {
    const a = rooms[randInt(rng, 0, rooms.length - 1)];
    const b = rooms[randInt(rng, 0, rooms.length - 1)];
    if (a.id === b.id) continue;
    const ca = centerTile(a), cb = centerTile(b);
    carveCorridor(d, ca.x, ca.y, cb.x, cb.y, rng, 2);
  }

  // 4. Perimeter walls.
  wallNeighbors(d);

  // 5. Pick the stairs / boss room (the farthest from the starting room).
  let far = null, farD = -1;
  for (const r of rooms) {
    if (r.isSpawn) continue;
    const dd = Math.hypot(r.cx - rooms[0].cx, r.cy - rooms[0].cy);
    if (dd > farD) { farD = dd; far = r; }
  }
  if (!far) far = rooms[rooms.length - 1];
  if (cfg.boss) { far.isBoss = true; far.style = 3; } else { far.isStairs = true; }
  const startRoom = rooms[0];

  // 6. Interior obstacles (pillars, crates, barrels) and chests.
  const addObstacle = (x, y, r, kind, roomId, propRef) => {
    d.obstacles.push({ x, y, r, kind, roomId, prop: propRef });
    if (propRef) propRef.obstacle = d.obstacles[d.obstacles.length - 1];
  };
  const cellFreeForProp = (tx, ty, r) => {
    const x = tx + 0.5, y = ty + 0.5;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      if (!isFloor(d, tx + ox, ty + oy)) return false;
    }
    if (d.navBlocked[ty * W + tx]) return false;
    return !circleHitsExisting(x, y, r, d.obstacles, 0.35);
  };
  const addProp = (type, tx, ty, r, roomId, solid = true) => {
    const x = tx + 0.5, y = ty + 0.5;
    const prop = { type, tx, ty, x, y, r, roomId, solid, phase: rng() * 6, variant: Math.floor(rng() * 3) };
    d.props.push(prop);
    if (solid) { d.navBlocked[ty * W + tx] = 1; addObstacle(x, y, r, type, roomId, prop); }
    return prop;
  };

  for (const r of rooms) {
    if (r.isSpawn) continue;
    const ct = centerTile(r);
    const isBig = r.w >= 10 && r.h >= 10;
    const pillarCount = r.isBoss ? (isBig ? 4 : 2) : (rng() < 0.72 ? (isBig ? (rng() < 0.55 ? 4 : 2) : 1) : 0);
    const pillarCands = [];
    if (r.isBoss) {
      const ox = r.w >= 11 ? 2 : 2, oy = r.h >= 11 ? 2 : 2;
      pillarCands.push([r.x + ox, r.y + oy], [r.x + r.w - 1 - ox, r.y + r.h - 1 - oy]);
      if (pillarCount >= 4) pillarCands.push([r.x + r.w - 1 - ox, r.y + oy], [r.x + ox, r.y + r.h - 1 - oy]);
    } else {
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        if (Math.abs(dx) < 2 && Math.abs(dy) < 2) continue; // keep the centre clear
        if (Math.abs(dx) + Math.abs(dy) > 5) continue;
        const tx = ct.x + dx, ty = ct.y + dy;
        if (tx >= r.x + 2 && tx <= r.x + r.w - 3 && ty >= r.y + 2 && ty <= r.y + r.h - 3) pillarCands.push([tx, ty]);
      }
    }
    let placedPillars = 0;
    for (let tries = 0; tries < 40 && placedPillars < pillarCount; tries++) {
      const [tx, ty] = pillarCands.length ? pick(rng, pillarCands) : [ct.x, ct.y];
      const tooClose = d.props.some(p => p.type === 'pillar' && Math.max(Math.abs(p.tx - tx), Math.abs(p.ty - ty)) < 3);
      if (tooClose || !cellFreeForProp(tx, ty, 0.34)) continue;
      addProp('pillar', tx, ty, 0.34, r.id, true);
      placedPillars++;
    }

    // Crates and barrels: fewer in the boss room to leave the arena clear.
    const crateCount = r.isBoss ? randInt(rng, 0, 1) : randInt(rng, 1, 3);
    let placedCrates = 0;
    for (let tries = 0; tries < 50 && placedCrates < crateCount; tries++) {
      const tx = randInt(rng, r.x + 2, r.x + r.w - 3);
      const ty = randInt(rng, r.y + 2, r.y + r.h - 3);
      if (Math.abs(tx - ct.x) <= 2 && Math.abs(ty - ct.y) <= 2) continue;
      if (!cellFreeForProp(tx, ty, 0.32)) continue;
      addProp(rng() < 0.55 ? 'crate' : 'barrel', tx, ty, 0.31, r.id, true);
      placedCrates++;
    }
  }

  // Chests: 2-3 per floor, in normal rooms (never in the starting or boss room).
  const chestRooms = rooms.filter(r => !r.isSpawn && !r.isBoss);
  for (let i = chestRooms.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [chestRooms[i], chestRooms[j]] = [chestRooms[j], chestRooms[i]]; }
  const chestGoal = Math.min(chestRooms.length, floorIdx === 0 ? 2 : 3);
  for (let k = 0; k < chestGoal; k++) {
    const r = chestRooms[k];
    let placed = false;
    for (let tries = 0; tries < 60 && !placed; tries++) {
      const tx = randInt(rng, r.x + 1, r.x + r.w - 2);
      const ty = randInt(rng, r.y + 1, r.y + r.h - 2);
      if (Math.hypot(tx + 0.5 - r.cx, ty + 0.5 - r.cy) < 1.7) continue;
      if (d.navBlocked[ty * W + tx] || !isFloor(d, tx, ty)) continue;
      if (circleHitsExisting(tx + 0.5, ty + 0.5, 0.36, d.obstacles, 0.3)) continue;
      if (!cellFreeForProp(tx, ty, 0.34)) continue;
      const chest = { id: k, tx, ty, x: tx + 0.5, y: ty + 0.5, r: 0.34, roomId: r.id, opened: false, openT: 0, variant: k % 2 };
      d.chests.push(chest);
      d.navBlocked[ty * W + tx] = 1;
      addObstacle(chest.x, chest.y, 0.34, 'chest', r.id, null);
      placed = true;
    }
  }

  // 6b. Dungeon dressing: furniture, altars, carpets, bones and cobwebs.
  // A separate RNG keeps the existing layout (pillars, chests, enemies, torches)
  // unchanged for a given seed.
  const decorRng = makeRng(`${seed}|decor|1`);
  const dInt = (a, b) => a + Math.floor(decorRng() * (b - a + 1));
  const dPick = (arr) => arr[Math.floor(decorRng() * arr.length) % arr.length];
  const shuffle = (arr) => {
    for (let k = arr.length - 1; k > 0; k--) {
      const j = Math.floor(decorRng() * (k + 1));
      [arr[k], arr[j]] = [arr[j], arr[k]];
    }
    return arr;
  };
  const occupied = new Set();
  for (const p of d.props) occupied.add(p.ty * W + p.tx);
  for (const c of d.chests) occupied.add(c.ty * W + c.tx);
  const reserved = new Set();
  const reserveAround = (tx, ty, rad) => {
    for (let oy = -rad; oy <= rad; oy++) for (let ox = -rad; ox <= rad; ox++) {
      const nx = tx + ox, ny = ty + oy;
      if (nx >= 0 && ny >= 0 && nx < W && ny < H) reserved.add(ny * W + nx);
    }
  };
  for (const c of d.chests) reserveAround(c.tx, c.ty, 1);
  const decorSpawnTile = centerTile(startRoom), decorFarTile = centerTile(far);
  reserveAround(decorSpawnTile.x, decorSpawnTile.y, 1);
  reserveAround(decorFarTile.x, decorFarTile.y, 1);
  if (cfg.boss) reserveAround(Math.floor(far.cx), Math.floor(far.cy - 1.3), 1);
  // Keep the centre of every room clear for movement, stairs, portal and boss.
  for (const r of rooms) {
    for (let ty = r.y; ty < r.y + r.h; ty++) for (let tx = r.x; tx < r.x + r.w; tx++) {
      if (Math.hypot(tx + 0.5 - r.cx, ty + 0.5 - r.cy) < 2.1) reserved.add(ty * W + tx);
    }
  }
  const nearCorridor = (r, tx, ty) => {
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      if (!ox && !oy) continue;
      const nx = tx + ox, ny = ty + oy;
      if (isFloor(d, nx, ny) && roomAt(d, nx, ny) !== r.id) return true;
    }
    return false;
  };
  const canUseDecorTile = (r, tx, ty) => {
    if (tx < r.x || tx >= r.x + r.w || ty < r.y || ty >= r.y + r.h) return false;
    const i = ty * W + tx;
    if (!isFloor(d, tx, ty) || d.roomId[i] !== r.id) return false;
    if (d.navBlocked[i] || occupied.has(i) || reserved.has(i)) return false;
    return !nearCorridor(r, tx, ty);
  };
  const addDecorProp = (type, tx, ty, r, roomId, extra = {}) => {
    const x = tx + 0.5, y = ty + 0.5;
    const prop = { type, tx, ty, x, y, r, roomId, solid: true, phase: decorRng() * 6, variant: dInt(0, 2), ...extra };
    d.props.push(prop);
    d.navBlocked[ty * W + tx] = 1;
    occupied.add(ty * W + tx);
    addObstacle(x, y, r, type, roomId, prop);
    return prop;
  };
  const collectWallSpots = (r, rad, margin) => {
    const out = [];
    for (let ty = r.y; ty < r.y + r.h; ty++) for (let tx = r.x; tx < r.x + r.w; tx++) {
      if (!canUseDecorTile(r, tx, ty)) continue;
      const sides = [];
      if (!isFloor(d, tx - 1, ty)) sides.push('x');
      if (!isFloor(d, tx, ty - 1)) sides.push('y');
      if (!sides.length) continue;
      if (circleHitsExisting(tx + 0.5, ty + 0.5, rad, d.obstacles, margin)) continue;
      out.push({ tx, ty, sides });
    }
    return shuffle(out);
  };
  const placeWallProp = (r, type, rad, extra = {}, margin = 0.24) => {
    const spots = collectWallSpots(r, rad, margin);
    if (!spots.length) return null;
    const s = spots[0];
    return addDecorProp(type, s.tx, s.ty, rad, r.id, { wall: dPick(s.sides), ...extra });
  };
  const placeOpenProp = (r, type, rad, extra = {}) => {
    const spots = [];
    for (let ty = r.y + 1; ty <= r.y + r.h - 2; ty++) for (let tx = r.x + 1; tx <= r.x + r.w - 2; tx++) {
      if (!canUseDecorTile(r, tx, ty)) continue;
      let free = true;
      for (let oy = -1; oy <= 1 && free; oy++) for (let ox = -1; ox <= 1; ox++) {
        const nx = tx + ox, ny = ty + oy;
        if (!isFloor(d, nx, ny) || roomAt(d, nx, ny) !== r.id || d.navBlocked[ny * W + nx]) { free = false; break; }
      }
      if (!free) continue;
      if (circleHitsExisting(tx + 0.5, ty + 0.5, rad, d.obstacles, 0.28)) continue;
      spots.push([tx, ty]);
    }
    if (!spots.length) return null;
    const [tx, ty] = dPick(spots);
    return addDecorProp(type, tx, ty, rad, r.id, extra);
  };

  // Altars first so they always get a good wall spot (1 on floor I, 2 on deeper floors).
  const altarTarget = floorIdx === 0 ? 1 : 2;
  let altarsPlaced = 0;
  for (const r of shuffle(rooms.slice())) {
    if (altarsPlaced >= altarTarget) break;
    const outcome = decorRng() < 0.42 ? 'trap' : 'heal';
    if (placeWallProp(r, 'altar', 0.38, { used: false, outcome }, 0.34)) altarsPlaced++;
  }

  for (const r of rooms) {
    const isBoss = r.isBoss;
    // Bookshelves and weapon racks along the back walls.
    const shelves = isBoss ? (decorRng() < 0.6 ? 1 : 0) : dInt(0, 2);
    for (let k = 0; k < shelves; k++) placeWallProp(r, 'bookshelf', 0.34, {}, 0.22);
    let racks = dInt(0, 1);
    if (r.w >= 10 && decorRng() < 0.35) racks++;
    if (isBoss) racks = decorRng() < 0.5 ? 1 : 0;
    for (let k = 0; k < racks; k++) placeWallProp(r, 'weaponrack', 0.34, {}, 0.22);
    // Statues near the walls (more in the boss room).
    const statues = isBoss ? dInt(2, 4) : dInt(0, 2);
    for (let k = 0; k < statues; k++) placeWallProp(r, 'statue', 0.36, {}, 0.2);
    // Tables with integrated chairs in the open area (never in the boss arena).
    if (!isBoss) {
      let tables = decorRng() < 0.75 ? 1 : 0;
      if (r.w >= 10 && r.h >= 9 && decorRng() < 0.3) tables++;
      for (let k = 0; k < tables; k++) placeOpenProp(r, 'table', 0.42);
    }
  }

  // Carpets (floor layer), one per room at most; the boss room gets a large one.
  const addCarpet = (r, x, y, w, h, style) => {
    if (w < 2 || h < 2) return null;
    x = clamp(x, r.x + 1, r.x + r.w - 1 - w);
    y = clamp(y, r.y + 1, r.y + r.h - 1 - h);
    for (let ty = y; ty < y + h; ty++) for (let tx = x; tx < x + w; tx++) {
      const i = ty * W + tx;
      if (d.roomId[i] !== r.id || !isFloor(d, tx, ty) || d.rugAt[i]) return null;
    }
    const rug = { x, y, w, h, style: style % RUG_PALETTES.length, seed: decorRng() };
    d.carpets.push(rug);
    const idx = d.carpets.length;
    for (let ty = y; ty < y + h; ty++) for (let tx = x; tx < x + w; tx++) d.rugAt[ty * W + tx] = idx;
    return rug;
  };
  for (const r of rooms) {
    if (r.isBoss) {
      const w = clamp(r.w - 4, 3, 5), h = clamp(r.h - 4, 3, 5);
      addCarpet(r, Math.floor(r.cx - w / 2), Math.floor(r.cy - h / 2), w, h, 3);
      continue;
    }
    if (decorRng() > (r.isSpawn ? 1 : 0.78)) continue;
    const w = dInt(2, Math.max(2, Math.min(4, r.w - 2)));
    const h = dInt(2, Math.max(2, Math.min(4, r.h - 2)));
    const bx = decorRng() < 0.5 ? 0 : dInt(-2, 2);
    const by = decorRng() < 0.5 ? 0 : dInt(-2, 2);
    addCarpet(r, Math.round(r.cx - w / 2) + bx, Math.round(r.cy - h / 2) + by, w, h, r.style);
  }

  // Bones: small non-blocking floor decals in every room.
  for (const r of rooms) {
    const count = r.isBoss ? dInt(2, 4) : dInt(1, 3);
    for (let k = 0; k < count; k++) {
      for (let tries = 0; tries < 24; tries++) {
        const tx = dInt(r.x, r.x + r.w - 1), ty = dInt(r.y, r.y + r.h - 1);
        const i = ty * W + tx;
        if (d.roomId[i] !== r.id || !isFloor(d, tx, ty)) continue;
        if (d.boneAt[i] || d.rugAt[i] || d.navBlocked[i]) continue;
        if (tx === decorSpawnTile.x && ty === decorSpawnTile.y) continue;
        if (tx === decorFarTile.x && ty === decorFarTile.y) continue;
        const kind = dInt(1, 3);
        d.boneAt[i] = kind;
        d.bones.push({ tx, ty, kind });
        break;
      }
    }
  }

  // Cobwebs on the visible wall faces.
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    if (d.tiles[i] !== T_WALL) continue;
    let bits = 0;
    if (isFloor(d, x + 1, y) && hash2(x, y, seedNum + 401) < 0.2) bits |= 1;
    if (isFloor(d, x, y + 1) && hash2(x, y, seedNum + 409) < 0.2) bits |= 2;
    d.webAt[i] = bits;
  }

  // 7. Spawn point, stairs or portal.
  const ctSpawn = centerTile(startRoom);
  d.spawn = { x: ctSpawn.x + 0.5, y: ctSpawn.y + 0.5 };
  d.spawnRoom = startRoom.id;
  const farTile = centerTile(far);
  const stairsX = farTile.x + 0.5, stairsY = farTile.y + 0.5;
  d.stairs = {
    x: stairsX, y: stairsY, tx: farTile.x, ty: farTile.y, roomId: far.id,
    active: false, kind: cfg.boss ? 'portal' : 'stairs', announced: false,
  };
  if (cfg.boss) {
    d.boss = { type: 'boss', x: far.cx, y: far.cy - 1.3, roomId: far.id };
  }

  // 8. Enemies per room (except the starting one; the boss replaces the enemies in its room).
  const compByFloor = [
    [['goblin', 0.55], ['orc', 0.2], ['skeleton', 0.25]],
    [['goblin', 0.36], ['orc', 0.28], ['skeleton', 0.28], ['chaos', 0.08]],
    [['goblin', 0.25], ['orc', 0.3], ['skeleton', 0.27], ['chaos', 0.18]],
  ];
  const comp = compByFloor[floorIdx];
  const pickType = () => {
    const r = rng();
    let acc = 0;
    for (const [t, p] of comp) { acc += p; if (r <= acc) return t; }
    return 'goblin';
  };
  const freeSpotInRoom = (room, taken, minCenterDist = 1.2) => {
    for (let tries = 0; tries < 80; tries++) {
      const x = room.x + 0.9 + rng() * (room.w - 1.8);
      const y = room.y + 0.9 + rng() * (room.h - 1.8);
      const tx = Math.floor(x), ty = Math.floor(y);
      if (!isFloor(d, tx, ty) || d.navBlocked[ty * W + tx]) continue;
      if (circleHitsExisting(x, y, 0.42, d.obstacles, 0.05)) continue;
      if (Math.hypot(x - room.cx, y - room.cy) < minCenterDist) continue;
      let bad = false;
      for (const t of taken) if (Math.hypot(t.x - x, t.y - y) < 0.95) { bad = true; break; }
      if (bad) continue;
      return { x, y };
    }
    return { x: room.cx + (rng() - 0.5), y: room.cy + (rng() - 0.5) };
  };

  for (const r of rooms) {
    if (r.isSpawn) continue;
    const taken = [];
    if (r.isBoss) {
      d.enemySpecs.push({ type: 'boss', x: far.cx, y: far.cy - 1.3, homeX: far.cx, homeY: far.cy - 1.3, roomId: r.id });
      continue;
    }
    const counts = floorIdx === 0 ? [2, 3] : [3, 4];
    let count = randInt(rng, counts[0], counts[1]);
    if (r.isStairs) count += 1;
    // On deeper floors, a small chance of an extra enemy.
    if (floorIdx > 0 && rng() < 0.25) count += 1;
    let types = [];
    for (let k = 0; k < count; k++) types.push(pickType());
    // At most one Chaos Warrior per room: they are elite encounters.
    let chaosSeen = 0;
    for (let k = 0; k < types.length; k++) {
      if (types[k] !== 'chaos') continue;
      chaosSeen++;
      if (chaosSeen > 1) types[k] = k % 2 === 0 ? 'orc' : 'skeleton';
    }
    // Ensures at least one melee enemy and some variety in large rooms.
    if (!types.some(t => t === 'goblin' || t === 'orc' || t === 'chaos')) types[0] = floorIdx === 0 ? 'goblin' : 'orc';
    if (count >= 3 && new Set(types).size === 1) types[count - 1] = types[0] === 'goblin' ? 'skeleton' : 'goblin';
    for (const type of types) {
      const spot = freeSpotInRoom(r, taken, 1.15);
      taken.push(spot);
      d.enemySpecs.push({ type, x: spot.x, y: spot.y, homeX: spot.x, homeY: spot.y, roomId: r.id });
    }
  }

  // 9. Connectivity validation: removes blockers if any room were cut off.
  const structuralReach = (ignoreNav) => {
    const seen = new Uint8Array(W * H);
    const q = new Int32Array(W * H);
    let qh = 0, qt = 0;
    const s = Math.floor(d.spawn.y) * W + Math.floor(d.spawn.x);
    seen[s] = 1; q[qt++] = s;
    while (qh < qt) {
      const i = q[qh++]; const x = i % W, y = (i / W) | 0;
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [dx, dy] of nb) {
        const nx = x + dx, ny = y + dy;
        if (!inside(d, nx, ny)) continue;
        const ni = ny * W + nx;
        if (seen[ni]) continue;
        if (d.tiles[ni] !== T_FLOOR) continue;
        if (!ignoreNav && d.navBlocked[ni]) continue;
        seen[ni] = 1; q[qt++] = ni;
      }
    }
    return seen;
  };
  for (let pass = 0; pass < 40; pass++) {
    const reach = structuralReach(false);
    const bad = [];
    for (const r of rooms) {
      let ok = false;
      for (let y = r.y; y < r.y + r.h && !ok; y++) for (let x = r.x; x < r.x + r.w; x++) {
        if (reach[y * W + x]) { ok = true; break; }
      }
      if (!ok) bad.push(r);
    }
    const stairsReach = reach[Math.floor(d.stairs.y) * W + Math.floor(d.stairs.x)];
    if (!bad.length && stairsReach) break;
    // Remove the first solid obstacle from each unreachable room (or from the stairs room).
    const targets = bad.length ? bad : [far];
    let removedAny = false;
    for (const r of targets) {
      const k = d.props.findIndex(p => p.roomId === r.id && p.solid);
      if (k >= 0) {
        const p = d.props[k];
        d.navBlocked[p.ty * W + p.tx] = 0;
        d.obstacles = d.obstacles.filter(o => o !== p.obstacle);
        d.props.splice(k, 1);
        removedAny = true;
      } else {
        const ck = d.chests.findIndex(c => c.roomId === r.id);
        if (ck >= 0) {
          const c = d.chests[ck];
          d.navBlocked[c.ty * W + c.tx] = 0;
          d.obstacles = d.obstacles.filter(o => o.kind !== 'chest' || o.roomId !== r.id || Math.abs(o.x - c.x) > 0.01);
          d.chests.splice(ck, 1);
          removedAny = true;
        }
      }
    }
    if (!removedAny) break;
  }

  // 10. Torches on visible walls (with floor towards +x or +y).
  const groups = new Map();
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (d.tiles[y * W + x] !== T_WALL) continue;
    const floorRight = isFloor(d, x + 1, y), floorLeft = isFloor(d, x, y + 1);
    if (!floorRight && !floorLeft) continue;
    // Pick a visible face that borders floor.
    let face, rid;
    if (floorRight && floorLeft) {
      face = hash2(x, y, seedNum) < 0.5 ? 'x' : 'y';
      rid = face === 'x' ? d.roomId[y * W + x + 1] : d.roomId[(y + 1) * W + x];
    } else if (floorRight) { face = 'x'; rid = d.roomId[y * W + x + 1]; }
    else { face = 'y'; rid = d.roomId[(y + 1) * W + x]; }
    if (rid === -2) continue;
    const key = rid >= 0 ? `r${rid}` : 'corridor';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ tx: x, ty: y, face, roomId: rid, key });
  }
  const torchList = [];
  for (const [key, list] of groups) {
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    const spacing = key === 'corridor' ? 8 : 4.2;
    const maxCount = key === 'corridor' ? 3 : 5;
    let count = 0;
    const chosen = [];
    for (const c of list) {
      if (count >= maxCount) break;
      if (chosen.some(o => Math.hypot(o.tx - c.tx, o.ty - c.ty) < spacing)) continue;
      chosen.push(c); count++;
    }
    // If a room ended up without torches, add the first candidate.
    if (!chosen.length && list.length) chosen.push(list[0]);
    for (const c of chosen) torchList.push(c);
  }
  d.torches = torchList.map((c, i) => {
    const sx = isoX(c.tx, c.ty), sy = isoY(c.tx, c.ty);
    const offX = c.face === 'x' ? HW * 0.52 : -HW * 0.52;
    return {
      tx: c.tx, ty: c.ty, face: c.face, roomId: c.roomId,
      x: sx + offX, y: sy + HH * 1.46 - WALL_H + 5,
      phase: hash2(c.tx, c.ty, seedNum + 9) * 6.28, id: i,
    };
  });

  buildBaseCache(d);
  return d;
}

// ============================================================
// Static level cache (floors, slabs and back walls)
// ============================================================
function diamond(ctx, cx, cy, w, h) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - h); ctx.lineTo(cx + w, cy); ctx.lineTo(cx, cy + h); ctx.lineTo(cx - w, cy);
  ctx.closePath();
}

function drawFloorTile(ctx, d, tx, ty, cx, cy) {
  const W = d.width;
  const rid = d.roomId[ty * W + tx];
  const styleIdx = rid >= 0 ? d.rooms[rid].style : 4;
  const st = STYLES[styleIdx];
  const h = hash2(tx, ty, d.seedNum);
  const h2 = hash2(tx + 31, ty + 17, d.seedNum + 7);
  const pal = h < 0.28 ? st.alt : st.base;
  const delta = Math.round((h2 - 0.5) * 14);

  diamond(ctx, cx, cy + HH, HW, HH);
  ctx.fillStyle = rgb(pal, delta);
  ctx.fill();

  // Inner bevel.
  ctx.save();
  diamond(ctx, cx, cy + HH, HW - 2.5, HH - 1.25);
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  // Grout and cracks.
  ctx.strokeStyle = st.line;
  ctx.lineWidth = 1.4;
  diamond(ctx, cx, cy + HH, HW, HH);
  ctx.stroke();

  if (h2 < 0.24) {
    // Deterministic crack.
    const dir = h < 0.5 ? 1 : -1;
    ctx.strokeStyle = 'rgba(5,7,12,0.42)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(cx - dir * 13, cy + HH - 3);
    ctx.lineTo(cx - dir * 4, cy + HH + 1);
    ctx.lineTo(cx + dir * 3, cy + HH - 2);
    ctx.lineTo(cx + dir * 11, cy + HH + 2);
    ctx.stroke();
  }
  if (styleIdx === 2 && h > 0.62) {
    ctx.fillStyle = 'rgba(86,138,98,0.5)';
    ctx.beginPath();
    ctx.ellipse(cx - 9 + h * 12, cy + HH + 2, 4.5, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(120,166,112,0.35)';
    ctx.beginPath();
    ctx.ellipse(cx + 6 - h * 8, cy + HH - 3, 2.6, 1.3, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (styleIdx === 3 && h > 0.55) {
    ctx.fillStyle = 'rgba(214,132,232,0.42)';
    ctx.beginPath();
    ctx.arc(cx, cy + HH, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(214,132,232,0.24)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy + HH); ctx.lineTo(cx, cy + HH - 4); ctx.lineTo(cx + 8, cy + HH); ctx.lineTo(cx, cy + HH + 4); ctx.closePath();
    ctx.stroke();
  } else if (styleIdx === 1 && h > 0.78) {
    ctx.fillStyle = 'rgba(231,196,140,0.18)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + HH + 2, 7, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (h > 0.7 && h2 > 0.5) {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(cx + 7, cy + HH + 1, 3, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Carpets (static floor layer).
  const tileI = ty * W + tx;
  const rugIdx = d.rugAt ? d.rugAt[tileI] : 0;
  if (rugIdx > 0 && d.carpets[rugIdx - 1]) drawRugTile(ctx, d, d.carpets[rugIdx - 1], tx, ty, cx, cy);

  // Boss room: ritual circle around the centre.
  if (rid >= 0 && d.rooms[rid].isBoss) {
    const r = d.rooms[rid];
    const dx = tx + 0.5 - r.cx, dy = ty + 0.5 - r.cy;
    const dd = Math.hypot(dx, dy);
    if (dd > 2.55 && dd < 3.05) {
      ctx.strokeStyle = 'rgba(202,108,222,0.4)';
      ctx.lineWidth = 2;
      diamond(ctx, cx, cy + HH, HW, HH);
      ctx.stroke();
    }
    if (dd > 2.75 && dd < 2.95) {
      ctx.fillStyle = 'rgba(232,148,255,0.62)';
      ctx.beginPath(); ctx.arc(cx, cy + HH, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Bones scattered on the floor.
  const boneKind = d.boneAt ? d.boneAt[tileI] : 0;
  if (boneKind) drawBoneTile(ctx, boneKind, tx, ty, cx, cy + HH);

  // Slab edge on front borders (cutaway).
  const fRight = isFloor(d, tx + 1, ty);
  const fDown = isFloor(d, tx, ty + 1);
  if (!fRight || !fDown) {
    if (!fRight) {
      ctx.beginPath();
      ctx.moveTo(cx + HW, cy + HH); ctx.lineTo(cx, cy + TH); ctx.lineTo(cx, cy + TH + SLAB); ctx.lineTo(cx + HW, cy + HH + SLAB);
      ctx.closePath();
      ctx.fillStyle = rgb(st.base, -22 + delta * 0.5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1; ctx.stroke();
    }
    if (!fDown) {
      ctx.beginPath();
      ctx.moveTo(cx - HW, cy + HH); ctx.lineTo(cx, cy + TH); ctx.lineTo(cx, cy + TH + SLAB); ctx.lineTo(cx - HW, cy + HH + SLAB);
      ctx.closePath();
      ctx.fillStyle = rgb(st.base, -34 + delta * 0.5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1; ctx.stroke();
    }
    // Top edge highlight.
    ctx.strokeStyle = 'rgba(255,236,200,0.16)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (!fRight) { ctx.moveTo(cx + HW, cy + HH + 1); ctx.lineTo(cx, cy + TH + 1); }
    if (!fDown) { ctx.moveTo(cx - HW, cy + HH + 1); ctx.lineTo(cx, cy + TH + 1); }
    ctx.stroke();
  }
}

function drawRugTile(ctx, d, rug, tx, ty, cx, cy) {
  const cyd = cy + HH;
  const W = d.width;
  const id = d.rugAt[ty * W + tx];
  const same = (x, y) => x >= 0 && y >= 0 && x < W && y < d.height && d.rugAt[y * W + x] === id;
  const pal = RUG_PALETTES[rug.style % RUG_PALETTES.length];
  const bx = tx - rug.x, by = ty - rug.y;
  const h = hash2(tx, ty, d.seedNum + 501);
  ctx.save();
  diamond(ctx, cx, cyd, HW - 1.2, HH - 0.6);
  ctx.fillStyle = rgb(pal.base, Math.round((h - 0.5) * 9));
  ctx.fill();
  ctx.save();
  diamond(ctx, cx, cyd, HW - 1.2, HH - 0.6);
  ctx.clip();
  // Woven geometric motif, alternating across the rug.
  if ((bx + by) % 2 === 0) {
    ctx.globalAlpha = 0.55;
    diamond(ctx, cx, cyd, 11, 5.5); ctx.fillStyle = rgb(pal.motif, 0); ctx.fill();
    ctx.globalAlpha = 0.5;
    diamond(ctx, cx, cyd, 5.5, 2.75); ctx.fillStyle = rgb(pal.trim, 0); ctx.fill();
  } else {
    ctx.globalAlpha = 0.32;
    diamond(ctx, cx, cyd, 4.5, 2.25); ctx.fillStyle = rgb(pal.dark, 0); ctx.fill();
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = rgb(pal.trim, 0);
    ctx.beginPath(); ctx.arc(cx, cyd, 1.7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // Trim along outer edges of the rug.
  ctx.strokeStyle = rgb(pal.trim, 0);
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.85;
  if (!same(tx, ty - 1)) { ctx.beginPath(); ctx.moveTo(cx, cyd - HH + 0.8); ctx.lineTo(cx + HW - 1.2, cyd); ctx.stroke(); }
  if (!same(tx + 1, ty)) { ctx.beginPath(); ctx.moveTo(cx + HW - 1.2, cyd); ctx.lineTo(cx, cyd + HH - 0.8); ctx.stroke(); }
  if (!same(tx, ty + 1)) { ctx.beginPath(); ctx.moveTo(cx - HW + 1.2, cyd); ctx.lineTo(cx, cyd + HH - 0.8); ctx.stroke(); }
  if (!same(tx - 1, ty)) { ctx.beginPath(); ctx.moveTo(cx, cyd - HH + 0.8); ctx.lineTo(cx - HW + 1.2, cyd); ctx.stroke(); }
  ctx.restore();
}

function drawBoneTile(ctx, kind, tx, ty, cx, cyd) {
  const h1 = hash2(tx + 7, ty + 3, 91), h2 = hash2(tx + 1, ty + 9, 97);
  const ox = cx + (h1 - 0.5) * 10, oy = cyd + 1 + (h2 - 0.5) * 5;
  const col = 'rgba(214,205,181,0.8)', shade = 'rgba(80,70,54,0.55)';
  ctx.save();
  ctx.translate(ox, oy);
  if (kind === 1) {
    // Skull.
    ctx.fillStyle = col; ctx.strokeStyle = shade; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.ellipse(0, -1.6, 4.4, 3.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2b251d';
    ctx.beginPath(); ctx.arc(-1.6, -1.6, 1.05, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(1.6, -1.6, 1.05, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col; ctx.fillRect(-1.9, 0.9, 3.8, 2);
    ctx.strokeStyle = shade;
    ctx.beginPath(); ctx.moveTo(-0.8, 1); ctx.lineTo(-0.8, 2.6); ctx.moveTo(0.8, 1); ctx.lineTo(0.8, 2.6); ctx.stroke();
  } else if (kind === 2) {
    // Crossed long bones.
    ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineWidth = 2.1;
    ctx.beginPath(); ctx.moveTo(-6, 2.2); ctx.lineTo(6, -2.2); ctx.moveTo(-6, -2.2); ctx.lineTo(6, 2.2); ctx.stroke();
    ctx.fillStyle = col;
    for (const [bx, by] of [[-6, 2.2], [6, -2.2], [-6, -2.2], [6, 2.2]]) {
      ctx.beginPath(); ctx.arc(bx, by, 1.5, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    // Ribs / scattered shards.
    ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineWidth = 1.8;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.moveTo(-5 + k * 3, 1.6);
      ctx.quadraticCurveTo(-2 + k * 2.4, -2 - k, 2 + k * 2.6, -0.4 + k * 0.6);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(214,205,181,0.75)';
    ctx.beginPath(); ctx.arc(-5, 2, 1.3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawCobweb(ctx, x, y, side, scale = 1) {
  ctx.save();
  ctx.strokeStyle = 'rgba(222,228,240,0.4)';
  ctx.lineWidth = 0.9; ctx.lineCap = 'round';
  const rays = [];
  for (let i = 0; i < 4; i++) {
    const ang = side < 0 ? Math.PI - 0.12 - i * 0.24 : 0.12 + i * 0.24;
    const r = (12 + (i % 2) * 4) * scale;
    const ex = x + Math.cos(ang) * r, ey = y + Math.sin(ang) * r;
    rays.push([ex, ey]);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.stroke();
  }
  for (const t of [0.42, 0.76]) {
    ctx.beginPath();
    rays.forEach(([ex, ey], i) => {
      const px = x + (ex - x) * t, py = y + (ey - y) * t;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }
  ctx.restore();
}

function drawWallTile(ctx, d, tx, ty, cx, cy) {
  const h = hash2(tx + 5, ty + 9, d.seedNum + 3);
  const h2 = hash2(tx + 41, ty + 13, d.seedNum + 11);
  const T = [cx, cy - WALL_H], R = [cx + HW, cy + HH - WALL_H], B = [cx, cy + TH - WALL_H], L = [cx - HW, cy + HH - WALL_H];
  const Rg = [cx + HW, cy + HH], Bg = [cx, cy + TH], Lg = [cx - HW, cy + HH];
  const dTop = Math.round((h - 0.5) * 12), dSide = Math.round((h2 - 0.5) * 8);

  // Left face (towards +y).
  ctx.beginPath(); ctx.moveTo(L[0], L[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(Bg[0], Bg[1]); ctx.lineTo(Lg[0], Lg[1]); ctx.closePath();
  ctx.fillStyle = rgb(WALL_LEFT, dSide); ctx.fill();
  // Right face (towards +x).
  ctx.beginPath(); ctx.moveTo(B[0], B[1]); ctx.lineTo(R[0], R[1]); ctx.lineTo(Rg[0], Rg[1]); ctx.lineTo(Bg[0], Bg[1]); ctx.closePath();
  ctx.fillStyle = rgb(WALL_RIGHT, -dSide); ctx.fill();

  // Bricks: horizontal courses on both faces.
  ctx.strokeStyle = 'rgba(0,0,0,0.34)'; ctx.lineWidth = 1;
  for (let row = 1; row <= 2; row++) {
    const t = row / 3;
    ctx.beginPath();
    ctx.moveTo(L[0] + (Lg[0] - L[0]) * t, L[1] + (Lg[1] - L[1]) * t);
    ctx.lineTo(B[0] + (Bg[0] - B[0]) * t, B[1] + (Bg[1] - B[1]) * t);
    ctx.lineTo(R[0] + (Rg[0] - R[0]) * t, R[1] + (Rg[1] - R[1]) * t);
    ctx.stroke();
  }
  for (let row = 0; row < 3; row++) {
    const t0 = row / 3, t1 = (row + 1) / 3;
    // Vertical joint on the left face.
    const u = row % 2 === 0 ? 0.42 : 0.68;
    const ly0 = L[1] + (Lg[1] - L[1]) * t0, ly1 = L[1] + (Lg[1] - L[1]) * t1;
    const lx0 = L[0] + (Lg[0] - L[0]) * t0, lx1 = L[0] + (Lg[0] - L[0]) * t1;
    ctx.beginPath(); ctx.moveTo(lx0 + (B[0] - L[0]) * u, ly0 + (B[1] - L[1]) * u); ctx.lineTo(lx1 + (B[0] - L[0]) * u, ly1 + (B[1] - L[1]) * u); ctx.stroke();
    // Vertical joint on the right face: P(v,t) = B + v*(R-B) + t*(Bg-B).
    const v = row % 2 === 0 ? 0.6 : 0.34;
    const rx0 = B[0] + (R[0] - B[0]) * v + (Bg[0] - B[0]) * t0;
    const ry0 = B[1] + (R[1] - B[1]) * v + (Bg[1] - B[1]) * t0;
    const rx1 = B[0] + (R[0] - B[0]) * v + (Bg[0] - B[0]) * t1;
    const ry1 = B[1] + (R[1] - B[1]) * v + (Bg[1] - B[1]) * t1;
    ctx.beginPath(); ctx.moveTo(rx0, ry0); ctx.lineTo(rx1, ry1); ctx.stroke();
  }
  // Bottom shading of the faces.
  const grad = ctx.createLinearGradient(cx, cy - WALL_H, cx, cy + TH);
  grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.beginPath(); ctx.moveTo(L[0], L[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(R[0], R[1]); ctx.lineTo(Rg[0], Rg[1]); ctx.lineTo(Bg[0], Bg[1]); ctx.lineTo(Lg[0], Lg[1]); ctx.closePath();
  ctx.fillStyle = grad; ctx.fill();

  // Top cap.
  ctx.beginPath(); ctx.moveTo(T[0], T[1]); ctx.lineTo(R[0], R[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(L[0], L[1]); ctx.closePath();
  ctx.fillStyle = rgb(WALL_TOP, dTop); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1.2; ctx.stroke();
  // Lit top bevel.
  ctx.strokeStyle = 'rgba(255,240,215,0.12)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(L[0], L[1] + 1); ctx.lineTo(T[0], T[1] + 1); ctx.lineTo(R[0], R[1] + 1); ctx.stroke();
  diamond(ctx, cx, cy + HH - WALL_H, HW - 5, HH - 2.5);
  ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 1; ctx.stroke();

  if (h > 0.66) {
    ctx.strokeStyle = 'rgba(0,0,0,0.34)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(cx - 12, cy + HH - WALL_H - 2); ctx.lineTo(cx - 3, cy + HH - WALL_H); ctx.lineTo(cx + 4, cy + HH - WALL_H - 4); ctx.stroke();
  }
  if (h2 > 0.7) {
    ctx.fillStyle = 'rgba(74,116,86,0.58)';
    ctx.beginPath(); ctx.ellipse(cx - 9, cy + HH - WALL_H + 1, 5, 1.8, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx - 17, cy - WALL_H + 15, 3.2, 4.5, 0.25, 0, Math.PI * 2); ctx.fill();
  }
  const web = d.webAt ? d.webAt[ty * d.width + tx] : 0;
  if (web & 1) drawCobweb(ctx, R[0] - 1, R[1] + 1, -1, 1);
  if (web & 2) drawCobweb(ctx, L[0] + 1, L[1] + 1, 1, 1);
}

export function buildBaseCache(d) {
  const W = d.width, H = d.height, pad = 72;
  const cv = document.createElement('canvas');
  cv.width = (W + H) * HW + pad * 2;
  cv.height = (W + H) * HH + pad * 2 + 20;
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  for (let s = 0; s <= W + H - 2; s++) {
    const x0 = Math.max(0, s - (H - 1)), x1 = Math.min(W - 1, s);
    for (let x = x0; x <= x1; x++) {
      const y = s - x;
      const t = d.tiles[y * W + x];
      if (t !== T_FLOOR && !isDrawableWall(d, x, y)) continue;
      const cx = pad + (x - y + H) * HW;
      const cy = pad + (x + y) * HH;
      if (t === T_FLOOR) drawFloorTile(ctx, d, x, y, cx, cy);
      else drawWallTile(ctx, d, x, y, cx, cy);
    }
  }
  d.cache = cv;
  d.cachePad = pad;
  d.cacheOriginX = pad + H * HW;
  d.cacheOriginY = pad;
}

// ============================================================
// Visibility / fog of war
// ============================================================
export function updateWallVisibilityAt(d, x, y) {
  if (!inside(d, x, y)) return;
  const W = d.width, i = y * W + x;
  if (d.tiles[i] !== T_WALL) return;
  let ex = d.explored[i], li = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const nx = x + dx, ny = y + dy;
    if (!inside(d, nx, ny)) continue;
    const ni = ny * W + nx;
    if (d.tiles[ni] !== T_FLOOR) continue;
    if (d.explored[ni]) ex = 1;
    if (d.lit[ni]) li = 1;
  }
  d.explored[i] = ex;
  d.lit[i] = ex ? li : 0;
}

function touchWallsAround(d, x, y) {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) updateWallVisibilityAt(d, x + dx, y + dy);
}

export function markRoomDiscovered(d, roomId) {
  const r = d.rooms[roomId];
  if (!r || r.discovered) return false;
  r.discovered = true;
  const W = d.width;
  for (let y = r.y - 1; y <= r.y + r.h; y++) for (let x = r.x - 1; x <= r.x + r.w; x++) {
    if (!inside(d, x, y)) continue;
    const i = y * W + x;
    if (d.tiles[i] === T_FLOOR && d.roomId[i] === roomId) { d.explored[i] = 1; d.lit[i] = 1; }
  }
  for (let y = r.y - 2; y <= r.y + r.h + 1; y++) for (let x = r.x - 2; x <= r.x + r.w + 1; x++) updateWallVisibilityAt(d, x, y);
  return true;
}

const REVEAL_RADIUS = 7.4;
const LIT_RADIUS = 6.2;

export function revealAround(d, wx, wy) {
  const W = d.width, H = d.height;
  const ptx = Math.floor(wx), pty = Math.floor(wy);
  const R = Math.ceil(REVEAL_RADIUS);
  const rr = REVEAL_RADIUS * REVEAL_RADIUS;
  const lr = LIT_RADIUS * LIT_RADIUS;
  let newlyExplored = [];
  for (let ty = Math.max(0, pty - R); ty <= Math.min(H - 1, pty + R); ty++) {
    for (let tx = Math.max(0, ptx - R); tx <= Math.min(W - 1, ptx + R); tx++) {
      const i = ty * W + tx;
      if (d.tiles[i] !== T_FLOOR) continue;
      const dx = tx + 0.5 - wx, dy = ty + 0.5 - wy;
      const dd = dx * dx + dy * dy;
      if (dd > rr) continue;
      const rid = d.roomId[i];
      if (rid >= 0 && d.rooms[rid].discovered) {
        if (!d.explored[i]) { d.explored[i] = 1; touchWallsAround(d, tx, ty); }
        d.lit[i] = 1;
        continue;
      }
      if (!d.explored[i]) {
        d.explored[i] = 1;
        if (rid < 0) d.corridorRevealed.push(i);
        newlyExplored.push(tx, ty);
      }
      if (rid < 0) {
        const nl = dd <= lr ? 1 : 0;
        if (d.lit[i] !== nl) { d.lit[i] = nl; if (!nl) touchWallsAround(d, tx, ty); }
      } else {
        d.lit[i] = dd <= lr ? 1 : 0;
      }
    }
  }
  for (let k = 0; k < newlyExplored.length; k += 2) touchWallsAround(d, newlyExplored[k], newlyExplored[k + 1]);

  // Explored corridors dim as you move away.
  const list = d.corridorRevealed;
  for (let k = 0; k < list.length; k++) {
    const i = list[k];
    const tx = i % W, ty = (i / W) | 0;
    const dx = tx + 0.5 - wx, dy = ty + 0.5 - wy;
    const nl = dx * dx + dy * dy <= lr ? 1 : 0;
    if (d.lit[i] !== nl) { d.lit[i] = nl; if (!nl) touchWallsAround(d, tx, ty); }
  }
}

export function markAllWallsAroundFloor(d) {
  for (let y = 0; y < d.height; y++) for (let x = 0; x < d.width; x++) {
    if (d.tiles[y * d.width + x] === T_FLOOR && d.explored[y * d.width + x]) touchWallsAround(d, x, y);
  }
}
