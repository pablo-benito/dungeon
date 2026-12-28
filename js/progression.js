// Estadísticas del héroe, mejoras pasivas y generación de botín.
import { clamp, rand, randInt, pick } from './utils.js';

export const BASE_STATS = {
  maxHp: 100,
  damage: 15,
  attackSpeed: 1.65,
  moveSpeed: 4.25,
  crit: 0.12,
  critMult: 1.75,
  armor: 0,
  pickupRadius: 1.55,
  lifesteal: 0,
  dashCooldown: 1.8,
  dashDistance: 3.6,
  potionHeal: 0.42,
  maxPotions: 3,
  range: 1.9,
  arc: 2.05,
};

export const UPGRADES = [
  { id: 'furia', name: 'Furia de batalla', icon: '⚔', color: '#ff865c', maxStacks: 5, desc: 'Tu daño aumenta un <b>20%</b>.', apply: (s) => { s.damage *= 1.2; } },
  { id: 'vitalidad', name: 'Corazón de león', icon: '✚', color: '#ef5d6b', maxStacks: 4, desc: 'Ganas <b>+28</b> de vida máxima y te curas al instante.', apply: (s) => { s.maxHp += 28; } },
  { id: 'sed', name: 'Sed de sangre', icon: '❖', color: '#e06199', maxStacks: 3, desc: 'Robas un <b>4%</b> del daño infligido como vida.', apply: (s) => { s.lifesteal += 0.04; } },
  { id: 'torbellino', name: 'Torbellino de acero', icon: '✺', color: '#f0b24a', maxStacks: 4, desc: 'Tu tajo barre un arco <b>más amplio</b> y llega más lejos (+0.16 de alcance).', apply: (s) => { s.arc += 0.34; s.range += 0.16; } },
  { id: 'paso', name: 'Paso sombrío', icon: '➤', color: '#70c8ff', maxStacks: 3, desc: 'Esquiva un <b>22%</b> más a menudo y recorres <b>+0.5</b> de distancia.', apply: (s) => { s.dashCooldown *= 0.78; s.dashDistance += 0.5; } },
  { id: 'reflejos', name: 'Reflejos de cazador', icon: 'ϟ', color: '#ffe066', maxStacks: 4, desc: 'Atacas un <b>14%</b> más rápido.', apply: (s) => { s.attackSpeed *= 1.14; } },
  { id: 'botas', name: 'Botas ligeras', icon: '♞', color: '#8fd694', maxStacks: 3, desc: 'Te mueves un <b>8%</b> más rápido.', apply: (s) => { s.moveSpeed *= 1.08; } },
  { id: 'colmillo', name: 'Colmillo crítico', icon: '✧', color: '#ffd166', maxStacks: 4, desc: 'Ganas <b>+7%</b> de crítico y <b>+15%</b> de daño crítico.', apply: (s) => { s.crit += 0.07; s.critMult += 0.15; } },
  { id: 'acero', name: 'Acero templado', icon: '◈', color: '#a9b8d4', maxStacks: 4, desc: 'Ganas <b>+10</b> de armadura, reduciendo el daño recibido.', apply: (s) => { s.armor += 10; } },
  { id: 'alquimista', name: 'Alquimista', icon: '♜', color: '#7ee0a8', maxStacks: 2, desc: 'Llevas <b>+1</b> poción y tus pociones curan un <b>8%</b> más.', apply: (s) => { s.maxPotions += 1; s.potionHeal += 0.08; } },
  { id: 'iman', name: 'Imán de reliquias', icon: '◎', color: '#b79bff', maxStacks: 2, desc: 'Atraes el botín desde un <b>50%</b> más lejos.', apply: (s) => { s.pickupRadius *= 1.5; } },
];

export const UPGRADE_BY_ID = Object.fromEntries(UPGRADES.map(u => [u.id, u]));

export function computeStats(hero) {
  const s = { ...BASE_STATS };
  for (const [id, n] of Object.entries(hero.upgrades)) {
    const up = UPGRADE_BY_ID[id];
    if (!up) continue;
    for (let i = 0; i < n; i++) up.apply(s);
  }
  for (const slot of ['weapon', 'armor', 'trinket']) {
    const it = hero.equipment[slot];
    if (!it) continue;
    for (const [k, v] of Object.entries(it.stats)) s[k] = (s[k] || 0) + v;
  }
  s.crit = clamp(s.crit, 0, 0.65);
  s.lifesteal = clamp(s.lifesteal, 0, 0.3);
  s.attackSpeed = clamp(s.attackSpeed, 0.5, 4.0);
  s.moveSpeed = clamp(s.moveSpeed, 2.5, 7.0);
  s.potionHeal = clamp(s.potionHeal, 0.2, 0.9);
  s.maxPotions = Math.round(s.maxPotions);
  s.range = Math.min(s.range, 3.0);
  s.arc = Math.min(s.arc, 3.3);
  return s;
}

export function armorReduction(armor) { return armor / (armor + 65); }

export function xpForLevel(level) { return Math.round(34 * Math.pow(level, 1.38) + 8 * level); }

export function rollUpgrades(hero, rng, count = 3) {
  const pool = UPGRADES.filter(u => (hero.upgrades[u.id] || 0) < u.maxStacks);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, Math.min(count, pool.length));
}

// ============================================================
// Botín
// ============================================================
export const RARITIES = {
  common: { key: 'common', label: 'Común', color: '#cdd2dc', mult: 1.0, extras: 0, weight: 0.62 },
  magic: { key: 'magic', label: 'Mágico', color: '#70b9ff', mult: 1.48, extras: 1, weight: 0.29 },
  rare: { key: 'rare', label: 'Raro', color: '#f3c25c', mult: 2.05, extras: 2, weight: 0.09 },
};

const BASES = {
  weapon: ['espada oxidada', 'hoja de acero', 'hacha de guerra', 'maza de hueso', 'alabarda', 'estoque sombrío', 'cuchilla ritual', 'mandoble antiguo'],
  armor: ['cota de cuero', 'coraza de placas', 'manto andrajoso', 'armadura de malla', 'coraza del alba', 'caparazón de sombra', 'gambesón reforzado'],
  trinket: ['anillo de cobre', 'amuleto de hueso', 'talismán de ámbar', 'sello arcano', 'reliquia carmesí', 'ojo de la cripta', 'dije de obsidiana'],
};
// Sufijos invariables en género (concuerdan con cualquier arma, armadura o reliquia).
const MAGIC_SUFFIX = ['de forja antigua', 'con aura umbría', 'de temple arcano', 'de origen olvidado', 'con runas benditas', 'con brillo espectral'];
const SUFFIX = { weapon: ['del Verdugo', 'de la Cripta', 'del Alba', 'de las Sombras'], armor: ['del Bastión', 'de la Cripta', 'del Alba', 'de las Sombras'], trinket: ['del Verdugo', 'de la Cripta', 'del Alba', 'de las Sombras'] };
const SLOTS = ['weapon', 'armor', 'trinket'];
export const SLOT_LABEL = { weapon: 'Arma', armor: 'Armadura', trinket: 'Reliquia' };

const SCORE_W = { damage: 3.3, armor: 2.0, maxHp: 0.5, crit: 230, critMult: 48, attackSpeed: 62, moveSpeed: 38, lifesteal: 260, pickupRadius: 4, potionHeal: 20 };

function addStat(stats, key, value) {
  if (key === 'damage' || key === 'armor' || key === 'maxHp') value = Math.max(1, Math.round(value));
  else if (key === 'crit' || key === 'lifesteal') value = Math.round(value * 1000) / 1000;
  else value = Math.round(value * 100) / 100;
  stats[key] = Math.round(((stats[key] || 0) + value) * 1000) / 1000;
}

const EXTRA_POOL = {
  weapon: [
    { key: 'crit', min: 0.03, max: 0.065 },
    { key: 'critMult', min: 0.12, max: 0.26 },
    { key: 'attackSpeed', min: 0.07, max: 0.15 },
    { key: 'lifesteal', min: 0.012, max: 0.022 },
  ],
  armor: [
    { key: 'maxHp', min: 14, max: 32 },
    { key: 'moveSpeed', min: 0.07, max: 0.13 },
    { key: 'damage', min: 1, max: 4 },
    { key: 'crit', min: 0.03, max: 0.055 },
    { key: 'armor', min: 2, max: 5 },
  ],
  trinket: [
    { key: 'damage', min: 2, max: 6 },
    { key: 'maxHp', min: 12, max: 26 },
    { key: 'armor', min: 2, max: 5 },
    { key: 'critMult', min: 0.12, max: 0.24 },
    { key: 'attackSpeed', min: 0.06, max: 0.12 },
  ],
};

export function itemStatLine(key, value) {
  const pct = (v) => `${Math.round(v * 100)}%`;
  const signed = (v, suffix = '') => (v >= 0 ? '+' : '') + v + suffix;
  switch (key) {
    case 'damage': return `Daño ${signed(Math.round(value))}`;
    case 'armor': return `Armadura ${signed(Math.round(value))}`;
    case 'maxHp': return `Vida ${signed(Math.round(value))}`;
    case 'crit': return `Crítico ${signed(Math.round(value * 100))}%`;
    case 'critMult': return `Daño crít. ${signed(Math.round(value * 100))}%`;
    case 'attackSpeed': return `Vel. ataque ${signed(Math.round(value * 100))}%`;
    case 'moveSpeed': return `Vel. movimiento ${signed(Math.round(value * 100))}%`;
    case 'lifesteal': return `Robo de vida ${pct(value)}`;
    case 'pickupRadius': return `Recogida ${signed(Math.round(value * 100))}%`;
    case 'potionHeal': return `Curación ${signed(Math.round(value * 100))}%`;
    default: return `${key} ${signed(value)}`;
  }
}

export function itemSummary(item) {
  return Object.entries(item.stats).map(([k, v]) => itemStatLine(k, v)).join(' · ');
}

export function generateItem(rng, floorIdx, opts = {}) {
  let rarityKey = opts.rarity;
  if (!rarityKey) {
    const roll = rng() + (opts.luck || 0);
    if (roll > 0.93) rarityKey = 'rare';
    else if (roll > 0.65) rarityKey = 'magic';
    else rarityKey = 'common';
  }
  let rarity = RARITIES[rarityKey];
  const slot = opts.slot || pick(rng, SLOTS);
  const tier = floorIdx + 1;
  const stats = {};
  const variance = rand(rng, 0.9, 1.12);
  const used = new Set();

  if (slot === 'weapon') {
    addStat(stats, 'damage', (4.5 + floorIdx * 3.2) * rarity.mult * variance);
    used.add('damage');
  } else if (slot === 'armor') {
    addStat(stats, 'armor', (5.5 + floorIdx * 3.1) * rarity.mult * variance);
    used.add('armor');
    if (rarityKey !== 'common') addStat(stats, 'maxHp', (12 + floorIdx * 7) * rarity.mult * rand(rng, 0.7, 1.05));
    used.add('maxHp');
  } else {
    const mains = ['crit', 'lifesteal', 'attackSpeed', 'moveSpeed', 'damage'];
    const main = pick(rng, mains);
    if (main === 'crit') addStat(stats, 'crit', rand(rng, 0.045, 0.075) * rarity.mult * variance);
    else if (main === 'lifesteal') addStat(stats, 'lifesteal', rand(rng, 0.018, 0.03) * rarity.mult * variance);
    else if (main === 'attackSpeed') addStat(stats, 'attackSpeed', rand(rng, 0.07, 0.12) * rarity.mult * variance);
    else if (main === 'moveSpeed') addStat(stats, 'moveSpeed', rand(rng, 0.09, 0.14) * rarity.mult * variance);
    else addStat(stats, 'damage', (3 + floorIdx * 2.4) * rarity.mult * variance);
    used.add(main);
  }

  const extras = rarity.extras;
  const pool = EXTRA_POOL[slot].filter(p => !used.has(p.key));
  for (let i = 0; i < extras && pool.length; i++) {
    const idx = randInt(rng, 0, pool.length - 1);
    const p = pool.splice(idx, 1)[0];
    let val = rand(rng, p.min, p.max) * (1 + floorIdx * 0.26) * (0.85 + rarity.mult * 0.12);
    if (p.key === 'crit' || p.key === 'lifesteal' || p.key === 'critMult' || p.key === 'attackSpeed' || p.key === 'moveSpeed') {
      // Los extras porcentuales no escalan tanto con la planta.
      val = rand(rng, p.min, p.max) * rarity.mult;
    }
    addStat(stats, p.key, val);
    used.add(p.key);
  }

  const base = pick(rng, BASES[slot]);
  const baseCap = base.charAt(0).toUpperCase() + base.slice(1);
  let name = baseCap;
  if (rarityKey === 'magic') name = `${baseCap} ${pick(rng, MAGIC_SUFFIX)}`;
  else if (rarityKey === 'rare') name = `${name} ${pick(rng, SUFFIX[slot])}`;

  let score = 0;
  for (const [k, v] of Object.entries(stats)) score += (SCORE_W[k] || 1) * v;
  score *= 1 + floorIdx * 0.08;
  return { slot, name, rarity: rarityKey, rarityLabel: rarity.label, color: rarity.color, stats, score: Math.round(score * 10) / 10, icon: slot, floor: floorIdx, tier };
}
