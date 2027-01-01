#!/usr/bin/env python3
"""Full smoke test for Crypt of Shadows.

Plays through a real run with keyboard and mouse input (CDP) and checks:
error-free loading, title, start, WASD/arrow movement, dash, combat with a real
click, loot, potion, chest, altar (blessing and trap), pause, mute, descent through
six floors with E, boss alert and patterns, final fury, victory, defeat and modal buttons.

Usage:
    python3 tools/tests/smoke.py                 # starts its own server and headless Chrome
    python3 tools/tests/smoke.py --no-shots      # no screenshots
    python3 tools/tests/smoke.py --url http://127.0.0.1:8000/index.html --cdp-port 9222

Requirements: python3, the `websockets` package and Chrome/Chromium (CHROME
variable to point to a specific binary). Exits with code 0 if everything passes.
"""
import argparse
import asyncio
import pathlib
import sys
import time
import traceback

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from cdp import CDP, start_server, launch_chrome, stop_chrome  # noqa: E402

ROOT = HERE.parents[1]
DEFAULT_SHOTS = HERE / 'shots'
SEED = 'VALDROS-01'


class Smoke:
    def __init__(self, cdp, shots_dir):
        self.c = cdp
        self.shots_dir = shots_dir
        self.results = []
        self.t0 = time.monotonic()

    def check(self, name, ok, detail=''):
        ok = bool(ok)
        self.results.append((ok, name, detail))
        mark = 'OK   ' if ok else 'FAIL'
        extra = f' — {detail}' if detail not in ('', None) else ''
        print(f'  [{mark}] {name}{extra}', flush=True)
        return ok

    def section(self, title):
        print(f'\n== {title}', flush=True)

    async def shot(self, name):
        if self.shots_dir is None:
            return None
        path = self.shots_dir / f'{name}.png'
        await self.c.screenshot(str(path))
        return path

    async def click_el(self, el_id):
        r = await self.c.eval("""(() => {
          const el = document.getElementById('%s');
          if (!el) return null;
          const b = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width, h: b.height,
                   visible: cs.display !== 'none' && cs.visibility !== 'hidden' && b.width > 0 && b.height > 0 };
        })()""" % el_id)
        if not r or not r['visible']:
            raise AssertionError(f'Element #{el_id} is not visible: {r}')
        await self.c.click(r['x'], r['y'])
        return r


async def visible(s, el_id):
    """True if the element exists and is visible (display/visibility and size)."""
    return await s.c.eval("""(() => {
      const el = document.getElementById('%s');
      if (!el) return false;
      const b = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return cs.display !== 'none' && cs.visibility !== 'hidden' && b.width > 0 && b.height > 0;
    })()""" % el_id)


async def settle_levelups(c, max_rounds=4):
    """If the level-up modal opens, picks the first blessing with the 1 key."""
    picks = []
    for _ in range(max_rounds):
        await asyncio.sleep(0.5)
        state = await c.eval("window.__game.state")
        if state != 'levelup':
            return picks, state
        names = await c.eval("window.__game.levelChoices.map(c => c.name)")
        picks.append(names[0] if names else '?')
        await c.key_down('Digit1', '1')
        await asyncio.sleep(0.05)
        await c.key_up('Digit1', '1')
    await asyncio.sleep(0.5)
    return picks, await c.eval("window.__game.state")


# -------------------------------------------------------------------- steps

async def step_load_title(s):
    c = s.c
    await c.navigate(s.url, wait=0.3)
    await c.wait_for("window.__game && window.__game.state === 'menu'", timeout=12, desc='title loaded')
    await asyncio.sleep(0.9)
    # Normalise the saved mute state from previous runs so the M key can be tested.
    await c.eval("(() => { const g = window.__game; if (g.audio.muted) g.toggleMute(); return 1; })()")
    info = await c.eval("""(() => {
      const g = window.__game;
      const res = performance.getEntriesByType('resource');
      return {
        state: g.state,
        seed: document.getElementById('seed-input').value,
        resources: res.map(r => r.name.split('/').pop()),
        failed: res.filter(r => r.responseStatus >= 400).map(r => r.name),
        playVisible: document.getElementById('btn-play').getBoundingClientRect().width > 0,
        hudHidden: document.getElementById('hud').classList.contains('hidden'),
        title: (document.querySelector('#screen-title h1') || {}).innerText || '',
      };
    })()""")
    s.check('Load: menu state', info['state'] == 'menu')
    s.check('Load: local modules with no HTTP errors', len(info['resources']) >= 15 and not info['failed'],
            f"{len(info['resources'])} resources" + (f", failures: {info['failed']}" if info['failed'] else ''))
    s.check('Title visible with default seed', info['playVisible'] and 'CRYPT' in info['title'].upper() and info['seed'] == SEED,
            f"seed {info['seed']}")
    s.check('HUD hidden on the title screen', info['hudHidden'])
    await s.shot('01-title')


async def step_start(s):
    c = s.c
    await s.click_el('btn-play')
    await c.wait_for("window.__game.state === 'playing'", timeout=6, desc='run started')
    try:
        await c.wait_for("window.__game.audio.ctx && window.__game.audio.ctx.state === 'running'", timeout=2.5)
    except TimeoutError:
        pass
    await asyncio.sleep(0.3)
    info = await c.eval("""(() => {
      const g = window.__game, h = g.hero;
      return { state: g.state, seed: g.seed, floor: g.floorIdx, enemies: g.enemies.length,
               hp: h.hp, maxHp: h.stats.maxHp, hudHidden: document.getElementById('hud').classList.contains('hidden'),
               titleHidden: document.getElementById('screen-title').classList.contains('hidden'),
               ctx: g.audio.ctx ? g.audio.ctx.state : null, scene: g.audio.scene, muted: g.audio.muted };
    })()""")
    s.check('Start with a real click: playing state', info['state'] == 'playing')
    s.check('Seed and starting floor', info['seed'] == SEED and info['floor'] == 0, f"{info['seed']} / floor {info['floor'] + 1}")
    s.check('Enemies generated and hero at full health', info['enemies'] >= 8 and info['hp'] == info['maxHp'],
            f"{info['enemies']} enemies, {info['hp']:.0f} HP")
    s.check('HUD visible and title hidden', not info['hudHidden'] and info['titleHidden'])
    s.check('Audio enabled after the first click', info['ctx'] == 'running' and info['scene'] == 'explore' and not info['muted'],
            f"AudioContext: {info['ctx']}, scene: {info['scene']}")
    await asyncio.sleep(0.6)
    await s.shot('02-play')


async def step_movement(s):
    c = s.c

    async def leg(code, key, secs=0.24):
        p0 = await c.eval("[window.__game.hero.x, window.__game.hero.y]")
        await c.key_down(code, key)
        await asyncio.sleep(secs)
        await c.key_up(code, key)
        await asyncio.sleep(0.05)
        p1 = await c.eval("[window.__game.hero.x, window.__game.hero.y]")
        return p1[0] - p0[0], p1[1] - p0[1]

    dx, dy = await leg('KeyW', 'w')
    s.check('W movement (up-left on screen)', dx < -0.3 and dy < -0.3, f"Δ=({dx:+.2f}, {dy:+.2f})")
    dx, dy = await leg('KeyS', 's')
    s.check('S movement (down-right on screen)', dx > 0.3 and dy > 0.3, f"Δ=({dx:+.2f}, {dy:+.2f})")
    dx, dy = await leg('KeyA', 'a')
    s.check('A movement (down-left on screen)', dx < -0.3 and dy > 0.3, f"Δ=({dx:+.2f}, {dy:+.2f})")
    dx, dy = await leg('KeyD', 'd')
    s.check('D movement (up-right on screen)', dx > 0.3 and dy < -0.3, f"Δ=({dx:+.2f}, {dy:+.2f})")
    dx, dy = await leg('ArrowRight', 'ArrowRight')
    s.check('Arrow-key movement (→)', dx > 0.3 and dy < -0.3, f"Δ=({dx:+.2f}, {dy:+.2f})")


async def step_dash(s):
    c = s.c
    await c.eval("(() => { const h = window.__game.hero; h.dashCd = 0; h.invuln = 0; h.dashInvuln = 0; return 1; })()")
    p0 = await c.eval("[window.__game.hero.x, window.__game.hero.y]")
    await c.key_down('KeyD', 'd')
    await asyncio.sleep(0.04)
    await c.key_down('Space', ' ')
    await asyncio.sleep(0.05)
    await c.key_up('Space', ' ')
    d = await c.eval("""(() => { const h = window.__game.hero;
      return { dashT: +h.dashT.toFixed(2), dashCd: +h.dashCd.toFixed(2), invuln: +h.invuln.toFixed(2), dashInvuln: +h.dashInvuln.toFixed(2) }; })()""")
    await asyncio.sleep(0.3)
    await c.key_up('KeyD', 'd')
    await asyncio.sleep(0.05)
    p1 = await c.eval("[window.__game.hero.x, window.__game.hero.y]")
    dist = ((p1[0] - p0[0]) ** 2 + (p1[1] - p0[1]) ** 2) ** 0.5
    s.check('Dash (Space): displacement and invulnerability', dist > 1.4 and d['invuln'] > 0.1 and d['dashCd'] > 1.0,
            f"travelled {dist:.2f} tiles, invulnerable {d['invuln']} s, cooldown {d['dashCd']} s")
    await c.eval("(() => { window.__game.hero.invuln = 1e9; return 1; })()")


async def step_combat(s):
    c = s.c
    # Return to the centre of the spawn room (away from walls after the dash) and let the camera settle.
    await c.eval("""(() => { const g = window.__game, h = g.hero, sp = g.dungeon.spawn;
      h.x = sp.x; h.y = sp.y; h.invuln = 1e9; h.attackCd = 0; h.swingT = 0; return 1; })()""")
    await asyncio.sleep(0.9)
    pre = await c.eval("""(() => { const h = window.__game.hero, g = window.__game;
      return { kills: h.kills, level: h.level, coins: h.coins, potions: h.potions, items: Object.values(h.equipment).filter(Boolean).length, drops: g.pickups.length }; })()""")
    kills0 = pre['kills']
    hit = False
    info = None
    for attempt in range(4):
        info = await c.eval("""(() => {
          const g = window.__game, h = g.hero, d = g.dungeon;
          const e = window.__tgt || (window.__tgt = g.enemies.find(en => en.alive));
          if (!e || !e.alive) return { dead: true };
          // Look for a free floor spot with line of sight around the hero.
          const offs = [[1.1, 0.1], [0.78, 0.78], [0.1, 1.1], [-0.78, 0.78], [-1.1, -0.1], [-0.78, -0.78], [-0.1, -1.1], [0.78, -0.78]];
          let spot = null;
          for (const [ox, oy] of offs) {
            const ex = h.x + ox, ey = h.y + oy;
            const tx = Math.floor(ex), ty = Math.floor(ey), mx = Math.floor((ex + h.x) / 2), my = Math.floor((ey + h.y) / 2);
            if (d.tiles[ty * d.width + tx] === 1 && d.tiles[my * d.width + mx] === 1 && !g.blocked(ex, ey, e.radius)) { spot = [ex, ey]; break; }
          }
          if (!spot) return { dead: false, error: 'no free spot next to the hero' };
          e.x = spot[0]; e.y = spot[1]; e.kx = 0; e.ky = 0;
          e.roomId = 0; e.alerted = true; e.state = 'chase'; e.attackCd = 99; e.speed = 0;
          e.hp = Math.min(e.hp, 20); e.maxHp = 20;
          const rect = document.getElementById('game').getBoundingClientRect();
          const sx = rect.width / 2 - g.cam.x + (e.x - e.y) * 32;
          const sy = rect.height / 2 - g.cam.y + (e.x + e.y) * 16 - 14;
          return { dead: false, x: sx, y: sy, type: e.type, hp: e.hp,
                   top: (document.elementFromPoint(sx, sy) || {}).id };
        })()""")
        if info.get('error'):
            break
        if info['dead']:
            hit = True
            break
        await c.mouse_move(info['x'], info['y'])
        await asyncio.sleep(0.22)
        await c.mouse_down(info['x'], info['y'])
        await asyncio.sleep(0.05)
        await c.mouse_up(info['x'], info['y'])
        await asyncio.sleep(0.9)
        state = await c.eval("(() => { const g = window.__game, e = window.__tgt; return { alive: e.alive, hp: e.hp, kills: g.hero.kills }; })()")
        if not state['alive'] or state['kills'] > kills0:
            hit = True
            break
    after = await c.eval("""(() => { const g = window.__game, h = g.hero;
      return { kills: h.kills, xp: h.xp, level: h.level, drops: g.pickups.length, coins: h.coins, potions: h.potions,
               items: Object.values(h.equipment).filter(Boolean).length, target: window.__tgt ? window.__tgt.type : null }; })()""")
    target = (info or {}).get('type', after['target'])
    s.check('Combat with a real click: enemy slain', hit and after['kills'] > kills0, f"target {target}, kills {after['kills']}")
    looted = after['coins'] > pre['coins'] or after['potions'] > pre['potions'] or after['items'] > pre['items'] or after['drops'] > pre['drops']
    s.check('Reward: XP and loot', (after['xp'] > 0 or after['level'] > pre['level']) and looted,
            f"XP {after['xp']:.0f}, level {after['level']}, coins {pre['coins']} → {after['coins']}, {after['drops']} items on the ground")
    await s.shot('03-combat')
    # Collect the remaining loot by moving it next to the hero (pickup magnet).
    await c.eval("""(() => { const g = window.__game, h = g.hero;
      for (const p of g.pickups) { p.x = h.x + (Math.random() - 0.5) * 0.25; p.y = h.y + (Math.random() - 0.5) * 0.25; p.age = 2; p.vz = 0; }
      return g.pickups.length; })()""")
    await asyncio.sleep(0.8)
    got = await c.eval("""(() => { const g = window.__game, h = g.hero;
      return { coins: h.coins, potions: h.potions, left: g.pickups.length, items: Object.values(h.equipment).filter(Boolean).length }; })()""")
    collected = got['coins'] > pre['coins'] or got['potions'] > pre['potions'] or got['items'] > pre['items']
    s.check('Loot pickup (coins and items)', collected and got['left'] == 0,
            f"coins {pre['coins']} → {got['coins']}, equipped items {got['items']} (before {pre['items']}), {got['left']} left on the ground")


async def step_potion(s):
    c = s.c
    await c.eval("(() => { const h = window.__game.hero; h.hp = 40; h.potions = 2; h.potionCd = 0; return 1; })()")
    await c.key_down('KeyQ', 'q')
    await asyncio.sleep(0.05)
    await c.key_up('KeyQ', 'q')
    await asyncio.sleep(0.3)
    p = await c.eval("(() => { const h = window.__game.hero; return { hp: +h.hp.toFixed(1), potions: h.potions }; })()")
    s.check('Potion with Q: heals and consumes a charge', p['hp'] > 40 and p['potions'] == 1, f"health 40 → {p['hp']:.0f}, potions {p['potions']}")


async def step_chest(s):
    c = s.c
    await c.eval("""(() => { const g = window.__game, h = g.hero, ch = g.dungeon.chests[0];
      h.x = ch.x + 0.6; h.y = ch.y + 0.3; h.invuln = 1e9; return 1; })()""")
    try:
        await c.wait_for("document.getElementById('prompt-text').textContent === 'Open chest'", timeout=2.5)
        prompt = True
    except TimeoutError:
        prompt = False
    s.check('Near a chest the «Open chest» prompt appears', prompt)
    await asyncio.sleep(0.3)
    before = await c.eval("""(() => { const g = window.__game, h = g.hero;
      return { coins: h.coins, potions: h.potions, items: Object.values(h.equipment).filter(Boolean).length, pickups: g.pickups.length }; })()""")
    await c.key_down('KeyE', 'e')
    await asyncio.sleep(0.05)
    await c.key_up('KeyE', 'e')
    await asyncio.sleep(0.35)
    dropped = await c.eval("window.__game.pickups.length")
    await s.shot('04-chest')
    await asyncio.sleep(0.6)  # let the magnet pick up whatever applies
    info = await c.eval("""(() => { const g = window.__game, ch = g.dungeon.chests[0], h = g.hero;
      return { opened: ch.opened, chests: g.runStats.chests, item: g.pickups.some(p => p.kind === 'item') || Object.values(h.equipment).some(Boolean),
               pickups: g.pickups.length, dropped: %d, coins: h.coins, potions: h.potions,
               toasts: document.querySelectorAll('#toasts .toast').length }; })()""" % dropped)
    gained = info['pickups'] > 0 or info['dropped'] > 0 or info['coins'] > before['coins'] or info['potions'] > before['potions']
    s.check('Chest opened with E: guaranteed item and coins', info['opened'] and info['chests'] == 1 and info['item'] and gained,
            f"{max(info['dropped'], info['pickups'])} items dropped, coins {before['coins']} → {info['coins']}, item: {info['item']}")


async def step_altar(s):
    c = s.c
    info = await c.eval("""(() => {
      const g = window.__game, d = g.dungeon, h = g.hero;
      const a = d.props.find(p => p.type === 'altar' && !p.used);
      if (!a) return { none: true };
      window.__altar = a;
      const room = d.rooms[a.roomId];
      const dx = Math.sign(room.cx - a.x) || 0.7, dy = Math.sign(room.cy - a.y) || 0.7;
      h.x = a.x + dx * 0.75; h.y = a.y + dy * 0.75;
      h.invuln = 1e9; h.dashInvuln = 0; h.dead = false;
      h.hp = Math.round(h.stats.maxHp * 0.4);
      a.used = false; a.outcome = 'heal';
      return { hp: h.hp, maxHp: h.stats.maxHp };
    })()""")
    if info.get('none'):
        s.check('Altar interaction (heal and trap)', False, 'no altar generated on the first floor')
        return
    try:
        await c.wait_for("document.getElementById('prompt-text').textContent === 'Use altar'", timeout=2.5)
        prompt = True
    except TimeoutError:
        prompt = False
    s.check('Near an altar the «Use altar» prompt appears', prompt)

    # Blessing outcome.
    await c.key_down('KeyE', 'e')
    await asyncio.sleep(0.05)
    await c.key_up('KeyE', 'e')
    await asyncio.sleep(0.35)
    heal = await c.eval("""(() => { const g = window.__game, h = g.hero, a = window.__altar;
      return { hp: +h.hp.toFixed(1), maxHp: h.stats.maxHp, used: a.used, promptHidden: document.getElementById('prompt').classList.contains('hidden') }; })()""")
    s.check('Altar blessing with E: heals, consumes the altar and hides the prompt',
            heal['hp'] > info['hp'] and heal['used'] and heal['promptHidden'],
            f"health {info['hp']} → {heal['hp']:.0f}/{heal['maxHp']}, used: {heal['used']}")
    await s.shot('04b-altar')

    # Trap outcome on the same altar (reset and force the result).
    await c.eval("""(() => { const g = window.__game, h = g.hero, a = window.__altar;
      a.used = false; a.outcome = 'trap';
      h.hp = h.stats.maxHp; h.invuln = 0; h.dashInvuln = 0; return 1; })()""")
    await c.key_down('KeyE', 'e')
    await asyncio.sleep(0.05)
    await c.key_up('KeyE', 'e')
    await asyncio.sleep(0.35)
    trap = await c.eval("""(() => { const g = window.__game, h = g.hero, a = window.__altar;
      h.invuln = 1e9;
      return { hp: +h.hp.toFixed(1), maxHp: h.stats.maxHp, used: a.used, state: g.state,
               toasts: document.getElementById('toasts').innerText }; })()""")
    s.check('Altar trap: damages the hero, consumes the altar and warns',
            trap['hp'] < trap['maxHp'] and trap['used'] and trap['state'] == 'playing' and 'trap' in trap['toasts'].lower(),
            f"health {trap['maxHp']} → {trap['hp']:.0f}, state: {trap['state']}")
    # A spent altar cannot be triggered again.
    before = trap['hp']
    await c.eval("(() => { const g = window.__game, h = g.hero; h.hp = 50; h.invuln = 1e9; return 1; })()")
    await c.key_down('KeyE', 'e')
    await asyncio.sleep(0.05)
    await c.key_up('KeyE', 'e')
    await asyncio.sleep(0.25)
    again = await c.eval("window.__game.hero.hp")
    s.check('Spent altar cannot be used again', abs(again - 50) < 0.01, f"health {before:.0f} → reset 50 → {again:.0f}")
    await c.eval("(() => { const g = window.__game, h = g.hero; h.hp = h.stats.maxHp; h.invuln = 1e9; return 1; })()")


async def step_pause_mute(s):
    c = s.c
    await c.key('Escape', 'Escape')
    await asyncio.sleep(0.35)
    paused = await c.eval("window.__game.state")
    pause_visible = await visible(s, 'screen-pause')
    await c.key('Escape', 'Escape')
    await asyncio.sleep(0.35)
    resumed = await c.eval("window.__game.state")
    s.check('Pause and resume with Escape', paused == 'paused' and pause_visible and resumed == 'playing', f"{paused} → {resumed}")

    await c.key_down('KeyM', 'm')
    await asyncio.sleep(0.05)
    await c.key_up('KeyM', 'm')
    await asyncio.sleep(0.2)
    m1 = await c.eval("(() => ({ muted: window.__game.audio.muted, cls: document.getElementById('btn-mute').className }))()")
    await c.key_down('KeyM', 'm')
    await asyncio.sleep(0.05)
    await c.key_up('KeyM', 'm')
    await asyncio.sleep(0.2)
    m2 = await c.eval("(() => ({ muted: window.__game.audio.muted, cls: document.getElementById('btn-mute').className }))()")
    s.check('Mute / unmute audio with M', m1['muted'] and 'muted' in m1['cls'] and not m2['muted'], f"{m1['muted']} → {m2['muted']}")


async def descend(s, floor):
    """Clears the stairs room on floor `floor` and descends with a real E key."""
    c = s.c
    info = await c.eval("""(() => {
      const g = window.__game, d = g.dungeon, h = g.hero, st = d.stairs, room = d.rooms[st.roomId];
      h.invuln = 1e9;
      let px = room.cx, py = room.cy;
      for (let rad = 0; rad < 5; rad++) {
        let ok = false;
        for (let oy = -rad; oy <= rad && !ok; oy++) for (let ox = -rad; ox <= rad; ox++) {
          const tx = Math.floor(room.cx) + ox, ty = Math.floor(room.cy) + oy;
          if (d.tiles[ty * d.width + tx] === 1 && !g.blocked(tx + 0.5, ty + 0.5, 0.4)) { px = tx + 0.5; py = ty + 0.5; ok = true; break; }
        }
        if (ok) break;
      }
      h.x = px; h.y = py;
      return { room: room.id, kind: st.kind, enemies: g.enemies.filter(e => e.alive && e.roomId === room.id).length,
               already: !!room.cleared };
    })()""")
    await asyncio.sleep(0.8)
    # Clear the room (speeds up combat by skipping damage, but uses the game's real death path).
    await c.eval("""(() => { const g = window.__game, d = g.dungeon, room = d.rooms[d.stairs.roomId];
      for (const e of g.enemies) { if (e.alive && e.roomId === room.id) { e.hp = 0; g.hitEnemy(e, 1, 0); } }
      return 1; })()""")
    picks, state = await settle_levelups(c)
    if picks:
        s.check(f'Floor {floor + 1}: level-up resolved with the 1 key', state == 'playing', f"upgrade: {picks[0]}")
    try:
        await c.wait_for("window.__game.dungeon.stairs.active === true", timeout=3)
        active = True
    except TimeoutError:
        active = False
    s.check(f'Floor {floor + 1}: stairs activated after clearing the room', active, f"{info['enemies']} enemies in the room")
    await c.eval("""(() => { const g = window.__game, h = g.hero, st = g.dungeon.stairs;
      h.x = st.x + 0.9; h.y = st.y + 0.2; h.invuln = 1e9; return 1; })()""")
    await asyncio.sleep(0.35)
    prompt = await c.eval("document.getElementById('prompt-text').textContent")
    s.check(f'Floor {floor + 1}: descent prompt', prompt.startswith('Descend to Floor'), prompt)
    await c.key_down('KeyE', 'e')
    await asyncio.sleep(0.05)
    await c.key_up('KeyE', 'e')
    await asyncio.sleep(0.25)
    trans = await c.eval("(() => ({ state: window.__game.state, phase: window.__game.transition && window.__game.transition.phase }))()")
    s.check(f'Floor {floor + 1}: E starts the transition', trans['state'] == 'transition', f"phase {trans['phase']}")
    await c.wait_for("(() => { const g = window.__game; return g.state === 'playing' && g.floorIdx === %d; })()" % (floor + 1),
                     timeout=8, desc=f'arrival on floor {floor + 2}')
    await asyncio.sleep(0.3)
    return await c.eval("""(() => { const g = window.__game, d = g.dungeon, h = g.hero;
      return { floor: g.floorIdx, label: document.getElementById('hud-floor-label').textContent,
               name: document.getElementById('hud-floor-name').textContent, enemies: g.enemies.length,
               boss: !!d.boss, stairsKind: d.stairs.kind, objective: g.objective,
               hx: +h.x.toFixed(1), hy: +h.y.toFixed(1) }; })()""")


async def step_descent(s):
    intermediate = [
        (1, 'II', 'The Drowned Galleries'),
        (2, 'III', 'The Fungal Warrens'),
        (3, 'IV', 'The Ember Forges'),
        (4, 'V', 'The Frozen Reliquary'),
    ]
    for floor_idx, roman, name in intermediate:
        a = await descend(s, floor_idx - 1)
        s.check(f'Arrival on floor {floor_idx + 1} ({name})',
                a['floor'] == floor_idx and a['label'].startswith(f'FLOOR {roman}') and '/6' in a['label'] and
                a['name'] == name and a['enemies'] >= 8 and not a['boss'] and a['stairsKind'] == 'stairs',
                f"{a['label']} · {a['name']}, {a['enemies']} enemies")
        if floor_idx == 1:
            await asyncio.sleep(0.5)
            await s.shot('05-floor2')
    b = await descend(s, 4)
    s.check('Arrival on floor VI (The Throne of Bones) with boss', b['floor'] == 5 and b['label'].startswith('FLOOR VI') and '/6' in b['label'] and b['name'] == 'The Throne of Bones' and b['boss'] and b['stairsKind'] == 'portal' and 'Morgrath' in b['objective'],
            f"{b['label']} · {b['name']}, {b['enemies']} enemies, boss: {b['boss']}")


async def step_boss(s):
    c = s.c
    await c.eval("""(() => {
      const g = window.__game, d = g.dungeon, h = g.hero, room = d.rooms[g.boss.roomId];
      h.invuln = 1e9;
      let px = room.cx, py = room.cy;
      for (let rad = 0; rad < 6; rad++) {
        let ok = false;
        for (let oy = -rad; oy <= rad && !ok; oy++) for (let ox = -rad; ox <= rad; ox++) {
          const tx = Math.floor(room.cx) + ox, ty = Math.floor(room.cy) + oy;
          if (d.tiles[ty * d.width + tx] === 1 && !g.blocked(tx + 0.5, ty + 0.5, 0.4)) { px = tx + 0.5; py = ty + 0.5; ok = true; break; }
        }
        if (ok) break;
      }
      h.x = px; h.y = py;
      return 1;
    })()""")
    await c.wait_for("window.__game.boss && window.__game.boss.alerted === true", timeout=5, desc='boss alert')
    await asyncio.sleep(0.5)
    alert = await c.eval("""(() => { const g = window.__game, b = g.boss, el = document.getElementById('boss-bar');
      const r = el.getBoundingClientRect();
      return { alerted: b.alerted, hp: b.hp, maxHp: b.maxHp, scene: g.audio.scene, barVisible: !el.classList.contains('hidden') && r.width > 0,
               name: document.getElementById('boss-name').textContent, objective: g.objective }; })()""")
    s.check('Boss: alert on entering the room, health bar and boss music',
            alert['alerted'] and alert['barVisible'] and alert['scene'] == 'boss' and 'Morgrath' in alert['objective'] and 'Morgrath' in alert['name'],
            f"{alert['name']} ({alert['hp']}/{alert['maxHp']} HP)")

    # Observe real attack patterns (fan, cleave or summon).
    kinds = []
    shot_taken = False
    deadline = time.monotonic() + 14
    while time.monotonic() < deadline:
        st = await c.eval("""(() => { const g = window.__game, b = g.boss;
          return { st: b.state, kind: b.attackKind, enr: b.enraged, proj: g.projectiles.length,
                   minions: g.enemies.filter(e => e.alive && e !== b && e.roomId === b.roomId).length }; })()""")
        if st['st'] == 'attack' and st['kind']:
            if st['kind'] not in kinds:
                kinds.append(st['kind'])
            if not shot_taken:
                await s.shot('06-boss')
                shot_taken = True
            if len(kinds) >= 2:
                break
        await asyncio.sleep(0.06)
    s.check('Boss: executes at least 2 different attack patterns', len(kinds) >= 2, ', '.join(kinds) or 'none')

    # Final Fury below 35 % health.
    await c.eval("(() => { const b = window.__game.boss; b.hp = Math.max(1, Math.floor(b.maxHp * 0.25)); return b.hp; })()")
    try:
        await c.wait_for("window.__game.boss.enraged === true", timeout=5)
        enraged = True
    except TimeoutError:
        enraged = False
    s.check('Boss: enrages below 35 % health', enraged and await c.eval("window.__game.boss.enraged === true"))
    await asyncio.sleep(0.4)

    # Boss death and victory taking priority over the level-up.
    t_kill = time.monotonic()
    kill = await c.eval("""(() => { const g = window.__game, b = g.boss;
      b.hp = 1; g.hitEnemy(b, 1, 0);
      return { alive: b.alive, victoryT: +g.victoryT.toFixed(2), state: g.state,
               othersAlive: g.enemies.filter(e => e !== b && e.alive).length, projectiles: g.projectiles.length }; })()""")
    await c.wait_for("window.__game.state === 'victory'", timeout=7, desc='victory screen')
    elapsed = time.monotonic() - t_kill
    s.check('Boss: minions and projectiles vanish on death', not kill['alive'] and kill['othersAlive'] == 0 and kill['projectiles'] == 0 and kill['victoryT'] > 2.0,
            f"initial victoryT {kill['victoryT']} s")
    s.check('Victory after the countdown (not stuck in level-ups)', 1.8 < elapsed < 6.5, f"{elapsed:.2f} s real")
    await asyncio.sleep(0.6)
    vic = await c.eval("""(() => { const el = document.getElementById('screen-victory');
      return { visible: !el.classList.contains('hidden') && el.getBoundingClientRect().width > 0,
               state: window.__game.state,
               stats: document.getElementById('victory-stats').innerText.replace(/\\n+/g, ' | '),
               loot: document.getElementById('victory-loot').innerText.replace(/\\n+/g, ' | ') }; })()""")
    s.check('Victory screen with stats and loot summary',
            vic['visible'] and vic['state'] == 'victory' and 'TIME' in vic['stats'] and 'SEED' in vic['stats'] and 'Final gear' in vic['loot'],
            vic['stats'][:70] + '…')
    await s.shot('07-victory')
    return vic


async def step_end_screens(s):
    c = s.c
    # --- Victory → «Descend again»
    seed_before = await c.eval("window.__game.seed")
    await s.click_el('btn-again')
    await c.wait_for("window.__game.state === 'playing' && window.__game.floorIdx === 0", timeout=5, desc='new run after victory')
    await asyncio.sleep(0.3)
    again = await c.eval("""(() => { const g = window.__game, h = g.hero;
      return { seed: g.seed, hp: h.hp, maxHp: h.stats.maxHp, kills: h.kills, victoryHidden: document.getElementById('screen-victory').classList.contains('hidden') }; })()""")
    s.check('«Descend again» button: new run with another seed', again['seed'] != seed_before and again['kills'] == 0 and again['hp'] == again['maxHp'] and again['victoryHidden'],
            f"{seed_before} → {again['seed']}")

    # --- Pause with the HUD button → «Return to title»
    await s.click_el('btn-pause')
    await c.wait_for("window.__game.state === 'paused'", timeout=3, desc='pause with the HUD button')
    await asyncio.sleep(0.3)
    await s.click_el('btn-pause-menu')
    await c.wait_for("window.__game.state === 'menu'", timeout=4, desc='return to title from pause')
    await asyncio.sleep(0.6)
    menu = await c.eval("""(() => ({ titleVisible: !document.getElementById('screen-title').classList.contains('hidden'),
      hudHidden: document.getElementById('hud').classList.contains('hidden'),
      pauseHidden: document.getElementById('screen-pause').classList.contains('hidden'),
      playW: document.getElementById('btn-play').getBoundingClientRect().width }))()""")
    s.check('Pause → «Return to title»: title visible and HUD hidden', menu['titleVisible'] and menu['hudHidden'] and menu['pauseHidden'] and menu['playW'] > 0)

    # --- Defeat → «Retry» → Defeat → «Return to title»
    await s.click_el('btn-play')
    await c.wait_for("window.__game.state === 'playing'", timeout=5, desc='run after returning to title')
    await asyncio.sleep(0.4)
    await c.eval("""(() => { const g = window.__game, h = g.hero; h.invuln = 0; h.dashInvuln = 0; g.damageHero(99999, h.x + 1, h.y); return 1; })()""")
    await c.wait_for("window.__game.state === 'dead'", timeout=3, desc='defeat screen')
    await asyncio.sleep(0.5)
    defeat = await c.eval("""(() => ({ visible: !document.getElementById('screen-defeat').classList.contains('hidden'),
      text: document.getElementById('defeat-text').textContent,
      stats: document.getElementById('defeat-stats').innerText.replace(/\\n+/g, ' | ') }))()""")
    s.check('Defeat screen with text and stats', defeat['visible'] and len(defeat['text']) > 20 and 'SEED' in defeat['stats'], defeat['text'][:60] + '…')
    await s.shot('08-defeat')
    await s.click_el('btn-retry')
    await c.wait_for("window.__game.state === 'playing' && window.__game.floorIdx === 0", timeout=5, desc='retry')
    await asyncio.sleep(0.3)
    retry = await c.eval("""(() => { const g = window.__game, h = g.hero;
      return { seed: g.seed, hp: h.hp, maxHp: h.stats.maxHp, kills: h.kills, defeatHidden: document.getElementById('screen-defeat').classList.contains('hidden') }; })()""")
    s.check('«Retry» button: same seed, hero restored', retry['seed'] == again['seed'] and retry['kills'] == 0 and retry['hp'] == retry['maxHp'] and retry['defeatHidden'], f"seed {retry['seed']}")
    await c.eval("""(() => { const g = window.__game, h = g.hero; h.invuln = 0; h.dashInvuln = 0; g.damageHero(99999, h.x + 1, h.y); return 1; })()""")
    await c.wait_for("window.__game.state === 'dead'", timeout=3, desc='second defeat')
    await asyncio.sleep(0.4)
    await s.click_el('btn-defeat-menu')
    await c.wait_for("window.__game.state === 'menu'", timeout=4, desc='title from defeat')
    await asyncio.sleep(0.6)
    back = await c.eval("""(() => ({ titleVisible: !document.getElementById('screen-title').classList.contains('hidden'),
      hudHidden: document.getElementById('hud').classList.contains('hidden'),
      defeatHidden: document.getElementById('screen-defeat').classList.contains('hidden') }))()""")
    s.check('Defeat → «Return to title»', back['titleVisible'] and back['hudHidden'] and back['defeatHidden'])
    await s.shot('09-menu')


# -------------------------------------------------------------------- main

async def run(s):
    s.section('Loading and title')
    await step_load_title(s)
    s.section('Starting a run')
    await step_start(s)
    s.section('Movement and dash')
    await step_movement(s)
    await step_dash(s)
    s.section('Combat, loot, potion and chest')
    await step_combat(s)
    await step_potion(s)
    await step_chest(s)
    s.section('Altars')
    await step_altar(s)
    s.section('Pause and audio')
    await step_pause_mute(s)
    s.section('Floor descent with E')
    await step_descent(s)
    s.section('Final boss and victory')
    await step_boss(s)
    s.section('Victory and defeat screens')
    await step_end_screens(s)


def parse_args(argv):
    ap = argparse.ArgumentParser(description='Smoke test for Crypt of Shadows (headless Chrome + CDP).')
    ap.add_argument('--url', help='Full game URL if you already have a server running (e.g. http://127.0.0.1:8000/index.html)')
    ap.add_argument('--cdp-port', type=int, help='Port of an already open Chrome with --remote-debugging-port (e.g. 9222)')
    ap.add_argument('--shots', help='Folder for screenshots (default tools/tests/shots)')
    ap.add_argument('--no-shots', action='store_true', help='Do not save screenshots')
    return ap.parse_args(argv)


async def amain(argv):
    args = parse_args(argv)
    httpd = None
    chrome = None
    profile = None
    c = None
    try:
        if args.url:
            url = args.url
        else:
            httpd, port = start_server(ROOT)
            url = f'http://127.0.0.1:{port}/index.html'
        print(f'Game: {url}', flush=True)
        if args.cdp_port:
            cdp_port = args.cdp_port
            print(f'Chrome: reusing CDP on port {cdp_port}', flush=True)
        else:
            chrome, cdp_port, profile = launch_chrome()
            print(f'Chrome: own headless instance (CDP {cdp_port})', flush=True)
        c = CDP(port=cdp_port)
        await c.connect()
        shots_dir = None
        if not args.no_shots:
            shots_dir = pathlib.Path(args.shots) if args.shots else DEFAULT_SHOTS
            shots_dir.mkdir(parents=True, exist_ok=True)
        s = Smoke(c, shots_dir)
        s.url = url

        crashed = None
        try:
            await run(s)
        except Exception as err:  # a script failure must not hide the results already collected
            crashed = err
            traceback.print_exc()

        s.section('Browser console')
        errors = c.take_errors()
        warnings = c.take_warnings()
        s.check('No errors in the browser console', not errors, '; '.join(f'{k}: {t}' for k, t in errors[:4]))
        if warnings:
            print(f'  (console warnings, non-blocking: {len(warnings)})', flush=True)
            for k, t in warnings[:3]:
                print(f'    - {k}: {t[:160]}', flush=True)

        failed = [name for ok, name, _ in s.results if not ok]
        total = len(s.results)
        print(f'\nSummary: {total - len(failed)}/{total} checks passed in {time.monotonic() - s.t0:.1f} s', flush=True)
        if shots_dir is not None:
            print(f'Screenshots: {shots_dir}', flush=True)
        if crashed is not None:
            print(f'Unexpected script failure: {crashed}', flush=True)
            return 2
        if failed:
            print('Failed checks:', flush=True)
            for name in failed:
                print(f'  - {name}', flush=True)
            return 1
        return 0
    finally:
        if c is not None:
            try:
                await c.close()
            except Exception:
                pass
        if chrome is not None:
            stop_chrome(chrome, profile)
        if httpd is not None:
            httpd.shutdown()


def main():
    sys.exit(asyncio.run(amain(sys.argv[1:])))


if __name__ == '__main__':
    main()
