#!/usr/bin/env python3
"""Prueba de humo completa de Cripta de las Sombras.

Recorre una partida real con entradas de teclado y ratón (CDP) y comprueba:
carga sin errores, título, inicio, movimiento WASD/flechas, esquiva, combate con
clic real, botín, poción, cofre, pausa, silencio, descenso de planta con E,
alerta y patrones del jefe, furia final, victoria, derrota y botones modales.

Uso:
    python3 tools/tests/smoke.py                 # arranca su propio servidor y Chrome headless
    python3 tools/tests/smoke.py --no-shots      # sin capturas
    python3 tools/tests/smoke.py --url http://127.0.0.1:8000/index.html --cdp-port 9222

Requisitos: python3, el paquete `websockets` y Chrome/Chromium (variable CHROME
para indicar un binario concreto). Sale con código 0 si todo pasa.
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
        mark = 'OK   ' if ok else 'FALLO'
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
            raise AssertionError(f'El elemento #{el_id} no es visible: {r}')
        await self.c.click(r['x'], r['y'])
        return r


async def visible(s, el_id):
    """True si el elemento existe y se ve (display/visibility y tamaño)."""
    return await s.c.eval("""(() => {
      const el = document.getElementById('%s');
      if (!el) return false;
      const b = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return cs.display !== 'none' && cs.visibility !== 'hidden' && b.width > 0 && b.height > 0;
    })()""" % el_id)


async def settle_levelups(c, max_rounds=4):
    """Si se abre el modal de subida de nivel, elige la primera bendición con la tecla 1."""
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


# ------------------------------------------------------------------ pasos

async def step_load_title(s):
    c = s.c
    await c.navigate(s.url, wait=0.3)
    await c.wait_for("window.__game && window.__game.state === 'menu'", timeout=12, desc='título cargado')
    await asyncio.sleep(0.9)
    # Normaliza el silencio guardado de ejecuciones anteriores para poder probar la tecla M.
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
    s.check('Carga: estado menú', info['state'] == 'menu')
    s.check('Carga: módulos locales sin errores HTTP', len(info['resources']) >= 15 and not info['failed'],
            f"{len(info['resources'])} recursos" + (f", fallos: {info['failed']}" if info['failed'] else ''))
    s.check('Título visible con semilla por defecto', info['playVisible'] and 'CRIPTA' in info['title'].upper() and info['seed'] == SEED,
            f"semilla {info['seed']}")
    s.check('HUD oculto en el título', info['hudHidden'])
    await s.shot('01-title')


async def step_start(s):
    c = s.c
    await s.click_el('btn-play')
    await c.wait_for("window.__game.state === 'playing'", timeout=6, desc='partida iniciada')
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
    s.check('Inicio con clic real: estado jugando', info['state'] == 'playing')
    s.check('Semilla y planta inicial', info['seed'] == SEED and info['floor'] == 0, f"{info['seed']} / planta {info['floor'] + 1}")
    s.check('Enemigos generados y héroe con vida completa', info['enemies'] >= 8 and info['hp'] == info['maxHp'],
            f"{info['enemies']} enemigos, {info['hp']:.0f} PV")
    s.check('HUD visible y título oculto', not info['hudHidden'] and info['titleHidden'])
    s.check('Audio activado tras el primer clic', info['ctx'] == 'running' and info['scene'] == 'explore' and not info['muted'],
            f"AudioContext: {info['ctx']}, escena: {info['scene']}")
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
    s.check('Movimiento W (arriba-izquierda en pantalla)', dx < -0.3 and dy < -0.3, f"Δ=({dx:+.2f}, {dy:+.2f})")
    dx, dy = await leg('KeyS', 's')
    s.check('Movimiento S (abajo-derecha en pantalla)', dx > 0.3 and dy > 0.3, f"Δ=({dx:+.2f}, {dy:+.2f})")
    dx, dy = await leg('KeyA', 'a')
    s.check('Movimiento A (abajo-izquierda en pantalla)', dx < -0.3 and dy > 0.3, f"Δ=({dx:+.2f}, {dy:+.2f})")
    dx, dy = await leg('KeyD', 'd')
    s.check('Movimiento D (arriba-derecha en pantalla)', dx > 0.3 and dy < -0.3, f"Δ=({dx:+.2f}, {dy:+.2f})")
    dx, dy = await leg('ArrowRight', 'ArrowRight')
    s.check('Movimiento con flechas (→)', dx > 0.3 and dy < -0.3, f"Δ=({dx:+.2f}, {dy:+.2f})")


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
    s.check('Esquiva (Espacio): desplazamiento e invulnerabilidad', dist > 1.4 and d['invuln'] > 0.1 and d['dashCd'] > 1.0,
            f"recorrido {dist:.2f} casillas, invulnerable {d['invuln']} s, recarga {d['dashCd']} s")
    await c.eval("(() => { window.__game.hero.invuln = 1e9; return 1; })()")


async def step_combat(s):
    c = s.c
    # Vuelve al centro de la sala de aparición (lejos de muros tras la esquiva) y deja que la cámara se asiente.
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
          // Busca un hueco de suelo libre y con línea de visión alrededor del héroe.
          const offs = [[1.1, 0.1], [0.78, 0.78], [0.1, 1.1], [-0.78, 0.78], [-1.1, -0.1], [-0.78, -0.78], [-0.1, -1.1], [0.78, -0.78]];
          let spot = null;
          for (const [ox, oy] of offs) {
            const ex = h.x + ox, ey = h.y + oy;
            const tx = Math.floor(ex), ty = Math.floor(ey), mx = Math.floor((ex + h.x) / 2), my = Math.floor((ey + h.y) / 2);
            if (d.tiles[ty * d.width + tx] === 1 && d.tiles[my * d.width + mx] === 1 && !g.blocked(ex, ey, e.radius)) { spot = [ex, ey]; break; }
          }
          if (!spot) return { dead: false, error: 'sin hueco libre junto al héroe' };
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
    s.check('Combate con clic real: enemigo abatido', hit and after['kills'] > kills0, f"objetivo {target}, bajas {after['kills']}")
    looted = after['coins'] > pre['coins'] or after['potions'] > pre['potions'] or after['items'] > pre['items'] or after['drops'] > pre['drops']
    s.check('Recompensa: XP y botín', (after['xp'] > 0 or after['level'] > pre['level']) and looted,
            f"XP {after['xp']:.0f}, nivel {after['level']}, monedas {pre['coins']} → {after['coins']}, {after['drops']} objetos en el suelo")
    await s.shot('03-combat')
    # Recoger el botín restante llevándolo junto al héroe (imán de recogida).
    await c.eval("""(() => { const g = window.__game, h = g.hero;
      for (const p of g.pickups) { p.x = h.x + (Math.random() - 0.5) * 0.25; p.y = h.y + (Math.random() - 0.5) * 0.25; p.age = 2; p.vz = 0; }
      return g.pickups.length; })()""")
    await asyncio.sleep(0.8)
    got = await c.eval("""(() => { const g = window.__game, h = g.hero;
      return { coins: h.coins, potions: h.potions, left: g.pickups.length, items: Object.values(h.equipment).filter(Boolean).length }; })()""")
    collected = got['coins'] > pre['coins'] or got['potions'] > pre['potions'] or got['items'] > pre['items']
    s.check('Recogida de botín (monedas y objetos)', collected and got['left'] == 0,
            f"monedas {pre['coins']} → {got['coins']}, objetos equipados {got['items']} (antes {pre['items']}), quedan {got['left']} en el suelo")


async def step_potion(s):
    c = s.c
    await c.eval("(() => { const h = window.__game.hero; h.hp = 40; h.potions = 2; h.potionCd = 0; return 1; })()")
    await c.key_down('KeyQ', 'q')
    await asyncio.sleep(0.05)
    await c.key_up('KeyQ', 'q')
    await asyncio.sleep(0.3)
    p = await c.eval("(() => { const h = window.__game.hero; return { hp: +h.hp.toFixed(1), potions: h.potions }; })()")
    s.check('Poción con Q: cura y consume una carga', p['hp'] > 40 and p['potions'] == 1, f"vida 40 → {p['hp']:.0f}, pociones {p['potions']}")


async def step_chest(s):
    c = s.c
    await c.eval("""(() => { const g = window.__game, h = g.hero, ch = g.dungeon.chests[0];
      h.x = ch.x + 0.6; h.y = ch.y + 0.3; h.invuln = 1e9; return 1; })()""")
    try:
        await c.wait_for("document.getElementById('prompt-text').textContent === 'Abrir cofre'", timeout=2.5)
        prompt = True
    except TimeoutError:
        prompt = False
    s.check('Cerca de un cofre aparece el aviso «Abrir cofre»', prompt)
    await asyncio.sleep(0.3)
    before = await c.eval("""(() => { const g = window.__game, h = g.hero;
      return { coins: h.coins, potions: h.potions, items: Object.values(h.equipment).filter(Boolean).length, pickups: g.pickups.length }; })()""")
    await c.key_down('KeyE', 'e')
    await asyncio.sleep(0.05)
    await c.key_up('KeyE', 'e')
    await asyncio.sleep(0.35)
    dropped = await c.eval("window.__game.pickups.length")
    await s.shot('04-chest')
    await asyncio.sleep(0.6)  # deja que el imán recoja lo que corresponda
    info = await c.eval("""(() => { const g = window.__game, ch = g.dungeon.chests[0], h = g.hero;
      return { opened: ch.opened, chests: g.runStats.chests, item: g.pickups.some(p => p.kind === 'item') || Object.values(h.equipment).some(Boolean),
               pickups: g.pickups.length, dropped: %d, coins: h.coins, potions: h.potions,
               toasts: document.querySelectorAll('#toasts .toast').length }; })()""" % dropped)
    gained = info['pickups'] > 0 or info['dropped'] > 0 or info['coins'] > before['coins'] or info['potions'] > before['potions']
    s.check('Cofre abierto con E: objeto garantizado y monedas', info['opened'] and info['chests'] == 1 and info['item'] and gained,
            f"{max(info['dropped'], info['pickups'])} objetos soltados, monedas {before['coins']} → {info['coins']}, objeto: {info['item']}")


async def step_pause_mute(s):
    c = s.c
    await c.key('Escape', 'Escape')
    await asyncio.sleep(0.35)
    paused = await c.eval("window.__game.state")
    pause_visible = await visible(s, 'screen-pause')
    await c.key('Escape', 'Escape')
    await asyncio.sleep(0.35)
    resumed = await c.eval("window.__game.state")
    s.check('Pausa y reanudación con Escape', paused == 'paused' and pause_visible and resumed == 'playing', f"{paused} → {resumed}")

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
    s.check('Silenciar / reactivar audio con M', m1['muted'] and 'muted' in m1['cls'] and not m2['muted'], f"{m1['muted']} → {m2['muted']}")


async def descend(s, floor):
    """Limpia la sala de escaleras de la planta `floor` y desciende con la tecla E real."""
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
    # Limpia la sala (acelera el combate saltando el daño, pero usa la muerte real del juego).
    await c.eval("""(() => { const g = window.__game, d = g.dungeon, room = d.rooms[d.stairs.roomId];
      for (const e of g.enemies) { if (e.alive && e.roomId === room.id) { e.hp = 0; g.hitEnemy(e, 1, 0); } }
      return 1; })()""")
    picks, state = await settle_levelups(c)
    if picks:
        s.check(f'Planta {floor + 1}: subida de nivel resuelta con la tecla 1', state == 'playing', f"mejora: {picks[0]}")
    try:
        await c.wait_for("window.__game.dungeon.stairs.active === true", timeout=3)
        active = True
    except TimeoutError:
        active = False
    s.check(f'Planta {floor + 1}: escaleras activadas al limpiar la sala', active, f"{info['enemies']} enemigos en la sala")
    await c.eval("""(() => { const g = window.__game, h = g.hero, st = g.dungeon.stairs;
      h.x = st.x + 0.9; h.y = st.y + 0.2; h.invuln = 1e9; return 1; })()""")
    await asyncio.sleep(0.35)
    prompt = await c.eval("document.getElementById('prompt-text').textContent")
    s.check(f'Planta {floor + 1}: aviso de descenso', prompt.startswith('Descender a la planta'), prompt)
    await c.key_down('KeyE', 'e')
    await asyncio.sleep(0.05)
    await c.key_up('KeyE', 'e')
    await asyncio.sleep(0.25)
    trans = await c.eval("(() => ({ state: window.__game.state, phase: window.__game.transition && window.__game.transition.phase }))()")
    s.check(f'Planta {floor + 1}: E inicia la transición', trans['state'] == 'transition', f"fase {trans['phase']}")
    await c.wait_for("(() => { const g = window.__game; return g.state === 'playing' && g.floorIdx === %d; })()" % (floor + 1),
                     timeout=8, desc=f'llegada a la planta {floor + 2}')
    await asyncio.sleep(0.3)
    return await c.eval("""(() => { const g = window.__game, d = g.dungeon, h = g.hero;
      return { floor: g.floorIdx, label: document.getElementById('hud-floor-label').textContent,
               name: document.getElementById('hud-floor-name').textContent, enemies: g.enemies.length,
               boss: !!d.boss, stairsKind: d.stairs.kind, objective: g.objective,
               hx: +h.x.toFixed(1), hy: +h.y.toFixed(1) }; })()""")


async def step_descent(s):
    a = await descend(s, 0)
    s.check('Llegada a la planta II (Las Galerías Ahogadas)', a['floor'] == 1 and a['label'].startswith('PLANTA II') and a['name'] == 'Las Galerías Ahogadas' and a['enemies'] >= 8 and not a['boss'],
            f"{a['label']} · {a['name']}, {a['enemies']} enemigos")
    await asyncio.sleep(0.5)
    await s.shot('05-floor2')
    b = await descend(s, 1)
    s.check('Llegada a la planta III (El Trono de Huesos) con jefe', b['floor'] == 2 and b['label'].startswith('PLANTA III') and b['name'] == 'El Trono de Huesos' and b['boss'] and b['stairsKind'] == 'portal' and 'Morgrath' in b['objective'],
            f"{b['label']} · {b['name']}, {b['enemies']} enemigos, jefe: {b['boss']}")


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
    await c.wait_for("window.__game.boss && window.__game.boss.alerted === true", timeout=5, desc='alerta del jefe')
    await asyncio.sleep(0.5)
    alert = await c.eval("""(() => { const g = window.__game, b = g.boss, el = document.getElementById('boss-bar');
      const r = el.getBoundingClientRect();
      return { alerted: b.alerted, hp: b.hp, maxHp: b.maxHp, scene: g.audio.scene, barVisible: !el.classList.contains('hidden') && r.width > 0,
               name: document.getElementById('boss-name').textContent, objective: g.objective }; })()""")
    s.check('Jefe: alerta al entrar en la sala, barra de vida y música de jefe',
            alert['alerted'] and alert['barVisible'] and alert['scene'] == 'boss' and 'Morgrath' in alert['objective'] and 'Morgrath' in alert['name'],
            f"{alert['name']} ({alert['hp']}/{alert['maxHp']} PV)")

    # Observa patrones de ataque reales (abanico, tajo o invocación).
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
    s.check('Jefe: ejecuta al menos 2 patrones de ataque distintos', len(kinds) >= 2, ', '.join(kinds) or 'ninguno')

    # Furia final por debajo del 35 % de vida.
    await c.eval("(() => { const b = window.__game.boss; b.hp = Math.max(1, Math.floor(b.maxHp * 0.25)); return b.hp; })()")
    try:
        await c.wait_for("window.__game.boss.enraged === true", timeout=5)
        enraged = True
    except TimeoutError:
        enraged = False
    s.check('Jefe: se enfurece por debajo del 35 % de vida', enraged and await c.eval("window.__game.boss.enraged === true"))
    await asyncio.sleep(0.4)

    # Muerte del jefe y prioridad de la victoria sobre la subida de nivel.
    t_kill = time.monotonic()
    kill = await c.eval("""(() => { const g = window.__game, b = g.boss;
      b.hp = 1; g.hitEnemy(b, 1, 0);
      return { alive: b.alive, victoryT: +g.victoryT.toFixed(2), state: g.state,
               othersAlive: g.enemies.filter(e => e !== b && e.alive).length, projectiles: g.projectiles.length }; })()""")
    await c.wait_for("window.__game.state === 'victory'", timeout=7, desc='pantalla de victoria')
    elapsed = time.monotonic() - t_kill
    s.check('Jefe: los secuaces y proyectiles desaparecen al morir', not kill['alive'] and kill['othersAlive'] == 0 and kill['projectiles'] == 0 and kill['victoryT'] > 2.0,
            f"victoryT inicial {kill['victoryT']} s")
    s.check('Victoria tras la cuenta atrás (sin quedar atrapada en subidas de nivel)', 1.8 < elapsed < 6.5, f"{elapsed:.2f} s reales")
    await asyncio.sleep(0.6)
    vic = await c.eval("""(() => { const el = document.getElementById('screen-victory');
      return { visible: !el.classList.contains('hidden') && el.getBoundingClientRect().width > 0,
               state: window.__game.state,
               stats: document.getElementById('victory-stats').innerText.replace(/\\n+/g, ' | '),
               loot: document.getElementById('victory-loot').innerText.replace(/\\n+/g, ' | ') }; })()""")
    s.check('Pantalla de victoria con estadísticas y resumen de botín',
            vic['visible'] and vic['state'] == 'victory' and 'TIEMPO' in vic['stats'] and 'SEMILLA' in vic['stats'] and 'Equipo final' in vic['loot'],
            vic['stats'][:70] + '…')
    await s.shot('07-victory')
    return vic


async def step_end_screens(s):
    c = s.c
    # --- Victoria → «Descender de nuevo»
    seed_before = await c.eval("window.__game.seed")
    await s.click_el('btn-again')
    await c.wait_for("window.__game.state === 'playing' && window.__game.floorIdx === 0", timeout=5, desc='nueva partida tras victoria')
    await asyncio.sleep(0.3)
    again = await c.eval("""(() => { const g = window.__game, h = g.hero;
      return { seed: g.seed, hp: h.hp, maxHp: h.stats.maxHp, kills: h.kills, victoryHidden: document.getElementById('screen-victory').classList.contains('hidden') }; })()""")
    s.check('Botón «Descender de nuevo»: nueva partida con otra semilla', again['seed'] != seed_before and again['kills'] == 0 and again['hp'] == again['maxHp'] and again['victoryHidden'],
            f"{seed_before} → {again['seed']}")

    # --- Pausa con botón del HUD → «Volver al título»
    await s.click_el('btn-pause')
    await c.wait_for("window.__game.state === 'paused'", timeout=3, desc='pausa con botón del HUD')
    await asyncio.sleep(0.3)
    await s.click_el('btn-pause-menu')
    await c.wait_for("window.__game.state === 'menu'", timeout=4, desc='vuelta al título desde pausa')
    await asyncio.sleep(0.6)
    menu = await c.eval("""(() => ({ titleVisible: !document.getElementById('screen-title').classList.contains('hidden'),
      hudHidden: document.getElementById('hud').classList.contains('hidden'),
      pauseHidden: document.getElementById('screen-pause').classList.contains('hidden'),
      playW: document.getElementById('btn-play').getBoundingClientRect().width }))()""")
    s.check('Pausa → «Volver al título»: título visible y HUD oculto', menu['titleVisible'] and menu['hudHidden'] and menu['pauseHidden'] and menu['playW'] > 0)

    # --- Derrota → «Reintentar» → Derrota → «Volver al título»
    await s.click_el('btn-play')
    await c.wait_for("window.__game.state === 'playing'", timeout=5, desc='partida tras volver al título')
    await asyncio.sleep(0.4)
    await c.eval("""(() => { const g = window.__game, h = g.hero; h.invuln = 0; h.dashInvuln = 0; g.damageHero(99999, h.x + 1, h.y); return 1; })()""")
    await c.wait_for("window.__game.state === 'dead'", timeout=3, desc='pantalla de derrota')
    await asyncio.sleep(0.5)
    defeat = await c.eval("""(() => ({ visible: !document.getElementById('screen-defeat').classList.contains('hidden'),
      text: document.getElementById('defeat-text').textContent,
      stats: document.getElementById('defeat-stats').innerText.replace(/\\n+/g, ' | ') }))()""")
    s.check('Pantalla de derrota con texto y estadísticas', defeat['visible'] and len(defeat['text']) > 20 and 'SEMILLA' in defeat['stats'], defeat['text'][:60] + '…')
    await s.shot('08-defeat')
    await s.click_el('btn-retry')
    await c.wait_for("window.__game.state === 'playing' && window.__game.floorIdx === 0", timeout=5, desc='reintento')
    await asyncio.sleep(0.3)
    retry = await c.eval("""(() => { const g = window.__game, h = g.hero;
      return { seed: g.seed, hp: h.hp, maxHp: h.stats.maxHp, kills: h.kills, defeatHidden: document.getElementById('screen-defeat').classList.contains('hidden') }; })()""")
    s.check('Botón «Reintentar»: misma semilla, héroe restaurado', retry['seed'] == again['seed'] and retry['kills'] == 0 and retry['hp'] == retry['maxHp'] and retry['defeatHidden'], f"semilla {retry['seed']}")
    await c.eval("""(() => { const g = window.__game, h = g.hero; h.invuln = 0; h.dashInvuln = 0; g.damageHero(99999, h.x + 1, h.y); return 1; })()""")
    await c.wait_for("window.__game.state === 'dead'", timeout=3, desc='segunda derrota')
    await asyncio.sleep(0.4)
    await s.click_el('btn-defeat-menu')
    await c.wait_for("window.__game.state === 'menu'", timeout=4, desc='título desde derrota')
    await asyncio.sleep(0.6)
    back = await c.eval("""(() => ({ titleVisible: !document.getElementById('screen-title').classList.contains('hidden'),
      hudHidden: document.getElementById('hud').classList.contains('hidden'),
      defeatHidden: document.getElementById('screen-defeat').classList.contains('hidden') }))()""")
    s.check('Derrota → «Volver al título»', back['titleVisible'] and back['hudHidden'] and back['defeatHidden'])
    await s.shot('09-menu')


# -------------------------------------------------------------------- main

async def run(s):
    s.section('Carga y título')
    await step_load_title(s)
    s.section('Inicio de partida')
    await step_start(s)
    s.section('Movimiento y esquiva')
    await step_movement(s)
    await step_dash(s)
    s.section('Combate, botín, poción y cofre')
    await step_combat(s)
    await step_potion(s)
    await step_chest(s)
    s.section('Pausa y audio')
    await step_pause_mute(s)
    s.section('Descenso de planta con E')
    await step_descent(s)
    s.section('Jefe final y victoria')
    await step_boss(s)
    s.section('Pantallas de victoria y derrota')
    await step_end_screens(s)


def parse_args(argv):
    ap = argparse.ArgumentParser(description='Prueba de humo de Cripta de las Sombras (Chrome headless + CDP).')
    ap.add_argument('--url', help='URL completa del juego si ya tienes servidor (p. ej. http://127.0.0.1:8000/index.html)')
    ap.add_argument('--cdp-port', type=int, help='Puerto de un Chrome ya abierto con --remote-debugging-port (p. ej. 9222)')
    ap.add_argument('--shots', help='Carpeta para capturas (por defecto tools/tests/shots)')
    ap.add_argument('--no-shots', action='store_true', help='No guardar capturas')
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
        print(f'Juego: {url}', flush=True)
        if args.cdp_port:
            cdp_port = args.cdp_port
            print(f'Chrome: reutilizando CDP en el puerto {cdp_port}', flush=True)
        else:
            chrome, cdp_port, profile = launch_chrome()
            print(f'Chrome: headless propio (CDP {cdp_port})', flush=True)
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
        except Exception as err:  # un fallo del script no debe ocultar los resultados ya obtenidos
            crashed = err
            traceback.print_exc()

        s.section('Consola del navegador')
        errors = c.take_errors()
        warnings = c.take_warnings()
        s.check('Sin errores en la consola del navegador', not errors, '; '.join(f'{k}: {t}' for k, t in errors[:4]))
        if warnings:
            print(f'  (avisos de consola, no bloqueantes: {len(warnings)})', flush=True)
            for k, t in warnings[:3]:
                print(f'    - {k}: {t[:160]}', flush=True)

        failed = [name for ok, name, _ in s.results if not ok]
        total = len(s.results)
        print(f'\nResumen: {total - len(failed)}/{total} comprobaciones superadas en {time.monotonic() - s.t0:.1f} s', flush=True)
        if shots_dir is not None:
            print(f'Capturas: {shots_dir}', flush=True)
        if crashed is not None:
            print(f'Fallo inesperado del script: {crashed}', flush=True)
            return 2
        if failed:
            print('Comprobaciones fallidas:', flush=True)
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
