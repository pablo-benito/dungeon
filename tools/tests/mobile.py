#!/usr/bin/env python3
"""Mobile touch-control test for Crypt of Shadows (headless Chrome + CDP).

Emulates a touch phone (landscape 844x390 and portrait 390x844 / 360x640) and
checks the layout and real touch controls: twin sticks, auto-aim attack, dash,
potion, interact, pause/resume, level-up card tap and the mobile HUD/title.

Usage:
    python3 tools/tests/mobile.py              # starts its own server and Chrome
    python3 tools/tests/mobile.py --no-shots   # no screenshots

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


class MobileTest:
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
            return
        await self.c.screenshot(str(self.shots_dir / f'mobile-{name}.png'))

    async def center(self, sel):
        return await self.c.eval("""(() => {
          const el = document.querySelector('%s');
          if (!el) return null;
          const b = el.getBoundingClientRect();
          return [b.x + b.width / 2, b.y + b.height / 2, b.top, b.bottom, b.width, b.height];
        })()""" % sel)

    async def tap_sel(self, sel, hold=0.05):
        r = await self.center(sel)
        if not r or r[4] <= 0 or r[5] <= 0:
            raise AssertionError(f'Element {sel} is not visible')
        if r[2] < 0 or r[3] > await self.c.eval('window.innerHeight') + 1:
            raise AssertionError(f'Element {sel} is outside the viewport: {r}')
        await self.c.tap(r[0], r[1], hold=hold)
        await asyncio.sleep(0.08)


async def step_title(s):
    c = s.c
    await c.set_mobile(844, 390)
    await c.navigate(s.url, wait=0.4)
    await c.wait_for("window.__game && window.__game.state === 'menu'", timeout=12)
    await asyncio.sleep(0.6)
    info = await c.eval("""(() => {
      const q = s => getComputedStyle(document.querySelector(s)).display;
      const grid = document.querySelector('.title-grid').getBoundingClientRect();
      return { touchMode: window.__game.input.touchMode, body: document.body.classList.contains('touch-mode'),
               ctrlTouch: q('.controls-touch'), ctrlDesktop: q('.controls-desktop'),
               scrollW: document.getElementById('screen-title').scrollWidth,
               clientW: document.getElementById('screen-title').clientWidth,
               play: document.getElementById('btn-play').getBoundingClientRect().toJSON(),
               vh: innerHeight };
    })()""")
    s.check('Title: touch mode detected on a phone', info['touchMode'] and info['body'])
    s.check('Title: touch instructions instead of keyboard ones',
            info['ctrlTouch'] == 'flex' and info['ctrlDesktop'] == 'none',
            f"touch={info['ctrlTouch']}, desktop={info['ctrlDesktop']}")
    s.check('Title: no horizontal overflow and play button on screen',
            info['scrollW'] <= info['clientW'] and info['play']['bottom'] <= info['vh'],
            f"scrollW {info['scrollW']}/{info['clientW']}")
    await s.shot('01-title-landscape')


async def step_start_and_layout(s):
    c = s.c
    await s.tap_sel('#btn-play')
    await c.wait_for("window.__game.state === 'playing'", timeout=6)
    await asyncio.sleep(0.45)
    info = await c.eval("""(() => {
      const g = window.__game;
      const q = s => { const el = document.querySelector(s); if (!el) return null; const b = el.getBoundingClientRect();
        return { x: b.x, y: b.y, w: b.width, h: b.height, r: b.right, b: b.bottom }; };
      const overlaps = (a, b) => a && b && a.x < b.r && a.r > b.x && a.y < b.b && a.b > b.y;
      const tl = q('.hud-topleft'), tc = q('.hud-topcenter'), tr = q('.hud-topright');
      const buttons = ['#touch-dash', '#touch-potion', '#touch-interact'].map(q);
      const sticks = ['#touch-move-stick .touch-stick-base', '#touch-aim-stick .touch-stick-base'].map(q);
      const all = [...buttons, ...sticks];
      const w = innerWidth, h = innerHeight;
      const onScreen = all.every(b => b.x >= 0 && b.y >= 0 && b.r <= w && b.b <= h && b.w >= 40 && b.h >= 40);
      let btnOverlap = false, stickOverlap = false, hudOverlap = false;
      for (const b of buttons) for (const s2 of sticks) if (overlaps(b, s2)) btnOverlap = true;
      if (overlaps(sticks[0], sticks[1])) stickOverlap = true;
      for (const b of buttons) for (const hb of [tl, tc, tr]) if (overlaps(b, hb)) hudOverlap = true;
      return { state: g.state, seed: g.seed, touchMode: g.input.touchMode,
               tcDisplay: getComputedStyle(document.getElementById('touch-controls')).display,
               actionBar: getComputedStyle(document.querySelector('.action-bar')).display,
               overlapsHudPanels: overlaps(tl, tc) || overlaps(tl, tr) || overlaps(tc, tr),
               onScreen, btnOverlap, stickOverlap, hudOverlap,
               sizes: all.map(b => [Math.round(b.w), Math.round(b.h)]) };
    })()""")
    s.check('Start with a real tap: playing', info['state'] == 'playing' and info['seed'] == SEED)
    s.check('Touch controls visible, keyboard action bar hidden',
            info['touchMode'] and info['tcDisplay'] == 'block' and info['actionBar'] == 'none',
            f"controls={info['tcDisplay']}, action bar={info['actionBar']}")
    s.check('Landscape HUD: top panels do not overlap', not info['overlapsHudPanels'])
    s.check('Landscape layout: sticks and buttons on screen and clear of HUD',
            info['onScreen'] and not info['btnOverlap'] and not info['stickOverlap'] and not info['hudOverlap'],
            f"sizes {info['sizes']}")
    await s.shot('02-game-landscape')


async def step_sticks(s):
    c = s.c
    await c.eval("""(() => { const g = window.__game, h = g.hero, d = g.dungeon;
      h.x = d.spawn.x; h.y = d.spawn.y; h.invuln = 1e9; h.attackCd = 0; return 1; })()""")
    await asyncio.sleep(0.35)

    # Move stick: drag right from anywhere in the left zone.
    p0 = await c.eval("[window.__game.hero.x, window.__game.hero.y]")
    await c.touch_start((110, 300))
    await c.touch_move((160, 300))
    await asyncio.sleep(0.06)
    state = await c.eval("""(() => ({ moveX: window.__game.input.touch.moveX, moveY: window.__game.input.touch.moveY,
      active: document.getElementById('touch-move-stick').classList.contains('active') }))()""")
    await asyncio.sleep(0.4)
    await s.shot('03-move-stick')
    await c.touch_end()
    await asyncio.sleep(0.1)
    p1 = await c.eval("[window.__game.hero.x, window.__game.hero.y]")
    released = await c.eval("({...window.__game.input.touch})")
    dx, dy = p1[0] - p0[0], p1[1] - p0[1]
    s.check('Left stick moves the hero in the dragged screen direction',
            state['active'] and state['moveX'] > 0.9 and abs(state['moveY']) < 0.05 and dx > 0.5 and dy < -0.5,
            f"vector ({state['moveX']:.2f},{state['moveY']:.2f}), Δ=({dx:+.2f},{dy:+.2f})")
    s.check('Releasing the stick stops movement', not released['aiming'] and released['moveX'] == 0 and released['moveY'] == 0)

    # Put a weak enemy next to the hero for the combat tests.
    placed = await c.eval("""(() => { const g = window.__game, h = g.hero, d = g.dungeon;
      const e = window.__e || (window.__e = g.enemies.find(en => en.alive && !en.isBoss));
      if (!e) return false;
      const offs = [[0.9, 0.9], [1.1, 0.1], [0.1, 1.1], [-0.8, 0.8], [-1.1, -0.1], [-0.8, -0.8], [-0.1, -1.1], [0.8, -0.8]];
      let spot = null;
      for (const [ox, oy] of offs) {
        const x = h.x + ox, y = h.y + oy;
        if (d.tiles[Math.floor(y) * d.width + Math.floor(x)] === 1 && !g.blocked(x, y, e.radius)) { spot = [x, y]; break; }
      }
      if (!spot) return false;
      e.x = spot[0]; e.y = spot[1]; e.kx = 0; e.ky = 0; e.roomId = 0; e.alerted = true;
      e.state = 'chase'; e.attackCd = 99; e.speed = 0; e.hp = 60; e.maxHp = 60; e.alive = true;
      window.__e0 = [e.x, e.y];
      return true; })()""")
    if not placed:
        s.check('Test enemy placed next to the hero', False)
        return

    # Dual touch: move with the left thumb while aiming & attacking with the right thumb.
    p0 = await c.eval("[window.__game.hero.x, window.__game.hero.y]")
    hp0 = await c.eval('window.__e.hp')
    ax, ay = await c.eval("""(() => { const b = document.querySelector('#touch-aim-stick .touch-stick-base').getBoundingClientRect();
      return [b.x + b.width / 2, b.y + b.height / 2]; })()""")
    await c.touch_start((110, 300), (ax, ay))
    await c.touch_move((155, 300), (ax - 50, ay))
    await asyncio.sleep(0.06)
    dual = await c.eval("""(() => { const t = window.__game.input.touch;
      return { moveX: t.moveX, aiming: t.aiming, attack: t.attack,
               moveActive: document.getElementById('touch-move-stick').classList.contains('active'),
               aimActive: document.getElementById('touch-aim-stick').classList.contains('active') }; })()""")
    await asyncio.sleep(0.5)
    await s.shot('04-aim-stick')
    dual_after = await c.eval("""(() => { const g = window.__game, h = g.hero, e = window.__e;
      return { x: h.x, y: h.y, enemyHp: e.hp, kills: h.kills, state: g.state }; })()""")
    await c.touch_end()
    await asyncio.sleep(0.1)
    s.check('Dual touch: move and aim/attack sticks work at the same time',
            dual['moveActive'] and dual['aimActive'] and dual['aiming'] and dual['attack'] and dual['moveX'] > 0.9 and dual_after['x'] != p0[0])
    s.check('Aim stick attacks the enemy while held', dual_after['enemyHp'] < hp0 or dual_after['kills'] > 0,
            f"enemy HP {hp0} → {dual_after['enemyHp']}")

    # Quick tap on the aim zone: auto-targets the nearest alerted enemy.
    await c.eval("""(() => { const g = window.__game, h = g.hero, e = window.__e;
      h.x = g.dungeon.spawn.x; h.y = g.dungeon.spawn.y; h.attackCd = 0; h.swingT = 0; h.swingHit = true; h.invuln = 1e9;
      e.alive = true; e.hp = 40; e.maxHp = 40; e.state = 'chase'; e.alerted = true; e.speed = 0; e.attackCd = 99;
      e.x = h.x + 0.8; e.y = h.y + 0.8; e.kx = 0; e.ky = 0; e.roomId = 0; return 1; })()""")
    await asyncio.sleep(0.25)
    hp0 = await c.eval('window.__e.hp')
    await c.tap(ax, ay, hold=0.02)
    await asyncio.sleep(0.55)
    tap_res = await c.eval("""(() => { const g = window.__game, e = window.__e, h = g.hero;
      return { enemyHp: e.hp, kills: h.kills, state: g.state }; })()""")
    if tap_res['state'] == 'levelup':
        await c.eval("window.__game.chooseUpgrade(0)")
        await asyncio.sleep(0.2)
    s.check('Quick tap on right zone auto-aims and strikes the nearest enemy',
            tap_res['enemyHp'] < hp0 or tap_res['kills'] > 0, f"enemy HP {hp0} → {tap_res['enemyHp']}")


async def step_buttons(s):
    c = s.c
    # Dash button.
    await c.eval("""(() => { const h = window.__game.hero; h.dashCd = 0; h.dashT = 0; h.invuln = 0; h.dashInvuln = 0; return 1; })()""")
    await c.touch_start((110, 300))
    await c.touch_move((70, 300))
    await asyncio.sleep(0.08)
    dash_btn = await s.center('#touch-dash')
    await c.touch('touchStart', [(70, 300), (dash_btn[0], dash_btn[1])])
    await asyncio.sleep(0.06)
    await c.touch_end()
    await asyncio.sleep(0.1)
    dash = await c.eval("""(() => { const h = window.__game.hero;
      return { dashCd: h.dashCd, dashT: h.dashT, invuln: h.invuln, dir: [h.dashDirX, h.dashDirY] }; })()""")
    s.check('Dash button: dashes in the movement-stick direction with invulnerability',
            dash['dashCd'] > 1.0 and (dash['dashT'] > 0 or dash['invuln'] > 0) and dash['dir'][0] < -0.5,
            f"cooldown {dash['dashCd']:.2f} s, dir ({dash['dir'][0]:.2f},{dash['dir'][1]:.2f})")

    # Potion button.
    await c.eval("(() => { const h = window.__game.hero; h.hp = 40; h.potions = 2; h.potionCd = 0; h.invuln = 1e9; return 1; })()")
    await s.tap_sel('#touch-potion')
    await asyncio.sleep(0.25)
    pot = await c.eval("(() => { const h = window.__game.hero; return { hp: h.hp, potions: h.potions }; })()")
    s.check('Potion button: heals and consumes a charge', pot['hp'] > 40 and pot['potions'] == 1,
            f"HP 40 → {pot['hp']:.0f}, potions {pot['potions']}")

    # Use button near a chest.
    await c.eval("""(() => { const g = window.__game, h = g.hero, ch = g.dungeon.chests[0];
      h.x = ch.x + 0.6; h.y = ch.y + 0.3; h.invuln = 1e9; return 1; })()""")
    await asyncio.sleep(0.35)
    prompt = await c.eval("(() => ({ text: document.getElementById('prompt-text').textContent, hidden: document.getElementById('prompt').classList.contains('hidden'), active: document.getElementById('touch-interact').classList.contains('prompt-active') }))()")
    await s.shot('05-chest-prompt')
    await s.tap_sel('#touch-interact')
    await asyncio.sleep(0.35)
    chest = await c.eval("""(() => { const g = window.__game, ch = g.dungeon.chests[0], h = g.hero;
      return { opened: ch.opened, chests: g.runStats.chests, active: document.getElementById('touch-interact').classList.contains('prompt-active'),
               loot: g.pickups.length + Object.values(h.equipment).filter(Boolean).length }; })()""")
    s.check('Use button: prompt appears and interact opens the chest',
            not prompt['hidden'] and prompt['text'] == 'Open chest' and prompt['active'] and
            chest['opened'] and chest['chests'] == 1 and not chest['active'] and chest['loot'] > 0,
            f"prompt «{prompt['text']}» → opened={chest['opened']}")


async def step_modals(s):
    c = s.c
    await s.tap_sel('#btn-pause')
    await c.wait_for("window.__game.state === 'paused'", timeout=3)
    await asyncio.sleep(0.35)
    pause = await c.eval("""(() => { const g = window.__game, m = document.querySelector('#screen-pause .modal').getBoundingClientRect();
      const r = document.getElementById('btn-resume').getBoundingClientRect();
      return { state: g.state, hudMode: document.body.classList.contains('touch-mode'),
               touchControlsList: getComputedStyle(document.querySelector('.pause-controls.touch-only')).display,
               desktopControls: getComputedStyle(document.querySelector('#screen-pause .pause-controls.desktop-only')).display,
               modalFits: m.top >= 0 && m.bottom <= innerHeight, resumeVisible: r.top >= 0 && r.bottom <= innerHeight }; })()""")
    await s.shot('06-pause')
    s.check('Pause button opens the pause screen with touch instructions and visible Resume',
            pause['state'] == 'paused' and pause['touchControlsList'] == 'grid' and pause['desktopControls'] == 'none' and
            pause['modalFits'] and pause['resumeVisible'])
    await s.tap_sel('#btn-resume')
    await asyncio.sleep(0.25)
    s.check('Resume button returns to play', await c.eval("window.__game.state") == 'playing')

    # Level-up modal: tap a card.
    await c.eval("window.__game.hero.attackCd = 0; window.__game.openLevelUp()")
    await c.wait_for("window.__game.state === 'levelup'", timeout=3)
    await asyncio.sleep(0.45)
    before = await c.eval("Object.keys(window.__game.hero.upgrades).reduce((n, k) => n + window.__game.hero.upgrades[k], 0)")
    card = await s.center('.upgrade-card')
    await c.tap(card[0], card[1])
    await asyncio.sleep(0.45)
    after = await c.eval("""(() => ({ state: window.__game.state,
      ups: Object.keys(window.__game.hero.upgrades).reduce((n, k) => n + window.__game.hero.upgrades[k], 0) }))()""")
    s.check('Level-up: tapping a blessing card chooses it', after['state'] == 'playing' and after['ups'] == before + 1,
            f"upgrades {before} → {after['ups']}")


async def step_deep_floor(s):
    c = s.c
    metrics = await c.eval("""(() => {
      const g = window.__game;
      const t0 = performance.now();
      g.loadFloor(5);
      const loadMs = performance.now() - t0;
      const d = g.dungeon, cv = d.cache;
      const cacheMB = (cv.width * cv.height * 4) / (1024 * 1024);
      const heap = performance.memory ? performance.memory.usedJSHeapSize / (1024 * 1024) : null;
      return { floor: g.floorIdx, name: d.cfg.name, w: d.width, h: d.height, rooms: d.rooms.length,
               enemies: g.enemies.length, cacheMB, loadMs, heap };
    })()""")
    await asyncio.sleep(0.2)
    s.check('Final floor (72x72) loads on mobile within time and memory budget',
            metrics['floor'] == 5 and metrics['w'] == 72 and metrics['h'] == 72 and
            metrics['enemies'] > 0 and metrics['cacheMB'] <= 64 and metrics['loadMs'] < 3000,
            f"{metrics['name']}: {metrics['rooms']} rooms, {metrics['enemies']} enemies, "
            f"cache {metrics['cacheMB']:.1f} MB, load {metrics['loadMs']:.0f} ms, "
            f"JS heap {metrics['heap']:.1f} MB" if metrics['heap'] is not None else
            f"{metrics['name']}: cache {metrics['cacheMB']:.1f} MB, load {metrics['loadMs']:.0f} ms")


async def step_portrait(s):
    c = s.c
    # Landscape still playing → rotate to portrait.
    await c.set_mobile(390, 844)
    await asyncio.sleep(0.3)
    await c.eval("window.dispatchEvent(new Event('resize'))")
    await asyncio.sleep(0.4)
    layout = await c.eval("""(() => {
      const q = s => { const b = document.querySelector(s).getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, r: b.right, b: b.bottom }; };
      const overlaps = (a, b) => a.x < b.r && a.r > b.x && a.y < b.b && a.b > b.y;
      const tl = q('.hud-topleft'), tr = q('.hud-topright'), tc = q('.hud-topcenter');
      const mob = q('#touch-move-stick .touch-stick-base'), aim = q('#touch-aim-stick .touch-stick-base');
      const btns = ['#touch-dash', '#touch-potion', '#touch-interact'].map(q);
      const w = innerWidth, h = innerHeight;
      const all = [mob, aim, ...btns];
      const onScreen = all.every(b => b.x >= 0 && b.y >= 0 && b.r <= w && b.b <= h);
      let overlapsAll = false;
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (overlaps(all[i], all[j])) overlapsAll = true;
      return { hudOverlap: overlaps(tl, tr) || overlaps(tl, tc) || overlaps(tc, tr), onScreen, overlapsAll };
    })()""")
    s.check('Portrait HUD panels do not overlap and touch controls stay on screen',
            not layout['hudOverlap'] and layout['onScreen'] and not layout['overlapsAll'])
    await s.shot('07-game-portrait')

    await c.eval("window.__game.toMenu()")
    await asyncio.sleep(0.45)
    title = await c.eval("""(() => { const sc = document.getElementById('screen-title');
      const play = document.getElementById('btn-play').getBoundingClientRect();
      return { scrollW: sc.scrollWidth, clientW: sc.clientWidth, playTop: play.top, playBottom: play.bottom, vh: innerHeight }; })()""")
    await s.shot('08-title-portrait')
    s.check('Portrait title: fits horizontally and play button is visible', title['scrollW'] <= title['clientW'] and title['playTop'] >= 0 and title['playBottom'] <= title['vh'],
            f"scrollW {title['scrollW']}/{title['clientW']}, play bottom {title['playBottom']:.0f}/{title['vh']}")

    # Small portrait phone: HUD still fits without overlaps.
    await c.set_mobile(360, 640)
    await asyncio.sleep(0.25)
    await c.eval("window.dispatchEvent(new Event('resize'))")
    await asyncio.sleep(0.3)
    small = await c.eval("""(() => {
      const q = s => { const b = document.querySelector(s).getBoundingClientRect(); return { x: b.x, y: b.y, r: b.right, b: b.bottom }; };
      const ov = (a, b) => a.x < b.r && a.r > b.x && a.y < b.b && a.b > b.y;
      const tl = q('.hud-topleft'), tr = q('.hud-topright'), tc = q('.hud-topcenter');
      return { ok: !ov(tl, tr) && !ov(tl, tc) && !ov(tc, tr), scrollW: document.documentElement.scrollWidth, vw: innerWidth };
    })()""")
    s.check('Small portrait (360x640): compact HUD has no overlaps or horizontal scroll',
            small['ok'] and small['scrollW'] <= small['vw'], f"scrollW {small['scrollW']}/{small['vw']}")


async def run(s):
    s.section('Mobile title and touch detection')
    await step_title(s)
    s.section('Starting on mobile and HUD layout')
    await step_start_and_layout(s)
    s.section('Virtual sticks and aiming')
    await step_sticks(s)
    s.section('Dash, potion and interact buttons')
    await step_buttons(s)
    s.section('Pause and level-up modals')
    await step_modals(s)
    s.section('Final floor load and memory')
    await step_deep_floor(s)
    s.section('Portrait layout')
    await step_portrait(s)


def parse_args(argv):
    ap = argparse.ArgumentParser(description='Mobile touch test for Crypt of Shadows (headless Chrome + CDP).')
    ap.add_argument('--url', help='Full game URL if you already have a server running')
    ap.add_argument('--cdp-port', type=int, help='Port of an already open Chrome with remote debugging')
    ap.add_argument('--shots', help='Folder for screenshots (default tools/tests/shots)')
    ap.add_argument('--no-shots', action='store_true', help='Do not save screenshots')
    return ap.parse_args(argv)


async def amain(argv):
    args = parse_args(argv)
    httpd = chrome = profile = c = None
    try:
        if args.url:
            url = args.url
        else:
            httpd, port = start_server(ROOT)
            url = f'http://127.0.0.1:{port}/index.html'
        print(f'Game: {url}', flush=True)
        if args.cdp_port:
            cdp_port = args.cdp_port
        else:
            chrome, cdp_port, profile = launch_chrome(width=900, height=430)
        c = CDP(port=cdp_port, width=844, height=390, device_scale=2)
        await c.connect()
        shots_dir = None
        if not args.no_shots:
            shots_dir = pathlib.Path(args.shots) if args.shots else DEFAULT_SHOTS
            shots_dir.mkdir(parents=True, exist_ok=True)
        s = MobileTest(c, shots_dir)
        s.url = url
        crashed = None
        try:
            await run(s)
        except Exception as err:  # keep the checks already collected
            crashed = err
            traceback.print_exc()
        s.section('Browser console')
        errors = c.take_errors()
        s.check('No errors in the browser console', not errors, '; '.join(f'{k}: {t}' for k, t in errors[:4]))
        failed = [name for ok, name, _ in s.results if not ok]
        total = len(s.results)
        print(f'\nSummary: {total - len(failed)}/{total} checks passed in {time.monotonic() - s.t0:.1f} s', flush=True)
        if shots_dir is not None:
            print(f'Screenshots: {shots_dir}', flush=True)
            for ok, name, detail in s.results:
                if not ok:
                    print(f'  FAIL {name}: {detail}', flush=True)
        if failed or crashed:
            if crashed:
                print(f'Aborted by exception: {crashed}', flush=True)
            return 1
        return 0
    finally:
        if c is not None:
            await c.close()
        if chrome is not None:
            stop_chrome(chrome, profile)
        if httpd is not None:
            httpd.shutdown()


if __name__ == '__main__':
    try:
        sys.exit(asyncio.run(amain(sys.argv[1:])))
    except KeyboardInterrupt:
        sys.exit(130)
