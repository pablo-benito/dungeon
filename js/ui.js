// DOM interface: HUD, notifications, banners, modal screens and upgrade selection.
import { FLOOR_COUNT } from './dungeon.js';
const $ = (id) => document.getElementById(id);

export class UI {
  constructor() {
    this.el = {
      hud: $('hud'), title: $('screen-title'), pause: $('screen-pause'), levelup: $('screen-levelup'),
      defeat: $('screen-defeat'), victory: $('screen-victory'), fade: $('fade'),
      hpFill: $('hud-hp-fill'), hpText: $('hud-hp-text'), xpFill: $('hud-xp-fill'), xpText: $('hud-xp-text'),
      level: $('hud-level'), dmg: $('hud-dmg'), arm: $('hud-arm'), crit: $('hud-crit'), aspd: $('hud-aspd'),
      floorLabel: $('hud-floor-label'), floorName: $('hud-floor-name'), objective: $('hud-objective'),
      coins: $('hud-coins'), potions: $('hud-potions'), seed: $('hud-seed'),
      bossBar: $('boss-bar'), bossFill: $('boss-fill'), bossName: $('boss-name'), bossPhase: $('boss-phase'),
      cdAttack: $('cd-attack'), cdDash: $('cd-dash'), cdDashText: $('cd-dash-text'), cdPotion: $('cd-potion'),
      slotPotion: $('slot-potion'), slotPotionCount: $('slot-potion-count'), slotDash: $('slot-dash'),
      toasts: $('toasts'), banner: $('banner'), bannerKicker: $('banner-kicker'), bannerTitle: $('banner-title'),
      prompt: $('prompt'), promptText: $('prompt-text'),
      upgradeCards: $('upgrade-cards'), levelupTitle: $('levelup-title'),
      pauseStats: $('pause-stats'), defeatStats: $('defeat-stats'), defeatText: $('defeat-text'),
      victoryStats: $('victory-stats'), victoryLoot: $('victory-loot'),
      seedInput: $('seed-input'), muteHud: $('btn-mute'), muteTitle: $('btn-mute-title'),
      btnPlay: $('btn-play'), btnSeed: $('btn-seed'), btnResume: $('btn-resume'), btnPauseRestart: $('btn-pause-restart'),
      btnPauseMenu: $('btn-pause-menu'), btnRetry: $('btn-retry'), btnDefeatMenu: $('btn-defeat-menu'),
      btnAgain: $('btn-again'), btnVictoryMenu: $('btn-victory-menu'), btnPause: $('btn-pause'),
      touchPotion: $('touch-potion'), touchPotionCount: $('touch-potion-count'),
      touchDash: $('touch-dash'), touchDashCd: $('touch-dash-cd'), touchInteract: $('touch-interact'),
    };
    this.cache = new Map();
    this.screens = ['title', 'pause', 'levelup', 'defeat', 'victory'];
    this.bannerTimer = null;
    this.toastTimer = null;
    this.promptValue = '';
    this.cb = {};
    this._bind();
  }

  _bind() {
    const click = (el, fn) => { if (el) el.addEventListener('click', (e) => { e.preventDefault(); if (el.blur) el.blur(); fn(); }); };
    click(this.el.btnPlay, () => this.cb.play && this.cb.play(this.getSeed()));
    click(this.el.btnSeed, () => { this.el.seedInput.value = this.cb.randomSeed ? this.cb.randomSeed() : 'VALDROS-01'; });
    click(this.el.btnResume, () => this.cb.resume && this.cb.resume());
    click(this.el.btnPauseRestart, () => this.cb.restart && this.cb.restart());
    click(this.el.btnPauseMenu, () => this.cb.menu && this.cb.menu());
    click(this.el.btnRetry, () => this.cb.retry && this.cb.retry());
    click(this.el.btnDefeatMenu, () => this.cb.menu && this.cb.menu());
    click(this.el.btnAgain, () => this.cb.again && this.cb.again());
    click(this.el.btnVictoryMenu, () => this.cb.menu && this.cb.menu());
    click(this.el.btnPause, () => this.cb.togglePause && this.cb.togglePause());
    click(this.el.muteHud, () => this.cb.toggleMute && this.cb.toggleMute());
    click(this.el.muteTitle, () => this.cb.toggleMute && this.cb.toggleMute());
    if (this.el.seedInput) {
      this.el.seedInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); this.cb.play && this.cb.play(this.getSeed()); }
      });
    }
    if (this.el.upgradeCards) {
      this.el.upgradeCards.addEventListener('click', (e) => {
        const card = e.target.closest('.upgrade-card');
        if (card) this.cb.upgrade && this.cb.upgrade(Number(card.dataset.index));
      });
    }
  }

  bind(cb) { this.cb = cb; }

  getSeed() {
    const v = (this.el.seedInput.value || '').trim().toUpperCase().replace(/\s+/g, '-').slice(0, 24);
    this.el.seedInput.value = v;
    return v || 'VALDROS-01';
  }

  setMuted(muted) {
    this.el.muteHud.classList.toggle('muted', muted);
    this.el.muteHud.setAttribute('aria-label', muted ? 'Enable audio' : 'Mute audio');
    this.el.muteHud.title = muted ? 'Enable audio (M)' : 'Mute (M)';
    this.el.muteTitle.textContent = muted ? 'Audio: muted' : 'Audio: on';
  }

  setHudVisible(v) { this.el.hud.classList.toggle('hidden', !v); }

  showScreen(name) {
    if (name && name !== 'title') this._captureBackdrop();
    for (const s of this.screens) {
      const el = this.el[s];
      if (el) el.classList.toggle('hidden', s !== name);
    }
  }

  // Modal backdrop: shrinks the last canvas frame into a blurred thumbnail that CSS stretches
  // to fill the screen. It plays the role of `backdrop-filter: blur()` without having to
  // re-blur the canvas on every frame of the modal animations.
  _captureBackdrop() {
    const src = $('game');
    if (!src || !src.width || !src.height) return;
    const w = 64, h = Math.max(1, Math.round(w * src.height / src.width));
    let bg = this._bgCanvas;
    if (!bg) bg = this._bgCanvas = document.createElement('canvas');
    bg.width = w; bg.height = h;
    const ctx = bg.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.filter = 'blur(1.4px)';
    ctx.drawImage(src, 0, 0, w, h);
    document.documentElement.style.setProperty('--modal-bg', `url("${bg.toDataURL('image/jpeg', 0.8)}")`);
  }
  showTitle() { this.showScreen('title'); this.setHudVisible(false); this.setPrompt(null); this.hideBoss(); this.clearToasts(); }
  hideScreens() { this.showScreen(null); }
  showHud() { this.hideScreens(); this.setHudVisible(true); }

  fade(on) { this.el.fade.classList.toggle('show', !!on); }

  // ---------- HUD ----------
  _set(key, el, value, prop = 'textContent') {
    if (!el) return;
    if (this.cache.get(key) === value) return;
    this.cache.set(key, value);
    if (prop === 'html') el.innerHTML = value; else if (prop === 'width') el.style.width = value; else if (prop === 'transform') el.style.transform = value; else el.textContent = value;
  }
  _class(key, el, cls, on) {
    if (!el) return;
    const k = key + ':' + cls;
    if (this.cache.get(k) === on) return;
    this.cache.set(k, on);
    el.classList.toggle(cls, on);
  }

  setupForRun(game) {
    this.cache.clear();
    const h = game.hero;
    this.el.seed.textContent = `SEED ${game.seed}`;
    this.showHud();
    this.hideBoss();
    this.setPrompt(null);
  }

  updateHud(game) {
    const h = game.hero, s = h.stats, cfg = game.floorCfg;
    const hpR = Math.max(0, Math.min(1, h.hp / s.maxHp));
    this._set('hpW', this.el.hpFill, (hpR * 100).toFixed(1) + '%', 'width');
    this._set('hpT', this.el.hpText, `${Math.ceil(Math.max(0, h.hp))} / ${Math.round(s.maxHp)}`);
    this._set('xpW', this.el.xpFill, Math.min(100, (h.xp / h.xpNext) * 100).toFixed(1) + '%', 'width');
    this._set('xpT', this.el.xpText, `${Math.floor(h.xp)} / ${h.xpNext} XP`);
    this._set('lvl', this.el.level, `Lv. ${h.level}`);
    this._set('dmg', this.el.dmg, `${Math.round(s.damage)}`);
    this._set('arm', this.el.arm, `${Math.round(s.armor)}`);
    this._set('crit', this.el.crit, `${Math.round(s.crit * 100)}%`);
    this._set('aspd', this.el.aspd, `${s.attackSpeed.toFixed(1)}/s`);
    this._set('floorL', this.el.floorLabel, `FLOOR ${cfg.roman} · ${cfg.num}/${FLOOR_COUNT}`);
    this._set('floorN', this.el.floorName, cfg.name);
    this._set('coins', this.el.coins, `${h.coins}`);
    this._set('potions', this.el.potions, `${h.potions}/${s.maxPotions}`);
    this._set('seed', this.el.seed, `SEED ${game.seed}`);
    this._set('obj', this.el.objective, game.objective || '');

    // Slots and cooldowns.
    const dashR = s.dashCooldown > 0 ? Math.max(0, Math.min(1, h.dashCd / s.dashCooldown)) : 0;
    this._set('cdDash', this.el.cdDash, `scaleY(${dashR.toFixed(3)})`, 'transform');
    this._set('cdDashT', this.el.cdDashText, h.dashCd > 0.05 ? h.dashCd.toFixed(1) : '');
    const atkR = h.attackCd > 0 ? Math.max(0, Math.min(1, h.attackCd / Math.max(0.1, 1 / s.attackSpeed))) : 0;
    this._set('cdAtk', this.el.cdAttack, `scaleY(${(atkR * 0.55).toFixed(3)})`, 'transform');
    const potR = h.potionCd > 0 ? Math.min(1, h.potionCd / 0.45) : 0;
    this._set('cdPot', this.el.cdPotion, `scaleY(${potR.toFixed(3)})`, 'transform');
    this._set('potCount', this.el.slotPotionCount, `${h.potions}`);
    this._class('potEmpty', this.el.slotPotion, 'empty', h.potions <= 0);
    this._class('dashReady', this.el.slotDash, 'ready-flash', !!(game.flags && game.flags.dashReadyFlash > 0));
    // Touch buttons mirror the action bar cooldowns.
    this._set('touchPotCount', this.el.touchPotionCount, `${h.potions}`);
    this._class('touchPotEmpty', this.el.touchPotion, 'empty', h.potions <= 0);
    this._set('touchDashCd', this.el.touchDashCd, h.dashCd > 0.05 ? h.dashCd.toFixed(1) : '');
    this._class('touchDashCooling', this.el.touchDash, 'cooling', h.dashCd > 0.05);
    this._class('touchDashReady', this.el.touchDash, 'ready-flash', !!(game.flags && game.flags.dashReadyFlash > 0));

    // Boss bar.
    const boss = game.boss;
    const showBoss = !!(boss && boss.alive && boss.alerted && boss.state !== 'dead' && game.state !== 'menu');
    this._class('bossVis', this.el.bossBar, 'hidden', !showBoss);
    if (showBoss) {
      this._set('bossW', this.el.bossFill, Math.max(0, (boss.hp / boss.maxHp) * 100).toFixed(1) + '%', 'width');
      this._set('bossName', this.el.bossName, boss.enraged ? `${boss.name} — ENRAGED!` : boss.name);
      this._set('bossPhase', this.el.bossPhase, boss.enraged ? 'Final Fury' : boss.phaseLabel);
    }
  }

  setObjective(text) { this._set('obj', this.el.objective, text || ''); }
  hideBoss() { this._class('bossVis', this.el.bossBar, 'hidden', true); }
  flashSlot(id) {
    const targets = [$(id)];
    if (id === 'slot-dash') targets.push(this.el.touchDash);
    if (id === 'slot-potion') targets.push(this.el.touchPotion);
    for (const el of targets) {
      if (!el) continue;
      el.classList.remove('ready-flash'); void el.offsetWidth; el.classList.add('ready-flash');
      setTimeout(() => el.classList.remove('ready-flash'), 340);
    }
  }

  // ---------- Notifications ----------
  toast(html, type = 'info', duration = 3200) {
    if (!this.el.toasts) return;
    while (this.el.toasts.children.length >= 4) this.el.toasts.firstElementChild.remove();
    const div = document.createElement('div');
    div.className = `toast ${type}`;
    div.innerHTML = html;
    this.el.toasts.appendChild(div);
    setTimeout(() => { div.classList.add('out'); setTimeout(() => div.remove(), 360); }, duration);
  }
  clearToasts() { if (this.el.toasts) this.el.toasts.innerHTML = ''; }

  banner(kicker, title, duration = 2600) {
    const b = this.el.banner;
    this.el.bannerKicker.textContent = kicker;
    this.el.bannerTitle.textContent = title;
    b.classList.remove('hidden', 'out');
    void b.offsetWidth;
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => { b.classList.add('out'); setTimeout(() => b.classList.add('hidden'), 500); }, duration);
  }

  setPrompt(text) {
    const t = text || '';
    if (t === this.promptValue) return;
    this.promptValue = t;
    if (t) { this.el.promptText.textContent = t; this.el.prompt.classList.remove('hidden'); }
    else this.el.prompt.classList.add('hidden');
    this._class('touchPrompt', this.el.touchInteract, 'prompt-active', !!t);
  }

  // ---------- Screens ----------
  _stats(el, items) {
    el.innerHTML = items.map(it => `<div class="stat-box ${it.cls || ''}"><span class="stat-label">${it.label}</span><span class="stat-value">${it.value}</span></div>`).join('');
  }

  showPause(stats) {
    this._stats(this.el.pauseStats, stats);
    this.showScreen('pause');
  }

  showLevelUp(level, choices, hero) {
    this.el.levelupTitle.textContent = `Level ${level}: choose a blessing`;
    this.el.upgradeCards.innerHTML = choices.map((u, i) => {
      const cur = hero.upgrades[u.id] || 0;
      let pips = '';
      for (let k = 0; k < u.maxStacks; k++) pips += `<span class="pip ${k < cur ? 'on' : ''}"></span>`;
      return `<button class="upgrade-card" type="button" data-index="${i}" style="--accent:${u.color}">
        <div class="upgrade-top"><span class="upgrade-icon">${u.icon}</span><span class="upgrade-key">${i + 1}</span></div>
        <div class="upgrade-name">${u.name}</div>
        <div class="upgrade-desc">${u.desc}</div>
        <div class="upgrade-stacks"><span>Rank</span>${pips}<span>${cur}/${u.maxStacks}</span></div>
      </button>`;
    }).join('');
    this.showScreen('levelup');
  }

  showDefeat(stats, text) {
    this._stats(this.el.defeatStats, stats);
    if (text) this.el.defeatText.textContent = text;
    this.showScreen('defeat');
  }

  showVictory(stats, lootHtml) {
    this._stats(this.el.victoryStats, stats);
    this.el.victoryLoot.innerHTML = lootHtml;
    this.showScreen('victory');
  }
}
