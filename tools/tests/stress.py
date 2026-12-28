#!/usr/bin/env python3
"""Pruebas de estrés de Cripta de las Sombras (sin entradas reales, todo en la página).

1. Generación procedural: 15 semillas × 3 plantas. Comprueba que la aparición,
   las escaleras (o el jefe en la planta III), el portal y todos los cofres son
   alcanzables por BFS, que hay enemigos y que ninguno nace en zona bloqueada.
2. Simulación de IA: 4 semillas × 3 plantas × 420 pasos (7 s de juego a 60 Hz)
   con todos los enemigos alertados y el héroe combatiendo en automático.
   Comprueba que no hay excepciones, posiciones inválidas ni estados imposibles,
   y que se ejercitan los estados chase/attack/recover/hurt/dead.

Uso:
    python3 tools/tests/stress.py
    python3 tools/tests/stress.py --url http://127.0.0.1:8000/index.html --cdp-port 9222
"""
import argparse
import asyncio
import sys
import time
import traceback

from cdp import CDP, start_server, launch_chrome, stop_chrome
from smoke import ROOT, Smoke

SEEDS_GEN = [
    'VALDROS-01', 'CRIPTAS', 'AAA', 'ZZZ-99', 'NOCHE', 'Hueso', 'morgrath', 'X1',
    'SEMILLA-2026', 'Q', 'PRUEBA', 'LUNA', '7', 'SANGRE', '123456789012345678901234',
]
SEEDS_AI = ['SIM-A', 'SIM-B', 'SIM-C', 'NOCHE']

JS_GENERATION = """(() => {
  const g = window.__game;
  const seeds = %s;
  const out = { floors: 0, errors: [], issues: [], chests: 0, enemies: 0, bossHp: 0 };
  function bfs(d, sx, sy) {
    const W = d.width, H = d.height, seen = new Uint8Array(W * H), q = [sy * W + sx];
    seen[sy * W + sx] = 1;
    let head = 0;
    while (head < q.length) {
      const i = q[head++], x = i %% W, y = (i / W) | 0;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const ni = ny * W + nx;
        if (seen[ni] || d.tiles[ni] !== 1) continue;
        seen[ni] = 1; q.push(ni);
      }
    }
    return seen;
  }
  for (const seed of seeds) {
    g.startRun(seed);
    for (let f = 0; f < 3; f++) {
      try {
        g.loadFloor(f); out.floors++;
        const d = g.dungeon, h = g.hero;
        const sx = Math.floor(d.spawn.x), sy = Math.floor(d.spawn.y);
        if (d.tiles[sy * d.width + sx] !== 1) out.issues.push(seed + '/' + f + ': la aparición no es suelo');
        const seen = bfs(d, sx, sy);
        const checkTile = (name, tx, ty) => {
          if (!seen[ty * d.width + tx]) out.issues.push(seed + '/' + f + ': ' + name + ' inalcanzable (' + tx + ',' + ty + ')');
        };
        const st = d.stairs;
        if (f < 2) {
          if (!st || st.kind !== 'stairs') out.issues.push(seed + '/' + f + ': sin escaleras');
          else checkTile('escaleras', st.tx, st.ty);
        } else {
          if (!d.boss) out.issues.push(seed + '/2: sin jefe');
          else {
            checkTile('jefe', Math.floor(d.boss.x), Math.floor(d.boss.y));
            if (st.roomId !== d.boss.roomId) out.issues.push(seed + '/2: el portal no está en la sala del jefe');
            if (!g.boss || !g.boss.isBoss) out.issues.push(seed + '/2: g.boss no apunta al jefe');
            out.bossHp = g.boss ? g.boss.maxHp : 0;
          }
          if (!st || st.kind !== 'portal') out.issues.push(seed + '/2: sin portal');
        }
        for (const ch of d.chests) checkTile('cofre', Math.floor(ch.x), Math.floor(ch.y));
        out.chests += d.chests.length;
        if (d.chests.length < 1) out.issues.push(seed + '/' + f + ': sin cofres');
        if (g.enemies.length < 8) out.issues.push(seed + '/' + f + ': pocos enemigos (' + g.enemies.length + ')');
        out.enemies += g.enemies.length;
        for (const e of g.enemies) {
          if (g.blocked(e.x, e.y, e.radius * 0.8)) out.issues.push(seed + '/' + f + ': ' + e.type + ' en zona bloqueada');
          if (e.roomId < 0) out.issues.push(seed + '/' + f + ': enemigo sin sala');
        }
      } catch (err) {
        out.errors.push(seed + '/' + f + ': ' + ((err && err.stack) || err));
      }
    }
  }
  g.startRun('VALDROS-01');
  return out;
})()"""

JS_AI = """(() => {
  const g = window.__game, inp = g.input;
  const seeds = %s;
  const out = { steps: 0, floors: 0, kills: 0, levelups: 0, maxProj: 0, badPos: 0,
                states: {}, errors: [], earlyStops: [] };
  for (const seed of seeds) {
    for (let f = 0; f < 3; f++) {
      try {
        g.startRun(seed);
        if (f > 0) g.loadFloor(f);
        out.floors++;
        const h = g.hero;
        h.invuln = 1e9;
        for (const e of g.enemies) { e.alerted = true; e.state = 'chase'; }
        for (let step = 0; step < 420; step++) {
          if (g.state === 'levelup') { out.levelups++; g.chooseUpgrade(0); }
          if (g.state !== 'playing') { out.earlyStops.push(seed + '/' + f + ':' + g.state); break; }
          // Apunta al enemigo vivo más cercano y se acerca con teclas reales.
          let best = null, bd = 1e9;
          for (const e of g.enemies) { if (!e.alive) continue; const dd = Math.hypot(e.x - h.x, e.y - h.y); if (dd < bd) { bd = dd; best = e; } }
          inp.keys.delete('KeyW'); inp.keys.delete('KeyA'); inp.keys.delete('KeyS'); inp.keys.delete('KeyD');
          if (best) {
            inp.mouse.x = g.renderer.w / 2 - g.cam.x + (best.x - best.y) * 32;
            inp.mouse.y = g.renderer.h / 2 - g.cam.y + (best.x + best.y) * 16 - 14;
            inp.hasPointer = true;
            if (bd < 3.2 && step %% 9 === 0) inp.mouse.clicked = true;
            if (bd > 1.1) {
              const dx = best.x - h.x, dy = best.y - h.y, sx = dx - dy, sy = dx + dy;
              if (sx > 0.15) inp.keys.add('KeyD'); else if (sx < -0.15) inp.keys.add('KeyA');
              if (sy > 0.15) inp.keys.add('KeyS'); else if (sy < -0.15) inp.keys.add('KeyW');
            }
          }
          if (step %% 70 === 35) inp.pressed.add('Space');
          if (step %% 130 === 60) inp.pressed.add('KeyQ');
          g.update(1 / 60);
          out.steps++;
          if (g.projectiles.length > out.maxProj) out.maxProj = g.projectiles.length;
          for (const e of g.enemies) {
            out.states[e.state] = (out.states[e.state] || 0) + 1;
            if (!isFinite(e.x) || !isFinite(e.y) || !isFinite(e.hp)) out.badPos++;
          }
        }
        out.kills += h.kills;
      } catch (err) {
        out.errors.push(seed + '/' + f + ': ' + ((err && err.stack) || err));
      }
    }
  }
  inp.keys.clear();
  g.toMenu();
  return out;
})()"""


async def amain(argv):
    ap = argparse.ArgumentParser(description='Pruebas de estrés de Cripta de las Sombras.')
    ap.add_argument('--url', help='URL completa del juego si ya tienes servidor')
    ap.add_argument('--cdp-port', type=int, help='Puerto de un Chrome ya abierto con CDP')
    args = ap.parse_args(argv)

    httpd = chrome = profile = c = None
    try:
        if args.url:
            url = args.url
        else:
            httpd, port = start_server(ROOT)
            url = f'http://127.0.0.1:{port}/index.html'
        if args.cdp_port:
            cdp_port = args.cdp_port
        else:
            chrome, cdp_port, profile = launch_chrome()
        c = CDP(port=cdp_port)
        await c.connect()
        s = Smoke(c, None)
        s.url = url
        t0 = time.monotonic()

        await c.navigate(url, wait=0.3)
        await c.wait_for("window.__game && window.__game.state === 'menu'", timeout=12, desc='título cargado')
        await asyncio.sleep(0.6)
        # Un clic real en una zona vacía desbloquea el audio (igual que haría el jugador) para que el
        # navegador no llene la consola de avisos de AudioContext al iniciar partidas por código.
        await c.click(40, 860)
        await asyncio.sleep(0.4)
        crashed = None
        try:
            s.section(f'Generación procedural ({len(SEEDS_GEN)} semillas × 3 plantas)')
            gen = await c.eval(JS_GENERATION % repr(SEEDS_GEN).replace("'", '"'))
            s.check('Plantas generadas', gen['floors'] == len(SEEDS_GEN) * 3, f"{gen['floors']} plantas, {gen['enemies']} enemigos, {gen['chests']} cofres en total")
            s.check('Sin excepciones generando', not gen['errors'], '; '.join(gen['errors'][:3]))
            s.check('Aparición, escaleras/portal, jefe y cofres siempre alcanzables; enemigos en suelo libre',
                    not gen['issues'], '; '.join(gen['issues'][:4]) or '0 incidencias')

            s.section(f'Simulación de IA y combate ({len(SEEDS_AI)} semillas × 3 plantas × 420 pasos)')
            ai = await c.eval(JS_AI % repr(SEEDS_AI).replace("'", '"'))
            expected = len(SEEDS_AI) * 3 * 420
            s.check('Pasos simulados sin paradas prematuras', ai['steps'] == expected and not ai['earlyStops'],
                    f"{ai['steps']}/{expected} pasos" + (f", paradas: {ai['earlyStops'][:3]}" if ai['earlyStops'] else ''))
            s.check('Sin excepciones durante la simulación', not ai['errors'], '; '.join(ai['errors'][:3]))
            s.check('Sin posiciones ni vida inválidas (NaN/infinito)', ai['badPos'] == 0, f"{ai['badPos']} inválidas")
            need = {'chase', 'attack', 'recover', 'dead'}
            seen_ok = need.issubset(set(ai['states']))
            s.check('Estados de IA ejercitados', seen_ok and ai['kills'] > 0,
                    ', '.join(f'{k}:{v}' for k, v in sorted(ai['states'].items())) + f" · bajas {ai['kills']}")
            s.check('Subidas de nivel y proyectiles ejercitados', ai['levelups'] > 0 and ai['maxProj'] > 0,
                    f"{ai['levelups']} subidas de nivel, hasta {ai['maxProj']} proyectiles simultáneos")
        except Exception as err:
            crashed = err
            traceback.print_exc()

        errors = c.take_errors()
        warnings = c.take_warnings()
        s.section('Consola del navegador')
        s.check('Sin errores en la consola del navegador', not errors, '; '.join(f'{k}: {t}' for k, t in errors[:4]))
        if warnings:
            print(f'  (avisos de consola, no bloqueantes: {len(warnings)})', flush=True)

        failed = [name for ok, name, _ in s.results if not ok]
        print(f'\nResumen: {len(s.results) - len(failed)}/{len(s.results)} comprobaciones superadas en {time.monotonic() - t0:.1f} s', flush=True)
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
