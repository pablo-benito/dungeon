// Utilidades matemáticas, RNG determinista y proyección isométrica 2:1.
export const HW = 32;       // media anchura de un rombo (64 px)
export const HH = 16;       // media altura de un rombo (32 px)
export const TW = 64;
export const TH = 32;
export const WALL_H = 34;
export const SLAB = 9;
export const TAU = Math.PI * 2;

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
export const rand = (rng, a = 1, b) => (b === undefined ? rng() * a : a + rng() * (b - a));
export const randInt = (rng, a, b) => Math.floor(rand(rng, a, b + 1));
export const pick = (rng, arr) => arr[Math.floor(rng() * arr.length) % arr.length];

export function dist2(ax, ay, bx, by) {
  const dx = ax - bx, dy = ay - by;
  return dx * dx + dy * dy;
}
export function dist(ax, ay, bx, by) { return Math.sqrt(dist2(ax, ay, bx, by)); }

export function norm(x, y) {
  const l = Math.hypot(x, y);
  if (l < 1e-6) return { x: 0, y: 0, l: 0 };
  return { x: x / l, y: y / l, l };
}

export function angleDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}
export function lerpAngle(a, b, t) { return a + angleDiff(a, b) * t; }

export function formatTime(sec) {
  sec = Math.max(0, Math.floor(sec));
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// Proyección de coordenadas de mundo (en tiles) a pantalla isométrica (sin cámara).
export function isoX(wx, wy) { return (wx - wy) * HW; }
export function isoY(wx, wy) { return (wx + wy) * HH; }
export function invIsoX(sx, sy) { return (sx / HW + sy / HH) * 0.5; }
export function invIsoY(sx, sy) { return (sy / HH - sx / HW) * 0.5; }

// RNG determinista por semilla (cyrb128 + sfc32 sería excesivo; xmur3 + mulberry32 es suficiente).
export function xmur3(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return function () {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return h >>> 0;
  };
}

export function hashString(str) {
  const s = xmur3(String(str));
  return s();
}

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seedStr) {
  const h = xmur3(String(seedStr));
  return mulberry32(h());
}

// Hash rápido y determinista para decoración de tiles.
export function hash2(x, y, seed = 0) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function randomSeedString() {
  const words = ['VALDROS', 'CRIPTA', 'SOMBRA', 'MORG', 'HESPER', 'NOCTUR', 'UMBRA', 'AULLIDO', 'RUBOR', 'CENIZA'];
  const w = words[Math.floor(Math.random() * words.length)];
  return `${w}-${Math.floor(100 + Math.random() * 900)}`;
}

export function shakeCamera(cam, amount) {
  cam.shake = Math.max(cam.shake || 0, amount);
}
