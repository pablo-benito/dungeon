// Hero stats, passive upgrades and loot generation.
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
  { id: 'furia', name: 'Battle Fury', icon: '⚔', color: '#ff865c', maxStacks: 5, desc: 'Your damage increases by <b>20%</b>.', apply: (s) => { s.damage *= 1.2; } },
  { id: 'vitalidad', name: 'Lionheart', icon: '✚', color: '#ef5d6b', maxStacks: 4, desc: 'Gain <b>+28</b> max health and heal instantly.', apply: (s) => { s.maxHp += 28; } },
  { id: 'sed', name: 'Bloodthirst', icon: '❖', color: '#e06199', maxStacks: 3, desc: 'Leech <b>4%</b> of the damage dealt as health.', apply: (s) => { s.lifesteal += 0.04; } },
  { id: 'torbellino', name: 'Steel Whirlwind', icon: '✺', color: '#f0b24a', maxStacks: 4, desc: 'Your slash sweeps a <b>wider</b> arc and reaches farther (+0.16 range).', apply: (s) => { s.arc += 0.34; s.range += 0.16; } },
  { id: 'paso', name: 'Shadow Step', icon: '➤', color: '#70c8ff', maxStacks: 3, desc: 'Dash <b>22%</b> more often and travel <b>+0.5</b> farther.', apply: (s) => { s.dashCooldown *= 0.78; s.dashDistance += 0.5; } },
  { id: 'reflejos', name: 'Hunter\'s Reflexes', icon: 'ϟ', color: '#ffe066', maxStacks: 4, desc: 'You attack <b>14%</b> faster.', apply: (s) => { s.attackSpeed *= 1.14; } },
  { id: 'botas', name: 'Light Boots', icon: '♞', color: '#8fd694', maxStacks: 3, desc: 'You move <b>8%</b> faster.', apply: (s) => { s.moveSpeed *= 1.08; } },
  { id: 'colmillo', name: 'Keen Fang', icon: '✧', color: '#ffd166', maxStacks: 4, desc: 'Gain <b>+7%</b> crit chance and <b>+15%</b> crit damage.', apply: (s) => { s.crit += 0.07; s.critMult += 0.15; } },
  { id: 'acero', name: 'Tempered Steel', icon: '◈', color: '#a9b8d4', maxStacks: 4, desc: 'Gain <b>+10</b> armor, reducing damage taken.', apply: (s) => { s.armor += 10; } },
  { id: 'alquimista', name: 'Alchemist', icon: '♜', color: '#7ee0a8', maxStacks: 2, desc: 'You carry <b>+1</b> potion and your potions heal <b>8%</b> more.', apply: (s) => { s.maxPotions += 1; s.potionHeal += 0.08; } },
  { id: 'iman', name: 'Relic Magnet', icon: '◎', color: '#b79bff', maxStacks: 2, desc: 'You pull loot from <b>50%</b> farther away.', apply: (s) => { s.pickupRadius *= 1.5; } },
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
// Loot
// ============================================================
export const RARITIES = {
  common: { key: 'common', label: 'Common', color: '#cdd2dc', mult: 1.0, extras: 0, weight: 0.62 },
  magic: { key: 'magic', label: 'Magic', color: '#70b9ff', mult: 1.48, extras: 1, weight: 0.29 },
  rare: { key: 'rare', label: 'Rare', color: '#f3c25c', mult: 2.05, extras: 2, weight: 0.09 },
};

const BASES = {
  weapon: ['rusted sword', 'steel blade', 'war axe', 'bone mace', 'halberd', 'shadow rapier', 'ritual cleaver', 'ancient greatsword'],
  armor: ['leather jerkin', 'plate cuirass', 'tattered cloak', 'chainmail', 'dawn cuirass', 'shadow carapace', 'reinforced gambeson'],
  trinket: ['copper ring', 'bone amulet', 'amber talisman', 'arcane seal', 'crimson relic', 'eye of the crypt', 'obsidian charm'],
};
// Suffixes that read naturally after any weapon, armor or relic base name.
const MAGIC_SUFFIX = ['of ancient forge', 'with a shadowy aura', 'of arcane temper', 'of forgotten origin', 'with blessed runes', 'with a spectral glow'];
const SUFFIX = { weapon: ['of the Executioner', 'of the Crypt', 'of the Dawn', 'of the Shadows'], armor: ['of the Bastion', 'of the Crypt', 'of the Dawn', 'of the Shadows'], trinket: ['of the Executioner', 'of the Crypt', 'of the Dawn', 'of the Shadows'] };
const SLOTS = ['weapon', 'armor', 'trinket'];
export const SLOT_LABEL = { weapon: 'Weapon', armor: 'Armor', trinket: 'Relic' };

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
    case 'damage': return `Damage ${signed(Math.round(value))}`;
    case 'armor': return `Armor ${signed(Math.round(value))}`;
    case 'maxHp': return `Health ${signed(Math.round(value))}`;
    case 'crit': return `Crit ${signed(Math.round(value * 100))}%`;
    case 'critMult': return `Crit dmg ${signed(Math.round(value * 100))}%`;
    case 'attackSpeed': return `Attack speed ${signed(Math.round(value * 100))}%`;
    case 'moveSpeed': return `Move speed ${signed(Math.round(value * 100))}%`;
    case 'lifesteal': return `Lifesteal ${pct(value)}`;
    case 'pickupRadius': return `Pickup ${signed(Math.round(value * 100))}%`;
    case 'potionHeal': return `Healing ${signed(Math.round(value * 100))}%`;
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
      // Percentage extras do not scale as much with the floor.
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
